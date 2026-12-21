import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { parseFragment } from "parse5";
import { describe, expect, it } from "vitest";
import { mastheadCss, renderMasthead } from "../src/index.js";
import { darkTheme, ecosystem, ecosystemLabel } from "../src/presets/subzerodev.js";
import { Masthead } from "../src/react/index.js";

type P5 = { tagName?: string; attrs?: { name: string; value: string }[]; childNodes?: P5[] };
const all = (n: P5, out: P5[] = []): P5[] => {
  if (n.tagName) out.push(n);
  (n.childNodes ?? []).forEach((c) => all(c, out));
  return out;
};
const dom = (html: string) => all(parseFragment(html) as unknown as P5);
const attr = (n: P5, k: string) => n.attrs?.find((a) => a.name === k)?.value;
const cls = (n: P5) => (attr(n, "class") ?? "").split(/\s+/);
const markCurrent = (href: string) => ecosystem.map((e) => ({ ...e, current: e.href === href }));

describe("S7.1 apex fixture", () => {
  const r = renderMasthead({
    brand: { text: "SubZeroDev", href: "./" },
    meta: "Since 2014",
    slogan: "A slogan",
    localNav: ["#about", "#work", "#cv", "#contact"].map((h) => ({ href: h, label: h.slice(1) })),
    ecosystem: markCurrent("https://subzerodev.com/"),
    labels: { ecosystem: ecosystemLabel },
    theme: darkTheme,
  });
  it("returns ok", () => expect(r.ok).toBe(true));
  it("marks only its own entry and carries the label", () => {
    if (!r.ok) throw new Error("not ok");
    expect(r.value.html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(r.value.html).toContain(`aria-label="${ecosystemLabel}"`);
    expect(r.value.html).toContain('href="https://subzerodev.com/" aria-current="page"');
  });
  it("its output has no forbidden elements, fetch sequences or off-prefix classes", () => {
    if (!r.ok) throw new Error("not ok");
    for (const el of dom(r.value.html)) {
      expect(["script", "style", "link", "img", "iframe", "object", "embed", "svg", "video", "audio", "source"]).not.toContain(el.tagName);
      for (const c of cls(el).filter(Boolean)) expect(c.startsWith("mh-")).toBe(true);
    }
    expect(r.value.css).not.toMatch(/@import|@font-face|url\(|image-set\(|\bsrc\(|<\/style/i);
  });
});

const standIn = (links: [string, string][]) =>
  createElement("div", { id: "navbar" }, createElement("button", { id: "nav-btn" }, "Toggle"), ...links.map(([h, l]) => createElement("a", { key: h, href: h }, l)));

describe("S7.2 Journal fixture", () => {
  it("renders brand, an aside, a nav slot and the Journal entry current", () => {
    const html = renderToStaticMarkup(
      createElement(Masthead, {
        brand: { text: "SubZeroDev Journal", href: "/" },
        ecosystem: markCurrent("https://blog.subzerodev.com/"),
        aside: createElement("button", { id: "aside-btn" }, "Reading controls"),
        nav: standIn([["/docs", "Docs"]]),
      }),
    );
    expect(html).toContain('href="https://blog.subzerodev.com/" aria-current="page"');
    expect(html).toContain('<div class="mh-aside-slot"><button id="aside-btn">Reading controls</button></div>');
    expect(html).toContain('<div class="mh-nav-slot"><div id="navbar">');
  });
  // The hydration half of S7.2 is S5.4's test in test/react-matrix.test.ts, which uses the same shape.
});

describe("S7.3 Portfolio fixture", () => {
  const html = renderToStaticMarkup(
    createElement(Masthead, {
      brand: { text: "SubZeroDev Portfolio", href: "/" },
      ecosystem: markCurrent("https://portfolio.subzerodev.com/"),
      nav: standIn([["/", "Portfolio"], ["/projects/", "Projects"], ["/cv/", "CV"]]),
    }),
  );
  const els = dom(html);
  it("has exactly one nav.mh-ecosystem and no aside slot", () => {
    expect(els.filter((e) => e.tagName === "nav" && cls(e).includes("mh-ecosystem"))).toHaveLength(1);
    expect(html).not.toContain("mh-aside-slot");
  });
  it("links no sibling site or github.com inside .mh-nav-slot", () => {
    const slot = els.find((e) => cls(e).includes("mh-nav-slot"))!;
    for (const a of all(slot).filter((e) => e.tagName === "a")) {
      expect(attr(a, "href")).not.toMatch(/subzerodev\.com|github\.com/);
    }
  });
});

describe("masthead.css for React consumers", () => {
  it("is non-empty and prefixed", () => expect(mastheadCss()).toContain(".mh-masthead{"));
});
