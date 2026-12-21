// S8: the rendered-page audit, in Chromium. Each check has a page that passes and pages that fail it.
import axe from "axe-core";
import { chromium } from "playwright";
import type { Browser, Page } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { auditMasthead } from "../../src/audit.js";
import type { AuditError, AuditResult } from "../../src/audit.js";
import { declarations } from "../../src/css.js";
import { defineTheme, renderMasthead } from "../../src/index.js";
import type { MastheadInput, Theme } from "../../src/index.js";
import { darkTheme, ecosystem, ecosystemLabel, lightTheme } from "../../src/presets/subzerodev.js";

let browser: Browser;
beforeAll(async () => {
  browser = await chromium.launch();
});
afterAll(async () => {
  await browser?.close();
});

const content: MastheadInput = {
  brand: { text: "Fixture", href: "./" },
  meta: "A line of meta",
  slogan: "A slogan",
  localNav: [
    { href: "#one", label: "One", current: true },
    { href: "#two", label: "Two" },
    { href: "#three", label: "Three" },
  ],
  ecosystem: ecosystem.map((e) => ({ ...e, current: e.label === "Journal" })),
  labels: { ecosystem: ecosystemLabel },
};

type Site = {
  input?: Partial<MastheadInput>;
  /** Stylesheet after the masthead's own (a consumer's CSS). */
  css?: string;
  /** Changes the rendered masthead markup. */
  html?: (masthead: string) => string;
  /** What follows the masthead; default one h1. */
  main?: string;
};

async function open(site: Site = {}): Promise<Page> {
  const r = renderMasthead({ ...content, ...site.input });
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  const page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
  await page.setContent(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>t</title><style>${r.value.css}${site.css ?? ""}</style></head>` +
      `<body style="margin:0">${(site.html ?? ((h) => h))(r.value.html)}<main>${site.main ?? '<h1 class="mh-page-heading">Page</h1>'}</main></body></html>`,
  );
  return page;
}

async function audit(site: Site, options?: Parameters<typeof auditMasthead>[1]): Promise<AuditResult> {
  const page = await open(site);
  try {
    return dump(await auditMasthead(page, options));
  } finally {
    await page.close();
  }
}

const dump = (r: AuditResult) => { if (!r.ok && process.env["AUDIT_DEBUG"]) console.log(JSON.stringify(r.errors, null, 1)); return r; };
const errorsOf = (r: AuditResult): readonly AuditError[] => (r.ok ? [] : r.errors);
const codes = (r: AuditResult): string[] => [...new Set(errorsOf(r).map((e) => e.code))].sort();

/** The preset's themes as a page ships them: dark by default, light under `prefers-color-scheme: light`. */
const presetCss = (light: Theme = lightTheme) =>
  `:root{${declarations(darkTheme)}}@media (prefers-color-scheme: light){:root{${declarations(light)}}}`;

describe("S8.2 contrast", () => {
  it("passes the default theme and the preset in both colour schemes, and in a callback theme", async () => {
    expect(await audit({})).toMatchObject({ ok: true, value: { themes: ["page"], h1Count: 1 } });
    expect(await audit({ css: presetCss() }, { themes: ["dark", "light"] })).toMatchObject({ ok: true, value: { themes: ["dark", "light"] } });

    const apply = (mode: "dark" | "light") => async (p: Page) => void (await p.evaluate((m) => document.documentElement.setAttribute("data-theme", m), mode));
    const css = `:root{${declarations(darkTheme)}}html[data-theme='light']{${declarations(lightTheme)}}`;
    const r = await audit({ css }, { themes: [{ name: "dark", apply: apply("dark") }, { name: "light", apply: apply("light") }] });
    expect(r).toMatchObject({ ok: true, value: { themes: ["dark", "light"] } });
  });

  it("fails a theme whose link colour is under 4.5:1, naming the theme", async () => {
    const weak = defineTheme({ ...lightTheme.tokens, colorLink: "#9a9a9a" });
    if (!weak.ok) throw new Error("fixture theme");
    const r = await audit({ css: presetCss(weak.value) }, { themes: ["dark", "light"] });
    expect(codes(r)).toEqual(["contrast"]);
    expect(errorsOf(r).every((e) => e.path === "themes[light].contrast")).toBe(true);
    expect(errorsOf(r).some((e) => e.message.includes(".mh-link"))).toBe(true);
  });

  it("counts text over an image as incomplete, not as a failure", async () => {
    const r = await audit({ css: ".mh-masthead{background:linear-gradient(#fff,#ddd)}" });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.contrastIncomplete).toBeGreaterThan(0);
  });
});

describe("S8.3 reduced motion", () => {
  it.each([
    ["a transform transition", ".mh-link{transition:transform .2s}"],
    ["transition: all", ".mh-link{transition:all .2s}"],
    ["a positional transition", ".mh-brand{position:relative;transition:left .2s}"],
    ["a transition declared only on :hover", ".mh-link:hover{transition:translate .2s;translate:2px 0}"],
    ["a keyframe animation of top", "@keyframes mv{from{top:0}to{top:4px}}.mh-brand{position:relative;animation:mv 5s infinite}"],
  ])("fails %s", async (_name, css) => {
    const r = await audit({ css });
    expect(codes(r)).toEqual(["motion"]);
    expect(errorsOf(r)[0]!.message).toContain("prefers-reduced-motion: reduce");
  });

  it("passes motion that exists only under no-preference, and sees it in the control", async () => {
    const r = await audit({ css: "@media (prefers-reduced-motion:no-preference){.mh-link{transition:transform .2s}}" });
    expect(r).toMatchObject({ ok: true, value: { motionControlSawAnimation: true } });
  });

  it("passes a colour transition, and the package's own CSS", async () => {
    expect(await audit({ css: ".mh-link{transition:color .3s}" })).toMatchObject({ ok: true });
    expect(await audit({})).toMatchObject({ ok: true, value: { motionControlSawAnimation: true } });
  });

  it("reports no animation in the control when the page has none", async () => {
    expect(await audit({ css: "*,*::before,*::after{transition:none!important}" })).toMatchObject({ ok: true, value: { motionControlSawAnimation: false } });
  });
});

describe("S8.4 keyboard order", () => {
  it("passes the preset at 360 and 1280", async () => {
    expect(await audit({ css: presetCss() }, { themes: ["dark"], widths: [360, 1280] })).toMatchObject({ ok: true, value: { widths: [360, 1280], links: 7 } });
  });

  it("fails a visual order that differs from DOM order, only at the width where it applies", async () => {
    const css = "@media (max-width:600px){.mh-ecosystem{display:flex}.mh-ecosystem .mh-link:first-child{order:3}}";
    const r = await audit({ css });
    expect(codes(r)).toEqual(["keyboard-visual-order"]);
    expect(errorsOf(r).map((e) => e.path)).toEqual(["themes[page].widths[360].visual-order"]);
    expect(errorsOf(r)[0]!.message).toContain("SubZeroDev.com");
  });

  it("fails a positive tabindex", async () => {
    const r = await audit({ html: (h) => h.replace('<a class="mh-link" href="https://portfolio', '<a tabindex="2" class="mh-link" href="https://portfolio') });
    expect(codes(r)).toEqual(["keyboard-order"]);
  });

  it("fails a link Tab skips, and does not require a hidden link to take focus", async () => {
    const skipped = await audit({ html: (h) => h.replace('<a class="mh-link" href="#two"', '<a tabindex="-1" class="mh-link" href="#two"') });
    expect(codes(skipped)).toEqual(["keyboard-unreachable"]);
    expect(errorsOf(skipped)[0]!.message).toContain("Two");
    expect(await audit({ css: ".mh-local .mh-link:last-child{display:none}" })).toMatchObject({ ok: true, value: { links: 6 } });
  });
});

describe("S8.5 focus outline", () => {
  it("fails a link whose outline is removed, naming it", async () => {
    const r = await audit({ css: ".mh-link:focus-visible{outline:none}" });
    expect(codes(r)).toEqual(["focus-outline"]);
    expect(errorsOf(r).some((e) => e.message.startsWith("Journal: outline-style is none"))).toBe(true);
    expect(errorsOf(r).some((e) => e.message.startsWith("Fixture"))).toBe(false);
  });

  it("fails an outline the colour of its background, and a transparent one", async () => {
    const same = await audit({ css: ".mh-link:focus-visible{outline-color:var(--mh-color-background)}" });
    expect(errorsOf(same)[0]!.message).toContain("equals its background");
    const clear = await audit({ css: ".mh-brand:focus-visible{outline-color:transparent}" });
    expect(errorsOf(clear)[0]!.message).toContain("transparent");
    const thin = await audit({ css: ".mh-brand:focus-visible{outline-width:0}" });
    expect(errorsOf(thin)[0]!.message).toContain("outline-width is 0");
  });
});

describe("S8.6 headings", () => {
  it.each([
    ["an h2", (h: string) => h.replace("</header>", "<h2>Menu</h2></header>")],
    ["a role=heading", (h: string) => h.replace("</header>", '<div role="heading" aria-level="2">Menu</div></header>')],
  ])("fails %s inside the masthead", async (_name, html) => {
    const r = await audit({ html });
    expect(codes(r)).toEqual(["heading-in-masthead"]);
  });

  it("requires exactly one h1 by default, and reports the count when it is not required", async () => {
    expect(codes(await audit({ main: "" }))).toEqual(["h1-count"]);
    expect(codes(await audit({ main: "<h1>a</h1><h1>b</h1>" }))).toEqual(["h1-count"]);
    expect(await audit({ main: "" }, { requireSingleH1: false })).toMatchObject({ ok: true, value: { h1Count: 0 } });
    expect(await audit({ main: "<h1>a</h1><h1>b</h1>" }, { requireSingleH1: false })).toMatchObject({ ok: true, value: { h1Count: 2 } });
  });
});

describe("S8.7 the audit reports and does not throw (M18)", () => {
  it("returns one setup error for a page with no masthead", async () => {
    const page = await browser.newPage();
    try {
      await page.setContent("<h1>No masthead</h1>");
      const r = await auditMasthead(page);
      expect(r).toMatchObject({ ok: false, errors: [{ code: "setup", path: "page" }] });
    } finally {
      await page.close();
    }
  });

  it("returns a setup error for a closed page", async () => {
    const page = await open();
    await page.close();
    expect(codes(await auditMasthead(page))).toEqual(["setup"]);
  });

  it("returns a setup error for unusable options", async () => {
    expect(codes(await audit({}, { widths: [0] }))).toEqual(["setup"]);
    expect(codes(await audit({}, { themes: [] }))).toEqual(["setup"]);
  });

  it("returns every kind of failure it finds, and leaves the page as it found it", async () => {
    const page = await open({ css: ".mh-link{transition:transform .2s}.mh-link:focus-visible{outline:none}", main: "" });
    try {
      const before = { viewport: page.viewportSize(), html: await page.content() };
      const r = await auditMasthead(page, { themes: ["dark"] });
      expect(codes(r)).toEqual(["focus-outline", "h1-count", "motion"]);
      expect(page.viewportSize()).toEqual(before.viewport);
      expect(await page.content()).toBe(before.html);
      expect(await page.evaluate("typeof window.axe")).toBe("undefined");
    } finally {
      await page.close();
    }
  });

  it("leaves an axe the page already had in place", async () => {
    const page = await open();
    try {
      await page.evaluate(axe.source);
      expect((await auditMasthead(page)).ok).toBe(true);
      expect(await page.evaluate("typeof window.axe")).toBe("object");
    } finally {
      await page.close();
    }
  });
});
