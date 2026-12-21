import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { renderMasthead, validateMasthead } from "../src/index.js";
import type { MastheadContent } from "../src/index.js";
import { Masthead, MastheadInputError } from "../src/react/index.js";
import type { MastheadProps } from "../src/react/index.js";
import { admittedHrefs, rejectedHrefs } from "./corpus.js";
import { tree } from "./dom.js";
import { slotFree } from "./fixtures.js";

const toProps = (c: MastheadContent): MastheadProps => c;
const reactHtml = (p: MastheadProps) => renderToStaticMarkup(createElement(Masthead, p));

describe("S5.1 element-tree equivalence (M16), React 19.2.0 in this repository", () => {
  it.each(slotFree.map(([n]) => n))("%s", (name) => {
    const input = slotFree.find(([n]) => n === name)![1];
    const html = renderMasthead(input);
    if (!html.ok) throw new Error("fixture invalid");
    expect(tree(reactHtml(toProps(input)))).toEqual(tree(html.value.html));
  });
});

describe("S5.2 linkAs", () => {
  const input = slotFree.find(([n]) => n === "full")![1];
  it("receives className, href, aria-current and children for the brand and every link", () => {
    const seen: Record<string, unknown>[] = [];
    const Link: NonNullable<MastheadProps["linkAs"]> = (p) => {
      seen.push({ ...p });
      return createElement("a", p);
    };
    renderToStaticMarkup(createElement(Masthead, { ...toProps(input), linkAs: Link }));
    expect(seen).toHaveLength(1 + 2 + 3);
    expect(seen[0]).toEqual({ className: "mh-brand", href: "./", children: "Brand" });
    expect(seen[1]).toEqual({ className: "mh-link", href: "https://example.org/", "aria-current": "page", children: "Example" });
    expect(Object.keys(seen[2]!).sort()).toEqual(["children", "className", "href"]);
  });
  it("an <a>-rendering component passes S5.1", () => {
    const Link: NonNullable<MastheadProps["linkAs"]> = (p) => createElement("a", p);
    const html = renderMasthead(input);
    if (!html.ok) throw new Error("fixture invalid");
    expect(tree(renderToStaticMarkup(createElement(Masthead, { ...toProps(input), linkAs: Link })))).toEqual(tree(html.value.html));
  });
});

describe("S5.3 invalid content", () => {
  it("throws MastheadInputError whose errors equal validateMasthead's", () => {
    const bad: MastheadProps = { brand: { text: " ", href: "javascript:x" }, localNav: [{ href: "/", label: "L" }], nav: "x" };
    const expected = validateMasthead(bad, true);
    expect(expected.length).toBe(3);
    try {
      reactHtml(bad);
      throw new Error("did not throw");
    } catch (e) {
      expect(e).toBeInstanceOf(MastheadInputError);
      expect((e as MastheadInputError).errors).toEqual(expected);
    }
  });
});

describe("S2.8 one rule (React side)", () => {
  const pairs = (errs: readonly { code: string; path: string }[]) => errs.map((e) => `${e.code}@${e.path}`).sort();
  const content = (href: string): MastheadProps => ({
    brand: { text: "B", href },
    localNav: [{ href, label: "L" }],
    ecosystem: [{ href, label: "L" }],
  });
  it.each([...admittedHrefs, ...rejectedHrefs])("<Masthead> agrees with renderMasthead on %j", (href) => {
    const r = renderMasthead(content(href));
    let thrown: MastheadInputError | undefined;
    try {
      reactHtml(content(href));
    } catch (e) {
      thrown = e as MastheadInputError;
    }
    expect(thrown === undefined).toBe(r.ok);
    if (!r.ok) expect(pairs(thrown!.errors)).toEqual(pairs(r.errors));
  });
});

describe("S2.11 nav conflict (React values)", () => {
  const nav = [{ href: "/", label: "L" }];
  const b = { text: "B", href: "/" };
  it.each([[null], [false], [true], [""], [undefined]])("treats %j as an empty nav slot", (v) => {
    expect(() => reactHtml({ brand: b, localNav: nav, nav: v })).not.toThrow();
    const html = reactHtml({ brand: b, localNav: nav, nav: v });
    expect(html).toContain("mh-local");
    expect(html).not.toContain("mh-nav-slot");
  });
  it.each([["x"], [0], [createElement("span")]])("treats %j as a non-empty nav slot", (v) => {
    expect(() => reactHtml({ brand: b, localNav: nav, nav: v })).toThrow(MastheadInputError);
  });
  it("renders an empty localNav alongside a nav slot", () => {
    expect(reactHtml({ brand: b, localNav: [], nav: createElement("i") })).toContain('<div class="mh-nav-slot"><i></i></div>');
  });
  it("renders aside only when non-empty", () => {
    expect(reactHtml({ brand: b, aside: false })).not.toContain("mh-aside");
    expect(reactHtml({ brand: b, aside: "x" })).toContain('<div class="mh-aside"><div class="mh-aside-slot">x</div></div>');
  });
});
