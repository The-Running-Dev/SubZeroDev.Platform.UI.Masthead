import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseFragment } from "parse5";
import { describe, expect, it } from "vitest";
import { classPrefix, defaultTheme, mastheadCss, pageHeadingClass, renderMasthead, validateMasthead } from "../src/index.js";
import type { MastheadInput, Theme } from "../src/index.js";
import { tokenNames, kebab } from "../src/theme.js";
import { admittedHrefs, rejectedHrefs } from "./corpus.js";
import { fixtures, slotFree } from "./fixtures.js";

const require = createRequire(import.meta.url);
const csstree = require("css-tree") as typeof import("css-tree");
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const render = (input: MastheadInput) => {
  const r = renderMasthead(input);
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  return r.value;
};

// ── a minimal DOM walk over parse5 ──────────────────────────────────────────
type Node = { nodeName: string; tagName?: string; attrs?: { name: string; value: string }[]; childNodes?: Node[] };
const walk = (n: Node, f: (n: Node) => void) => {
  f(n);
  (n.childNodes ?? []).forEach((c) => walk(c, f));
};
const elements = (html: string): Node[] => {
  const out: Node[] = [];
  walk(parseFragment(html) as unknown as Node, (n) => n.tagName !== undefined && out.push(n));
  return out;
};
const attr = (n: Node, name: string) => n.attrs?.find((a) => a.name === name)?.value;

describe("S4.1 markup", () => {
  it("brand only", () => {
    expect(render(fixtures["minimal"]!).html).toBe(
      '<header class="mh-masthead"><div class="mh-identity-row"><div class="mh-identity">' +
        '<a class="mh-brand" href="/">Brand</a></div></div><hr class="mh-rule"></header>',
    );
  });
  it("every typed field", () => {
    expect(render(fixtures["full"]!).html).toBe(
      '<header class="mh-masthead"><div class="mh-identity-row"><div class="mh-identity">' +
        '<a class="mh-brand" href="./">Brand</a><p class="mh-meta">Est. 2020</p><p class="mh-slogan">A slogan</p></div>' +
        '<div class="mh-aside"><nav class="mh-ecosystem" aria-label="Our sites">' +
        '<a class="mh-link" href="https://example.org/" aria-current="page">Example</a>' +
        '<a class="mh-link" href="https://blog.example.org/">Blog</a>' +
        '<a class="mh-link" href="https://portfolio.example.org/">Portfolio</a></nav></div></div>' +
        '<nav class="mh-local" aria-label="Sections"><a class="mh-link" href="#about" aria-current="page">About</a>' +
        '<a class="mh-link" href="#work">Work</a></nav><hr class="mh-rule"></header>',
    );
  });
  it("defaults the nav labels", () => {
    const html = render(fixtures["apex"]!).html;
    expect(html).toContain('aria-label="Related sites"');
    expect(html).toContain('aria-label="Site navigation"');
  });
  it("omits empty meta and slogan", () => {
    const html = render({ brand: { text: "B", href: "/" }, meta: "", slogan: "" }).html;
    expect(html).not.toContain("mh-meta");
    expect(html).not.toContain("mh-slogan");
  });
  it("inserts both slots verbatim", () => {
    const html = render(fixtures["withSlots"]!).html;
    expect(html).toContain('<div class="mh-aside"><div class="mh-aside-slot"><button>Controls</button></div></div>');
    expect(html).toContain('<div class="mh-nav-slot"><nav>Slotted</nav></div><hr class="mh-rule">');
    expect(html).not.toContain("mh-local");
  });
  it("renders no wrapper for an empty slot", () => {
    const html = render({ brand: { text: "B", href: "/" }, slots: { asideHtml: "", navHtml: "" } }).html;
    expect(html).not.toContain("mh-aside");
    expect(html).not.toContain("mh-nav-slot");
  });
  it("shows the aside wrapper without an ecosystem row when only the aside slot is present", () => {
    const html = render(fixtures["asideOnly"]!).html;
    expect(html).toContain('<div class="mh-aside"><div class="mh-aside-slot"><i>x</i></div></div>');
    expect(html).not.toContain("mh-ecosystem");
  });
});

describe("S4.2 escaping (M2)", () => {
  const nasty = `a&b<c>d"e'f`;
  const escaped = "a&amp;b&lt;c&gt;d&quot;e&#39;f";
  it("escapes every typed field in text and attribute position", () => {
    const html = render({
      brand: { text: nasty, href: "/?q=a&b" },
      meta: nasty,
      slogan: nasty,
      localNav: [{ href: "/?x=1&y=2#a", label: nasty }],
      ecosystem: [{ href: "https://a.example/?q=1&r=2", label: nasty }],
      labels: { localNav: nasty, ecosystem: nasty },
    }).html;
    expect(html).not.toContain(nasty);
    expect(html.split(escaped).length - 1).toBe(7); // brand, meta, slogan, 2 labels, 2 nav labels
    expect(html).toContain('href="/?q=a&amp;b"');
    expect(html).toContain('href="/?x=1&amp;y=2#a"');
    // Attribute values are intact after parsing.
    const els = elements(html);
    expect(attr(els.find((e) => attr(e, "class") === "mh-brand")!, "href")).toBe("/?q=a&b");
    expect(attr(els.find((e) => attr(e, "class") === "mh-local")!, "aria-label")).toBe(nasty);
  });
});

describe("S4.3 determinism (M1) and snapshots", () => {
  it.each(Object.keys(fixtures))("%s renders byte-identically twice", (name) => {
    expect(renderMasthead(fixtures[name]!)).toEqual(renderMasthead(fixtures[name]!));
  });
  it.each(Object.keys(fixtures))("%s matches its committed snapshot", (name) => {
    const v = render(fixtures[name]!);
    expect(v.html).toMatchSnapshot("html");
    expect(v.css).toMatchSnapshot("css");
  });
});

const FORBIDDEN_ELEMENTS = ["script", "style", "link", "img", "iframe", "object", "embed", "svg", "video", "audio", "source"];
describe("S4.4 no fetch or execute in markup (M5)", () => {
  it.each(slotFree.map(([n]) => n))("%s has none of the forbidden elements or attributes", (name) => {
    for (const el of elements(render(fixtures[name]!).html)) {
      expect(FORBIDDEN_ELEMENTS).not.toContain(el.tagName);
      for (const a of el.attrs ?? []) {
        expect(["src", "srcset", "style"]).not.toContain(a.name);
        expect(a.name.startsWith("on")).toBe(false);
      }
    }
  });
  it("the detector flags what it should", () => {
    const bad = elements('<p onclick="x">a</p><img src="y"><script>1</script>');
    expect(bad.some((e) => e.tagName === "img")).toBe(true);
    expect(bad.some((e) => e.attrs?.some((a) => a.name.startsWith("on")))).toBe(true);
  });
});

const FETCH = [/@import/i, /@font-face/i, /url\(/i, /image-set\(/i, /\bsrc\(/i, /<\/style/i];
const sheets = () => [
  ...Object.entries(fixtures).map(([n, f]) => [`render:${n}`, render(f).css] as const),
  ["mastheadCss(defaultTheme)", mastheadCss(defaultTheme)] as const,
  ["masthead.css", readFileSync(path.join(root, "dist", "masthead.css"), "utf8")] as const,
  ["presets/subzerodev.css", readFileSync(path.join(root, "dist", "presets", "subzerodev.css"), "utf8")] as const,
];

describe("S4.5 no fetch in stylesheets (M6b)", () => {
  it.each(sheets())("%s holds no forbidden sequence", (_n, css) => {
    for (const re of FETCH) expect(css).not.toMatch(re);
  });
});

describe("S4.6 prefix (M7)", () => {
  const classesOf = (css: string): string[] => {
    const out: string[] = [];
    csstree.walk(csstree.parse(css), { visit: "ClassSelector", enter: (n) => void out.push(n.name) });
    return out;
  };
  it("exports the fixed prefix and heading class", () => {
    expect(classPrefix).toBe("mh-");
    expect(pageHeadingClass.startsWith(classPrefix)).toBe(true);
  });
  it.each(Object.keys(fixtures))("%s: classes, selectors and properties carry the prefix; every selector has a user", (name) => {
    const { html, css } = render(fixtures[name]!);
    const used = new Set<string>();
    for (const el of elements(html)) for (const c of (attr(el, "class") ?? "").split(/\s+/).filter(Boolean)) used.add(c);
    for (const c of used) expect(c.startsWith("mh-")).toBe(true);
    for (const c of classesOf(css)) {
      expect(c.startsWith("mh-")).toBe(true);
      expect(used.has(c) || c === pageHeadingClass).toBe(true);
    }
    for (const m of css.matchAll(/--[A-Za-z0-9_-]+/g)) expect(m[0].startsWith("--mh-")).toBe(true);
  });
});

describe("S4.7 motion (M8)", () => {
  const POSITIONAL = /transform|translate|scale|rotate|\b(top|left|right|bottom|inset|margin|padding|width|height|position|all)\b/;
  const MOTION_PROPS = /^(transform|translate|scale|rotate|animation.*|scroll-behavior)$/;
  function violations(css: string): string[] {
    const out: string[] = [];
    csstree.walk(csstree.parse(css), {
      visit: "Declaration",
      enter(this: { atrule: { name: string; prelude: unknown } | null }, node) {
        const inNoPref =
          this.atrule?.name === "media" &&
          /^\(prefers-reduced-motion:\s*no-preference\)$/.test(csstree.generate(this.atrule.prelude as never).trim());
        const value = csstree.generate(node.value);
        const motion =
          MOTION_PROPS.test(node.property) || (node.property.startsWith("transition") && POSITIONAL.test(value));
        if (motion && !inNoPref) out.push(`${node.property}:${value}`);
      },
    });
    return out;
  }
  it.each(sheets())("%s has no motion outside prefers-reduced-motion: no-preference", (_n, css) => {
    expect(violations(css)).toEqual([]);
  });
  it("the detector flags motion and allows it under no-preference", () => {
    expect(violations(".a{transform:none}")).toEqual(["transform:none"]);
    expect(violations(".a{transition:transform 1s}")).toHaveLength(1);
    expect(violations(".a{transition:color 1s}")).toEqual([]);
    expect(violations("@media (prefers-reduced-motion: no-preference){.a{transform:none}}")).toEqual([]);
    expect(violations("@media (prefers-reduced-motion: reduce){.a{animation:x 1s}}")).toHaveLength(1);
  });
});

describe("S4.8 no preset in the core (M12)", () => {
  const dist = path.join(root, "dist");
  const coreFiles = readdirSync(dist, { withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.join(dist, e.name));
  it("has core files to scan", () => expect(coreFiles.length).toBeGreaterThan(4));
  it.each(coreFiles)("%s names no subzerodev", (f) => {
    expect(readFileSync(f, "utf8")).not.toMatch(/subzerodev/i);
  });
  it.each(slotFree.map(([n]) => n))("%s output names no subzerodev", (name) => {
    const v = render(fixtures[name]!);
    expect(v.html + v.css).not.toMatch(/subzerodev/i);
  });
});

function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}
export const themeContrasts = (t: Theme) =>
  (["colorText", "colorTextMuted", "colorLink"] as const).map((k) => contrast(t.tokens[k], t.tokens.colorBackground));

describe("S4.9 contrast (M13)", () => {
  it("defaultTheme text and link colours reach 4.5:1", () => {
    for (const c of themeContrasts(defaultTheme)) expect(c).toBeGreaterThanOrEqual(4.5);
  });
  it("the contrast helper is correct on known pairs", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 1);
    expect(contrast("#777777", "#ffffff")).toBeLessThan(4.5);
  });
});

describe("S4.10 masthead.css", () => {
  it("is byte-identical to mastheadCss(defaultTheme)", () => {
    expect(readFileSync(path.join(root, "dist", "masthead.css"), "utf8")).toBe(mastheadCss(defaultTheme));
  });
});

describe("S4.11 stylesheet order", () => {
  it("is theme block, structural rules, page-heading rule, extraCss", () => {
    const css = render({ ...fixtures["full"]!, extraCss: ".extra{color:red}" }).css;
    const at = (s: string) => css.indexOf(s);
    expect(at(":where(:root){")).toBe(0);
    expect(at(".mh-masthead{")).toBeGreaterThan(at(":where(:root){"));
    expect(at(".mh-rule{")).toBeGreaterThan(at(".mh-masthead{"));
    expect(at(`.${pageHeadingClass}{`)).toBeGreaterThan(at(".mh-rule{"));
    expect(at(".extra{")).toBeGreaterThan(at(`.${pageHeadingClass}{`));
    expect(css.endsWith(".extra{color:red}")).toBe(true);
  });
  it("omits rules for classes not rendered", () => {
    const css = render(fixtures["minimal"]!).css;
    expect(css).not.toContain(".mh-meta");
    expect(css).not.toContain(".mh-link");
  });
});

describe("S2.4 serialization unchanged", () => {
  it("emits --mh-<kebab>: <value>; byte-identical to each token", () => {
    const block = mastheadCss(defaultTheme).split("\n")[0]!;
    for (const n of tokenNames) expect(block).toContain(`--mh-${kebab(n)}: ${defaultTheme.tokens[n]};`);
    expect(block).toMatchSnapshot("default-theme-block");
  });
});

describe("S2.8 one rule (HTML renderer side)", () => {
  const pairs = (errs: readonly { code: string; path: string }[]) => new Set(errs.map((e) => `${e.code}@${e.path}`));
  const content = (href: string): MastheadInput => ({
    brand: { text: "B", href },
    localNav: [{ href, label: "L" }],
    ecosystem: [{ href, label: "L" }],
  });
  it.each([...admittedHrefs, ...rejectedHrefs])("renderMasthead agrees with validateMasthead on %j", (href) => {
    const r = renderMasthead(content(href));
    const direct = validateMasthead(content(href), false);
    expect(r.ok).toBe(direct.length === 0);
    if (!r.ok) expect(pairs(r.errors)).toEqual(pairs(direct));
  });
  it("imports no validation function other than validateMasthead", () => {
    const src = readFileSync(path.join(root, "src", "render.ts"), "utf8");
    expect(src).toMatch(/import \{ validateMasthead \} from "\.\/validate\.js"/);
    expect(src).not.toMatch(/hrefAdmitted/);
  });
});

describe("S2.9 emitted unchanged", () => {
  it.each(admittedHrefs)("emits %j exactly once unescaped", (href) => {
    const html = render({ brand: { text: "B", href }, localNav: [{ href, label: "L" }] }).html;
    const els = elements(html).filter((e) => attr(e, "href") !== undefined);
    expect(els).toHaveLength(2);
    for (const e of els) expect(attr(e, "href")).toBe(href);
  });
});

describe("S2.14 forged theme", () => {
  it("returns token-invalid for a blocklisted value smuggled in by cast", () => {
    const forged = { tokens: { ...defaultTheme.tokens, colorLink: "url(x)" } } as unknown as Theme;
    const r = renderMasthead({ brand: { text: "B", href: "/" }, theme: forged });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors).toMatchObject([{ code: "token-invalid", path: "theme.colorLink" }]);
  });
  it("collects content and theme errors together, content first", () => {
    const forged = { tokens: { ...defaultTheme.tokens, colorText: "a;b" } } as unknown as Theme;
    const r = renderMasthead({ brand: { text: " ", href: "/" }, theme: forged });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.map((e) => e.code)).toEqual(["text-empty", "token-invalid"]);
  });
  it("mastheadCss never emits a forged theme", () => {
    const forged = { tokens: { ...defaultTheme.tokens, colorLink: "red;x" } } as unknown as Theme;
    expect(mastheadCss(forged)).toBe(mastheadCss(defaultTheme));
  });
});

describe("totality (M1)", () => {
  it("returns for odd but typed input", () => {
    const r = renderMasthead({ brand: { text: "B", href: "/" }, localNav: [], ecosystem: [], labels: {}, slots: {} });
    expect(r.ok).toBe(true);
  });
});
