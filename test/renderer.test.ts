import * as csstree from "css-tree";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { classPrefix, defaultTheme, defineTheme, mastheadCss, pageHeadingClass, renderMasthead } from "../src/index.js";
import type { Theme } from "../src/index.js";
import { darkTheme, lightTheme } from "../src/presets/subzerodev.js";
import { apexWithPreset, classesOf, elements, fixtures, parseCss, render, slotFree } from "./helpers.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const entries = Object.entries(fixtures);
// Core-only fixtures, plus the apex fixture with the preset (S7.1); S4.8 uses `entries` alone.
const withPreset = [...entries, ["apexWithPreset", apexWithPreset] as const];
const slotFreeEntries = withPreset.map(([n, i]) => [n, slotFree(i)] as const);

const full = {
  brand: { text: "B", href: "/" },
  meta: "M",
  slogan: "S",
  localNav: [{ href: "/a", label: "A", current: true }, { href: "/b", label: "B" }],
  ecosystem: [{ href: "https://x.example/", label: "X", current: true }],
  labels: { localNav: "Local", ecosystem: "Eco" },
} as const;

describe("S4.1 markup", () => {
  it("brand only", () => {
    expect(render({ brand: { text: "B", href: "/" } }).html).toBe(
      '<header class="mh-masthead"><div class="mh-identity-row"><div class="mh-identity"><a class="mh-brand" href="/">B</a></div></div><hr class="mh-rule"></header>',
    );
  });
  it("every typed field", () => {
    expect(render(full).html).toBe(
      '<header class="mh-masthead"><div class="mh-identity-row"><div class="mh-identity">' +
        '<a class="mh-brand" href="/">B</a><p class="mh-meta">M</p><p class="mh-slogan">S</p></div>' +
        '<div class="mh-aside"><nav class="mh-ecosystem" aria-label="Eco"><a class="mh-link" href="https://x.example/" aria-current="page">X</a></nav></div></div>' +
        '<nav class="mh-local" aria-label="Local"><a class="mh-link" href="/a" aria-current="page">A</a><a class="mh-link" href="/b">B</a></nav>' +
        '<hr class="mh-rule"></header>',
    );
  });
  it("each optional element is absent when not supplied", () => {
    const html = render({ brand: { text: "B", href: "/" }, localNav: [], ecosystem: [] }).html;
    for (const c of ["mh-meta", "mh-slogan", "mh-aside", "mh-ecosystem", "mh-local", "mh-nav-slot", "mh-aside-slot"]) {
      expect(html).not.toContain(c);
    }
  });
  it("slots present: aside slot follows the ecosystem row; nav slot replaces the local row", () => {
    const html = render({ ...full, localNav: [], slots: { asideHtml: "<i>a</i>", navHtml: "<i>n</i>" } }).html;
    expect(html).toContain('</nav><div class="mh-aside-slot"><i>a</i></div></div></div><div class="mh-nav-slot"><i>n</i></div><hr');
    expect(html).not.toContain("mh-local");
  });
  it("an aside slot alone still gets the aside wrapper; empty slots render no wrapper", () => {
    expect(render({ brand: full.brand, slots: { asideHtml: "<i>a</i>" } }).html).toContain(
      '<div class="mh-aside"><div class="mh-aside-slot"><i>a</i></div></div>',
    );
    expect(render({ brand: full.brand, slots: { asideHtml: "", navHtml: "" } }).html).not.toContain("slot");
  });
  it("marks current with aria-current only on the current entry", () => {
    expect(render(full).html.match(/aria-current="page"/g)).toHaveLength(2);
  });
});

describe("S4.2 escaping (M2)", () => {
  const nasty = `& < > " '`;
  const escaped = "&amp; &lt; &gt; &quot; &#39;";
  it("escapes every typed field in text and attribute position", () => {
    const html = render({
      brand: { text: nasty, href: `/?a=${nasty}` },
      meta: nasty,
      slogan: nasty,
      localNav: [{ href: `/?a=${nasty}`, label: nasty }],
      ecosystem: [{ href: `/?a=${nasty}`, label: nasty }],
      labels: { localNav: nasty, ecosystem: nasty },
    }).html;
    expect(html.split(escaped).length - 1).toBe(10);
    expect(html.match(/<[a-z]+/g)!.length).toBe(elements(html).length);
  });
});

describe("S4.3 determinism (M1)", () => {
  it.each(entries)("%s: two renders are byte-identical and match the snapshot", (_name, input) => {
    const a = render(input);
    const b = render(input);
    expect(a.html).toBe(b.html);
    expect(a.css).toBe(b.css);
    expect(a).toMatchSnapshot();
  });
});

describe("S4.4 no fetch or execute in markup (M5)", () => {
  const forbiddenTags = ["script", "style", "link", "img", "iframe", "object", "embed", "svg", "video", "audio", "source"];
  it.each(slotFreeEntries)("%s", (_n, input) => {
    for (const el of elements(render(input).html)) {
      expect(forbiddenTags).not.toContain(el.tagName);
      for (const a of el.attrs) {
        expect(["src", "srcset", "style"]).not.toContain(a.name);
        expect(a.name.startsWith("on")).toBe(false);
      }
    }
  });
});

const forbiddenCss = /@import|@font-face|url\(|image-set\(|src\(|<\/style/i;
const themes: [string, Theme][] = [["defaultTheme", defaultTheme], ["darkTheme", darkTheme], ["lightTheme", lightTheme]];

describe("S4.5 no fetch in stylesheet (M6b)", () => {
  it.each(themes)("renderMasthead and mastheadCss for %s", (_name, theme) => {
    for (const [, input] of slotFreeEntries) expect(render({ ...input, theme }).css).not.toMatch(forbiddenCss);
    expect(mastheadCss(theme)).not.toMatch(forbiddenCss);
  });
  it.each(["masthead.css", "presets/subzerodev.css"])("the built %s", (file) => {
    expect(readFileSync(path.join(root, "dist", file), "utf8")).not.toMatch(forbiddenCss);
  });
});

describe("S4.6 prefix (M7)", () => {
  const classSelectors = (css: string): string[] => {
    const out: string[] = [];
    csstree.walk(parseCss(css), { visit: "ClassSelector", enter: (n) => void out.push(n.name) });
    return out;
  };
  const customProps = (css: string): string[] => {
    const out: string[] = [];
    csstree.walk(parseCss(css), {
      enter(n: csstree.CssNode) {
        if (n.type === "Declaration" && n.property.startsWith("--")) out.push(n.property);
        if (n.type === "Function" && n.name === "var") {
          const first = n.children.first;
          if (first?.type === "Identifier") out.push(first.name);
        }
      },
    });
    return out;
  };
  it("pageHeadingClass has the prefix", () => expect(pageHeadingClass.startsWith(classPrefix)).toBe(true));
  it.each(withPreset)("%s", (_n, input) => {
    const { html, css } = render(input);
    const used = new Set(classesOf(html));
    for (const c of used) expect(c.startsWith(classPrefix)).toBe(true);
    for (const c of classSelectors(css)) {
      expect(c.startsWith(classPrefix)).toBe(true);
      expect(used.has(c) || c === pageHeadingClass).toBe(true);
    }
    const props = customProps(css);
    expect(props.length).toBeGreaterThan(0);
    for (const p of props) expect(p.startsWith(`--${classPrefix}`)).toBe(true);
  });
  it("mastheadCss defines rules only for prefixed classes", () => {
    for (const c of classSelectors(mastheadCss())) expect(c.startsWith(classPrefix)).toBe(true);
  });
});

describe("S4.7 motion (M8)", () => {
  const motion = new Set(["transform", "translate", "scale", "rotate", "transition", "animation", "scroll-behavior"]);
  const outsideQuery = (css: string): string[] => {
    const found: string[] = [];
    const walk = (node: csstree.CssNode, inQuery: boolean) => {
      if (node.type === "Atrule" && node.name === "media") {
        const prelude = node.prelude ? csstree.generate(node.prelude) : "";
        inQuery = inQuery || /prefers-reduced-motion:\s*no-preference/.test(prelude);
      }
      if (node.type === "Declaration" && !inQuery && (motion.has(node.property) || /^(top|left|right|bottom)$/.test(node.property))) {
        found.push(node.property);
      }
      const children = (node as { children?: csstree.List<csstree.CssNode> }).children;
      children?.forEach((c) => walk(c, inQuery));
      const block = (node as { block?: csstree.CssNode }).block;
      if (block) walk(block, inQuery);
    };
    walk(parseCss(css), false);
    return found;
  };
  it.each(withPreset)("%s", (_n, input) => expect(outsideQuery(render(input).css)).toEqual([]));
  it("mastheadCss, and the detector sees a violation", () => {
    expect(outsideQuery(mastheadCss())).toEqual([]);
    expect(outsideQuery(".a{transition:color 1s}")).toEqual(["transition"]);
    expect(outsideQuery("@media (prefers-reduced-motion: no-preference){.a{transition:color 1s}}")).toEqual([]);
  });
});

describe("S4.8 no SubZeroDev in the core (M12)", () => {
  const walkFiles = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? (["presets", "react"].includes(e.name) ? [] : walkFiles(path.join(dir, e.name))) : [path.join(dir, e.name)],
    );
  it("the built core files contain no subzerodev", () => {
    const dist = path.join(root, "dist");
    expect(existsSync(dist)).toBe(true);
    const files = walkFiles(dist).filter((f) => /\.(js|ts|css)$/.test(f));
    expect(files.length).toBeGreaterThan(5);
    for (const f of files) expect(readFileSync(f, "utf8").toLowerCase(), f).not.toContain("subzerodev");
  });
  it.each(entries)("core-only fixture output %s", (_n, input) => {
    const { html, css } = render(input);
    expect((html + css).toLowerCase()).not.toContain("subzerodev");
  });
});

describe("S4.9 contrast (M13)", () => {
  const lum = (hex: string): number => {
    const n = parseInt(hex.slice(1), 16);
    const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
      const s = c / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a: string, b: string): number => {
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x) as [number, number];
    return (hi + 0.05) / (lo + 0.05);
  };
  it.each(themes)("%s text, muted text and link colours reach 4.5:1", (_n, theme) => {
    const t = theme.tokens;
    for (const fg of [t.colorText, t.colorTextMuted, t.colorLink]) {
      expect(ratio(fg, t.colorBackground)).toBeGreaterThanOrEqual(4.5);
    }
  });
  it("the ratio function is right at its extremes", () => {
    expect(ratio("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(ratio("#777777", "#ffffff")).toBeLessThan(4.5);
  });
});

describe("S4.10 masthead.css", () => {
  it("is byte-identical to mastheadCss(defaultTheme)", () => {
    expect(readFileSync(path.join(root, "dist", "masthead.css"), "utf8")).toBe(mastheadCss(defaultTheme));
  });
});

describe("S4.11 stylesheet order", () => {
  it("is theme block, structural rules, page-heading rule, extraCss", () => {
    const extra = ".mh-brand{color:rgb(1, 2, 3)}";
    const css = render({ ...full, extraCss: extra }).css;
    const at = (s: string) => css.indexOf(s);
    expect(at(":where(:root)")).toBe(0);
    expect(at(":where(:root)")).toBeLessThan(at(".mh-masthead{"));
    expect(at(".mh-masthead{")).toBeLessThan(at(".mh-rule{"));
    expect(at(".mh-rule{")).toBeLessThan(at(`.${pageHeadingClass}{`));
    expect(at(`.${pageHeadingClass}{`)).toBeLessThan(at(extra));
    expect(css.endsWith(extra)).toBe(true);
  });
  it("appends extraCss verbatim and without inspection", () => {
    const extra = "@import url(x); } .evil{";
    expect(render({ brand: full.brand, extraCss: extra }).css.endsWith(`\n${extra}`)).toBe(true);
  });
  it("uses a custom theme's values", () => {
    const t = defineTheme({ colorLink: "#abcdef" });
    if (!t.ok) throw new Error("theme");
    expect(render({ brand: full.brand, theme: t.value }).css).toContain("--mh-color-link: #abcdef;");
  });
});

describe("never throws", () => {
  it("returns errors for hostile input shapes instead of throwing", () => {
    for (const bad of [{}, { brand: null }, { brand: { text: 1, href: 2 } }, { brand: full.brand, localNav: "x" }, { brand: full.brand, theme: null }] as never[]) {
      expect(() => renderMasthead(bad)).not.toThrow();
    }
  });
});

describe("inline inset", () => {
  it("pads blocks with spaceGutter and the inline sides with spaceInlineInset", () => {
    expect(mastheadCss()).toContain(".mh-masthead{box-sizing:border-box;padding:var(--mh-space-gutter) var(--mh-space-inline-inset);");
  });

  it("lets a host zero the inline inset through its theme alone", () => {
    const r = defineTheme({ ...darkTheme.tokens, spaceInlineInset: "0" });
    if (!r.ok) throw new Error("theme should be valid");
    expect(mastheadCss(r.value)).toContain("--mh-space-inline-inset: 0;");
    expect(mastheadCss(r.value)).toContain("--mh-space-gutter: 1.618rem;");
  });

  it("keeps today's inline inset by default in the default theme and both presets", () => {
    expect(defaultTheme.tokens.spaceInlineInset).toBe(defaultTheme.tokens.spaceGutter);
    expect(darkTheme.tokens.spaceInlineInset).toBe(darkTheme.tokens.spaceGutter);
    expect(lightTheme.tokens.spaceInlineInset).toBe(lightTheme.tokens.spaceGutter);
  });
});
