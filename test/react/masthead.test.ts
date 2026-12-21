import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseFragment } from "parse5";
import { createElement } from "react";
import type { ReactNode } from "react";
import { version } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { renderMasthead, validateMasthead } from "../../src/index.js";
import type { MastheadContent, MastheadError } from "../../src/index.js";
import { Masthead, MastheadInputError } from "../../src/react/index.js";
import type { LinkComponent } from "../../src/react/index.js";
import { fixtures, slotFree } from "../helpers.js";
import { admitted, rejected } from "../hrefCorpus.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

/** The parsed DOM as a canonical string: elements in order, attributes sorted, text. M16 is about this, not bytes. */
function canonical(html: string): string {
  const walk = (n: any): string => {
    if (n.nodeName === "#text") return JSON.stringify(n.value);
    const attrs = (n.attrs ?? [])
      .map((a: { name: string; value: string }) => `${a.name}=${JSON.stringify(a.value)}`)
      .sort()
      .join(" ");
    return `<${n.nodeName} ${attrs}>${(n.childNodes ?? []).map(walk).join("")}</${n.nodeName}>`;
  };
  return parseFragment(html).childNodes.map(walk).join("");
}
const reactHtml = (props: Parameters<typeof Masthead>[0]) => renderToStaticMarkup(createElement(Masthead, props) as never);
const htmlHtml = (content: MastheadContent) => {
  const r = renderMasthead(content);
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  return r.value.html;
};
const pairs = (errors: readonly MastheadError[]) => errors.map((e) => `${e.code}@${e.path}`).sort();

// S5.5: scripts/test.mjs runs this directory against React 18.2.0, 19.1.1 and the root 19.2.0.
it(`S5.5 runs against React ${process.env["REACT_MATRIX"] ?? "root"}`, () => {
  console.log(`react ${version}`);
  if (process.env["REACT_MATRIX"]) expect(version).toBe(process.env["REACT_MATRIX"]);
});

describe("S5.1 element-tree equivalence (M16)", () => {
  it.each(Object.entries(fixtures).map(([n, i]) => [n, slotFree(i)] as const))("%s", (_n, content) => {
    expect(canonical(reactHtml(content))).toBe(canonical(htmlHtml(content)));
  });
  it("matches with nothing optional and with empty arrays", () => {
    const c = { brand: { text: "B", href: "/" }, localNav: [], ecosystem: [], meta: "", slogan: "" };
    expect(canonical(reactHtml(c))).toBe(canonical(htmlHtml(c)));
  });
  it("renders slots where the Markup block says, and treats null/false/true/'' as empty", () => {
    const html = reactHtml({ brand: { text: "B", href: "/" }, ecosystem: [{ href: "/e", label: "E" }], aside: "A", nav: "N" });
    expect(canonical(html)).toBe(canonical(htmlHtml({ brand: { text: "B", href: "/" }, ecosystem: [{ href: "/e", label: "E" }], slots: { asideHtml: "A", navHtml: "N" } } as never)));
    for (const empty of [undefined, null, false, true, ""] as ReactNode[]) {
      const out = reactHtml({ brand: { text: "B", href: "/" }, aside: empty, nav: empty });
      expect(out).not.toContain("slot");
      expect(out).not.toContain("mh-aside");
    }
  });
});

describe("S5.2 linkAs", () => {
  it("receives className, href, aria-current and children for the brand and every link", () => {
    const seen: Record<string, unknown>[] = [];
    const Link: LinkComponent = (props) => {
      seen.push({ ...props });
      return createElement("a", { className: props.className, href: props.href, ...(props["aria-current"] ? { "aria-current": props["aria-current"] } : {}) }, props.children);
    };
    const content = slotFree(fixtures["apex"]!) as MastheadContent;
    const html = renderToStaticMarkup(createElement(Masthead, { ...content, linkAs: Link }) as never);
    const total = 1 + (content.localNav?.length ?? 0) + (content.ecosystem?.length ?? 0);
    expect(seen).toHaveLength(total);
    for (const p of seen) expect(Object.keys(p).sort().filter((k) => k !== "aria-current")).toEqual(["children", "className", "href"]);
    expect(seen.filter((p) => p["aria-current"] === "page")).toHaveLength(2);
    expect(canonical(html)).toBe(canonical(htmlHtml(content)));
  });
});

describe("S5.3 invalid content", () => {
  it("throws MastheadInputError whose errors equal validateMasthead's", () => {
    const props = {
      brand: { text: " ", href: "javascript:x" },
      localNav: [{ href: "/", label: "A", current: true }, { href: "/", label: "B", current: true }],
      nav: createElement("div"),
    };
    let thrown: unknown;
    try {
      reactHtml(props);
    } catch (e) {
      thrown = e;
    }
    expect(thrown).toBeInstanceOf(MastheadInputError);
    expect(thrown).toBeInstanceOf(Error);
    expect((thrown as MastheadInputError).errors).toEqual(validateMasthead(props, true));
    expect(pairs((thrown as MastheadInputError).errors)).toEqual(
      ["current-not-unique@localNav", "href-scheme@brand.href", "nav-conflict@localNav", "text-empty@brand.text"],
    );
  });
});

describe("S2.8 one rule, two renderers", () => {
  const places: [string, (href: string) => MastheadContent][] = [
    ["brand", (href) => ({ brand: { text: "B", href } })],
    ["localNav", (href) => ({ brand: { text: "B", href: "/" }, localNav: [{ href, label: "L" }] })],
    ["ecosystem", (href) => ({ brand: { text: "B", href: "/" }, ecosystem: [{ href, label: "L" }] })],
  ];
  it.each([...admitted, ...rejected].flatMap((h) => places.map(([n, make]) => [n, h, make] as const)))(
    "%s %j",
    (_n, href, make) => {
      const content = make(href);
      const html = renderMasthead(content);
      let react: readonly MastheadError[] = [];
      try {
        reactHtml(content);
      } catch (e) {
        react = (e as MastheadInputError).errors;
      }
      expect(pairs(react)).toEqual(pairs(html.ok ? [] : html.errors));
    },
  );
  it("neither renderer imports a validation function other than validateMasthead", () => {
    for (const file of ["src/render.ts", "src/react/index.ts"]) {
      const src = readFileSync(path.join(root, file), "utf8");
      const imports = [...src.matchAll(/import\s*(?:type\s*)?\{([^}]*)\}\s*from\s*"([^"]*)"/g)].filter(([, , from]) => /validate/.test(from!));
      expect(imports.map(([, names]) => names!.trim()), file).toEqual(["validateMasthead"]);
    }
  });
});
