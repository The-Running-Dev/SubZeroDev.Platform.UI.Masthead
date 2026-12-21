// Rendered-page accessibility audit (contract: Audit, M18). Optional peers: `axe-core` (loaded on demand) and
// `playwright` (types only). Everything that runs in the page is a plain function passed to `page.evaluate`, so it
// cannot close over this module.
import type { Page } from "playwright";
import { classPrefix } from "./classes.js";

export type AuditErrorCode =
  | "setup"
  | "contrast"
  | "motion"
  | "keyboard-unreachable"
  | "keyboard-order"
  | "keyboard-visual-order"
  | "focus-outline"
  | "heading-in-masthead"
  | "h1-count";

export type AuditError = {
  readonly code: AuditErrorCode;
  /** The check, with the theme and width it ran under, e.g. `themes[dark].widths[360].order`. */
  readonly path: string;
  readonly message: string;
};

/** `"light"` and `"dark"` set `prefers-color-scheme`; an object names a theme and switches to it itself. */
export type AuditTheme = "light" | "dark" | { readonly name: string; readonly apply: (page: Page) => Promise<void> | void };

export type AuditOptions = {
  /** The themes the site ships. Default: one pass over the page as it is. */
  readonly themes?: readonly AuditTheme[];
  /** Viewport widths for the keyboard check. Default `[360, 1280]`. */
  readonly widths?: readonly number[];
  /** Fail unless the page holds exactly one `h1`. Default `true`. */
  readonly requireSingleH1?: boolean;
};

export type AuditReport = {
  readonly themes: readonly string[];
  readonly widths: readonly number[];
  /** `h1` elements on the page. */
  readonly h1Count: number;
  /** Elements axe could not decide (text over an image or gradient), summed over the themes. */
  readonly contrastIncomplete: number;
  /** Whether the same scan finds any animation or transition under `no-preference`; shows the scan can see motion. */
  readonly motionControlSawAnimation: boolean;
  /** Visible links walked with the Tab key, at the widest width. */
  readonly links: number;
};

export type AuditResult =
  | { readonly ok: true; readonly value: AuditReport }
  | { readonly ok: false; readonly errors: readonly AuditError[] };

const ROOT = `.${classPrefix}masthead`;
const DEFAULT_WIDTHS = [360, 1280] as const;

type Axe = { source: string };
type PageLink = { index: number; label: string; positive: boolean; top: number; bottom: number; left: number; right: number };
type Focused = { index: number; inMasthead: boolean; outline: string | null };

const fail = (code: AuditErrorCode, path: string, message: string): AuditError => ({ code, path, message });
const reason = (e: unknown): string => (e instanceof Error ? e.message : String(e)).split("\n")[0]!.slice(0, 300);

/**
 * Audits the masthead on a page that is already showing a built site: contrast, reduced motion, keyboard order and
 * headings. Never throws; every failure found is in `errors`.
 */
export async function auditMasthead(page: Page, options: AuditOptions = {}): Promise<AuditResult> {
  const errors: AuditError[] = [];
  const touched = { colorScheme: false, injected: false };
  let viewport: { width: number; height: number } | null = null;
  try {
    const themes: readonly AuditTheme[] = options.themes ?? [{ name: "page", apply: () => undefined }];
    const widths = options.widths ?? DEFAULT_WIDTHS;
    if (themes.length === 0) return { ok: false, errors: [fail("setup", "options.themes", "themes is empty")] };
    if (widths.length === 0 || widths.some((w) => !Number.isInteger(w) || w < 1)) {
      return { ok: false, errors: [fail("setup", "options.widths", "widths must be positive whole numbers")] };
    }
    if ((await page.locator(ROOT).count()) === 0) {
      return { ok: false, errors: [fail("setup", "page", `no element matches ${ROOT}`)] };
    }

    viewport = page.viewportSize() ?? (await page.evaluate(() => ({ width: innerWidth, height: innerHeight })));
    const axe = await loadAxe(page, touched);
    let contrastIncomplete = 0;
    let links = 0;

    for (const [i, theme] of themes.entries()) {
      const name = typeof theme === "string" ? theme : theme.name;
      if (typeof theme === "string") {
        await page.emulateMedia({ colorScheme: theme });
        touched.colorScheme = true;
      } else {
        await theme.apply(page);
      }
      await settle(page);
      const where = `themes[${name}]`;

      if (axe === undefined) {
        errors.push(fail("setup", `${where}.contrast`, "axe-core is not installed; add it as a devDependency"));
      } else {
        contrastIncomplete += await contrast(page, where, errors);
      }
      for (const width of widths) {
        await page.setViewportSize({ width, height: viewport.height });
        await settle(page);
        links = Math.max(links, await keyboard(page, `${where}.widths[${width}]`, errors));
      }
      await page.setViewportSize(viewport);
      if (i === 0) await motion(page, errors);
    }

    const h1Count = await headings(page, options.requireSingleH1 !== false, errors);
    if (errors.length > 0) return { ok: false, errors };
    const sawAnimation = await motionControl(page);
    return {
      ok: true,
      value: { themes: themes.map((t) => (typeof t === "string" ? t : t.name)), widths, h1Count, contrastIncomplete, motionControlSawAnimation: sawAnimation, links },
    };
  } catch (e) {
    errors.push(fail("setup", "page", `the audit could not run: ${reason(e)}`));
    return { ok: false, errors };
  } finally {
    await cleanup(page, touched, viewport);
  }
}

async function cleanup(page: Page, touched: { colorScheme: boolean; injected: boolean }, viewport: { width: number; height: number } | null) {
  const attempt = async (f: () => Promise<unknown>) => {
    try {
      await f();
    } catch {
      /* the page may be closed; there is nothing to restore */
    }
  };
  await attempt(() => page.emulateMedia({ reducedMotion: null, ...(touched.colorScheme ? { colorScheme: null } : {}) }));
  if (viewport !== null) await attempt(() => page.setViewportSize(viewport));
  if (touched.injected) await attempt(() => page.evaluate("delete window.axe"));
  await attempt(() => page.mouse.move(0, 0));
}

/**
 * Two animation frames, so a viewport or theme change has been laid out and any transition it started has begun, then
 * until every finite animation has finished (at most 3 s), so contrast is read from settled colours and not from
 * the middle of a colour transition.
 */
const settle = (page: Page) =>
  page.evaluate(async () => {
    await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
    const finite = document.getAnimations().filter((a) => a.effect?.getComputedTiming().endTime !== Infinity);
    await Promise.race([Promise.allSettled(finite.map((a) => a.finished)), new Promise((r) => setTimeout(r, 3000))]);
  });

async function loadAxe(page: Page, touched: { injected: boolean }): Promise<Axe | undefined> {
  let axe: Axe | undefined;
  try {
    const mod = (await import("axe-core")) as unknown as { default?: Axe } & Partial<Axe>;
    axe = mod.default ?? (mod.source === undefined ? undefined : { source: mod.source });
  } catch {
    return undefined;
  }
  if (axe === undefined) return undefined;
  // A string expression runs through the debugger protocol, so a page's Content-Security-Policy does not block it.
  if (!(await page.evaluate("typeof window.axe !== 'undefined'"))) {
    await page.evaluate(axe.source);
    touched.injected = true;
  }
  return axe;
}

async function contrast(page: Page, where: string, errors: AuditError[]): Promise<number> {
  const result = await page.evaluate(async (root) => {
    const axe = (window as unknown as { axe: { run: (ctx: unknown, opts: unknown) => Promise<{ violations: Item[]; incomplete: Item[] }> } }).axe;
    type Item = { help: string; nodes: { target: unknown[]; any: { message: string }[] }[] };
    const r = await axe.run({ include: [root] }, { runOnly: { type: "rule", values: ["color-contrast"] }, resultTypes: ["violations", "incomplete"] });
    return {
      failures: r.violations.flatMap((v) => v.nodes.map((n) => `${n.target.join(" ")}: ${n.any[0]?.message ?? v.help}`)),
      incomplete: r.incomplete.reduce((sum, v) => sum + v.nodes.length, 0),
    };
  }, ROOT);
  for (const f of result.failures) errors.push(fail("contrast", `${where}.contrast`, f));
  return result.incomplete;
}

/** Page-side: the animations and transitions in the masthead, as `property on element` strings. */
function scanMotion(args: { root: string; any: boolean }): string[] {
  const kebab = (p: string) => p.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
  const isMotion = (p: string) => /^(transform|translate|scale|rotate|top|right|bottom|left|inset(-.+)?|all)$/.test(kebab(p));
  const wanted = (p: string) => args.any || isMotion(p);
  const seconds = (v: string) => (v.trim().endsWith("ms") ? parseFloat(v) / 1000 : parseFloat(v));
  const list = (v: string) => v.split(",").map((s) => s.trim());
  const describe = (el: Element, pseudo: string) =>
    `${el.localName}${el.id ? `#${el.id}` : ""}${[...el.classList].map((c) => `.${c}`).join("")}${pseudo}`;
  const found = new Set<string>();

  const roots = [...document.querySelectorAll(args.root)];
  const elements = roots.flatMap((r) => [r, ...r.querySelectorAll("*")]);
  for (const el of elements) {
    for (const pseudo of ["", "::before", "::after"]) {
      const cs = getComputedStyle(el, pseudo || null);
      if (pseudo !== "" && cs.content === "none") continue;
      const props = list(cs.transitionProperty);
      const durations = list(cs.transitionDuration);
      props.forEach((p, i) => {
        if (p !== "none" && seconds(durations[i % durations.length]!) > 0 && wanted(p)) found.add(`transition of ${p} on ${describe(el, pseudo)}`);
      });
      const names = list(cs.animationName);
      const animDurations = list(cs.animationDuration);
      names.forEach((n, i) => {
        if (n === "none" || !(seconds(animDurations[i % animDurations.length]!) > 0)) return;
        const keyed = new Set<string>();
        for (const sheet of document.styleSheets) {
          let rules: CSSRuleList;
          try {
            rules = sheet.cssRules;
          } catch {
            continue; // a cross-origin sheet; a running animation is still caught below
          }
          for (const rule of rules) {
            if (rule instanceof CSSKeyframesRule && rule.name === n) {
              for (const frame of rule.cssRules) for (const p of (frame as CSSKeyframeRule).style) keyed.add(p);
            }
          }
        }
        for (const p of keyed) if (wanted(p)) found.add(`animation ${n} of ${p} on ${describe(el, pseudo)}`);
      });
    }
  }
  for (const root of roots) {
    for (const a of root.getAnimations({ subtree: true })) {
      const target = (a.effect as KeyframeEffect | null)?.target;
      const pseudo = (a.effect as KeyframeEffect | null)?.pseudoElement ?? "";
      const where = target ? describe(target, pseudo) : "an element";
      if ("transitionProperty" in a) {
        const p = String((a as unknown as { transitionProperty: string }).transitionProperty);
        if (wanted(p)) found.add(`transition of ${p} on ${where}`);
      } else {
        const keys = new Set<string>();
        for (const frame of (a.effect as KeyframeEffect).getKeyframes()) for (const k of Object.keys(frame)) keys.add(k);
        for (const k of keys) if (!["offset", "easing", "composite", "computedOffset"].includes(k) && wanted(k)) found.add(`animation of ${kebab(k)} on ${where}`);
      }
    }
  }
  return [...found];
}

async function exerciseLinks(page: Page, scan: () => Promise<string[]>): Promise<string[]> {
  const found = new Set(await scan());
  const links = page.locator(`${ROOT} a[href]`);
  const count = await links.count();
  for (let i = 0; i < count; i++) {
    const link = links.nth(i);
    try {
      await link.hover({ timeout: 1000 });
      (await scan()).forEach((f) => found.add(f));
      await link.focus({ timeout: 1000 });
      (await scan()).forEach((f) => found.add(f));
    } catch {
      /* a link that cannot be hovered (hidden, covered) has no hover state a visitor can reach */
    }
  }
  await page.mouse.move(0, 0);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  return [...found];
}

async function motion(page: Page, errors: AuditError[]): Promise<void> {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await settle(page);
  const found = await exerciseLinks(page, () => page.evaluate(scanMotion, { root: ROOT, any: false }));
  for (const f of found) errors.push(fail("motion", "motion", `${f}, with prefers-reduced-motion: reduce`));
}

async function motionControl(page: Page): Promise<boolean> {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await settle(page);
  return (await exerciseLinks(page, () => page.evaluate(scanMotion, { root: ROOT, any: true }))).length > 0;
}

/** Page-side: the visible links in the masthead, and the list kept for `focused`. */
function markLinks(root: string): PageLink[] {
  window.scrollTo(0, 0);
  const all = [...document.querySelectorAll<HTMLAnchorElement>(`${root} a[href]`)].filter((a) => {
    const r = a.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && getComputedStyle(a).visibility !== "hidden";
  });
  (window as unknown as { __mhAuditLinks: HTMLAnchorElement[] }).__mhAuditLinks = all;
  return all.map((a, index) => {
    const r = a.getBoundingClientRect();
    return { index, positive: a.tabIndex > 0, label: (a.textContent ?? "").trim().slice(0, 40) || a.getAttribute("href") || "link", top: r.top, bottom: r.bottom, left: r.left, right: r.right };
  });
}

/** Page-side: puts the sequential-focus starting point at the top of the page, with nothing focused. */
function resetFocus(): void {
  (document.activeElement as HTMLElement | null)?.blur();
  const probe = document.createElement("span");
  probe.tabIndex = -1;
  document.body.prepend(probe);
  probe.focus();
  probe.remove();
}

/** Page-side: the masthead's elements whose tabindex is greater than zero. */
function positiveTabindex(root: string): string[] {
  return [...document.querySelectorAll<HTMLElement>(`${root} [tabindex]`)]
    .filter((el) => el.tabIndex > 0)
    .map((el) => (el.textContent ?? "").trim().slice(0, 40) || el.localName);
}

/** Page-side: which marked link has focus, and how its outline looks. */
function focused(root: string): Focused {
  const links = (window as unknown as { __mhAuditLinks: Element[] }).__mhAuditLinks;
  const el = document.activeElement;
  if (!el || el === document.body) return { index: -1, inMasthead: false, outline: null };
  const index = links.indexOf(el);
  const inMasthead = el.closest(root) !== null;
  if (index < 0) return { index, inMasthead, outline: null };
  const cs = getComputedStyle(el);
  let background = "rgb(255, 255, 255)";
  for (let n: Element | null = el; n; n = n.parentElement) {
    const bg = getComputedStyle(n).backgroundColor;
    if (!/^(transparent|rgba\(.*,\s*0\)|.*\/\s*0(\.0+)?\))$/.test(bg)) {
      background = bg;
      break;
    }
  }
  const colour = cs.outlineColor;
  const style = cs.outlineStyle;
  const width = parseFloat(cs.outlineWidth);
  let problem: string | null = null;
  if (style === "none" || style === "hidden") problem = `outline-style is ${style}`;
  else if (!(width > 0)) problem = "outline-width is 0";
  else if (/^(transparent|rgba\(.*,\s*0\)|.*\/\s*0(\.0+)?\))$/.test(colour)) problem = `outline colour ${colour} is transparent`;
  else if (colour === background) problem = `outline colour ${colour} equals its background`;
  return { index, inMasthead, outline: problem };
}

async function keyboard(page: Page, where: string, errors: AuditError[]): Promise<number> {
  const links = await page.evaluate(markLinks, ROOT);
  try {
    const rtl = await page.evaluate((root) => getComputedStyle(document.querySelector(root)!).direction === "rtl", ROOT);

    // Visual order: rows top to bottom (a link starts a new row when it begins below the row's lowest edge), then
    // left to right, or right to left in an rtl masthead.
    const byTop = [...links].sort((a, b) => a.top - b.top || a.left - b.left);
    const rows: PageLink[][] = [];
    let rowBottom = -Infinity;
    for (const l of byTop) {
      if (rows.length === 0 || l.top >= rowBottom - 1) {
        rows.push([l]);
        rowBottom = l.bottom;
      } else {
        rows[rows.length - 1]!.push(l);
        rowBottom = Math.max(rowBottom, l.bottom);
      }
    }
    const visual = rows.flatMap((row) => row.sort((a, b) => (rtl ? b.right - a.right : a.left - b.left)));
    const dom = links.map((l) => l.label);
    const visualLabels = visual.map((l) => l.label);
    if (visual.some((l, i) => l.index !== i)) {
      errors.push(fail("keyboard-visual-order", `${where}.visual-order`, `DOM order is [${dom.join(", ")}] but visual order is [${visualLabels.join(", ")}]`));
    }

    // A positive tabindex moves its element ahead of the rest of the page's tab order, which a walk that starts
    // from the top of the document in a page that already has a focus history cannot see, so it is read directly.
    const positive = await page.evaluate(positiveTabindex, ROOT);
    for (const label of positive) errors.push(fail("keyboard-order", `${where}.order`, `"${label}" has a tabindex greater than zero, which moves it out of DOM order in the Tab sequence`));

    // Tab order.
    await page.evaluate(resetFocus);
    const seen: number[] = [];
    const outlines: string[] = [];
    let entered = false;
    for (let presses = 0; presses < links.length + 150 && seen.length < links.length; presses++) {
      await page.keyboard.press("Tab");
      const f = await page.evaluate(focused, ROOT);
      if (f.inMasthead) entered = true;
      else if (entered) break;
      if (f.index < 0) continue;
      if (seen.includes(f.index)) break;
      seen.push(f.index);
      if (f.outline !== null) outlines.push(`${links[f.index]!.label}: ${f.outline}`);
    }
    for (const l of links) {
      // A positive tabindex is reported above; the walk from the top of the document meets it only on the wrap-around.
      if (!seen.includes(l.index) && !l.positive) errors.push(fail("keyboard-unreachable", `${where}.reachable`, `"${l.label}" never received focus with the Tab key`));
    }
    if (seen.some((v, i) => i > 0 && v < seen[i - 1]!)) {
      errors.push(fail("keyboard-order", `${where}.order`, `Tab visited [${seen.map((i) => links[i]!.label).join(", ")}] but DOM order is [${dom.join(", ")}]`));
    }
    for (const o of outlines) errors.push(fail("focus-outline", `${where}.outline`, `${o} when focused with the keyboard`));
  } finally {
    await page.evaluate(() => {
      delete (window as unknown as { __mhAuditLinks?: unknown }).__mhAuditLinks;
      (document.activeElement as HTMLElement | null)?.blur();
    });
  }
  return links.length;
}

async function headings(page: Page, requireSingleH1: boolean, errors: AuditError[]): Promise<number> {
  const r = await page.evaluate((root) => {
    const describe = (el: Element) => `${el.localName}${[...el.classList].map((c) => `.${c}`).join("")}: "${(el.textContent ?? "").trim().slice(0, 40)}"`;
    return {
      inside: [...document.querySelectorAll(`${root} :is(h1,h2,h3,h4,h5,h6,[role="heading"])`)].map(describe),
      h1: document.querySelectorAll("h1").length,
    };
  }, ROOT);
  for (const h of r.inside) errors.push(fail("heading-in-masthead", "headings", `${h} is a heading inside the masthead; the brand is a link`));
  if (requireSingleH1 && r.h1 !== 1) errors.push(fail("h1-count", "headings.h1", `the page has ${r.h1} h1 elements, expected exactly 1`));
  return r.h1;
}
