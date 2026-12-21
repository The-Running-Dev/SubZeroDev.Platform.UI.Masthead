import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { defaultTheme, defineTheme, validateMasthead } from "../src/index.js";
import type { MastheadContent } from "../src/index.js";
import { kebab, tokenNames, tokenValueProblem } from "../src/theme.js";

const require = createRequire(import.meta.url);
// eslint-disable-next-line @typescript-eslint/no-require-imports
const csstree = require("css-tree") as typeof import("css-tree");

const tokenErrors = (value: string) => {
  const r = defineTheme({ colorLink: value });
  return r.ok ? [] : r.errors;
};

describe("S2.1 blocklist", () => {
  it.each(["url(x)", "URL(x)", "red @import", "red @IMPORT", "a;b", "a{b", "a}b", "x </style", "x </STYLE"])(
    "rejects %j with one token-invalid at theme.colorLink",
    (v) => {
      const errs = tokenErrors(v);
      expect(errs).toHaveLength(1);
      expect(errs[0]).toMatchObject({ code: "token-invalid", path: "theme.colorLink" });
    },
  );
});

const rejected = [
  "", "   ", "rgb(1 2 3", "rgb(1 2 3))", "calc(1px + (2px)", "[a", "a]", '"Inter', "'Inter", '"a\\"',
  "red /*", "red */", "/* x */ red", '"a/*b"', "red\\", "red\\\\\\",
  "a\tb", "a\nb", "a\fb", "a\rb", "a\u0000b", "a\u007fb",
];
const accepted = [
  "#111113", "#fff", "rgb(17 17 19 / 50%)", "color-mix(in srgb, red 50%, blue)", "Verdana, Geneva, sans-serif",
  'ui-monospace, "Cascadia Code", Consolas, monospace', "'Segoe UI'", "clamp(1.6rem, 2.5vw, 2rem)",
  "calc(100% - (2 * 1rem))", "var(--x, 1rem)", "0", '"a\\\\"',
];

describe("S2.2 containment", () => {
  it.each(rejected)("rejects %j", (v) => {
    expect(tokenErrors(v)).toHaveLength(1);
    expect(tokenErrors(v)[0]!.code).toBe("token-invalid");
  });
});

describe("S2.3 ordinary values pass", () => {
  it.each(accepted)("accepts %j", (v) => {
    expect(tokenValueProblem(v)).toBeNull();
    expect(defineTheme({ colorLink: v }).ok).toBe(true);
  });
  it("accepts every value of defaultTheme", () => {
    for (const name of tokenNames) expect(tokenValueProblem(defaultTheme.tokens[name])).toBeNull();
  });
});

// S2.5: serialize a stylesheet with the value between two sentinel declarations and a sentinel rule,
// parse it with css-tree, and require both sentinels intact exactly when the value was accepted.
function sentinelsIntact(value: string): boolean {
  const css = `:root{--mh-sentinel-a:1;--mh-color-link:${value};--mh-sentinel-b:2;}.mh-sentinel{color:red}`;
  let parseError = false;
  const ast = csstree.parse(css, { onParseError: () => (parseError = true) });
  if (parseError) return false;
  const decls = new Map<string, string>();
  let sentinelRule = false;
  csstree.walk(ast, {
    visit: "Rule",
    enter(node) {
      const sel = csstree.generate(node.prelude);
      if (sel === ".mh-sentinel") sentinelRule = true;
    },
  });
  csstree.walk(ast, {
    visit: "Declaration",
    enter(node) {
      decls.set(node.property, csstree.generate(node.value).trim());
    },
  });
  return sentinelRule && decls.get("--mh-sentinel-a") === "1" && decls.get("--mh-sentinel-b") === "2";
}

describe("S2.5 containment property (M6a)", () => {
  it.each(accepted)("accepted value %j leaves both sentinels intact", (v) => {
    expect(sentinelsIntact(v)).toBe(true);
  });
  // The rejected values of S2.2 split in two when parsed by css-tree. Those that break out of their
  // declaration must leave a sentinel damaged. Those that do not break out are still rejected, because
  // P1 is a syntactic rule broader than containment needs; S2.5's "exactly when" therefore holds in one
  // direction only (accepted => intact). Recorded as a finding in the slice's pull request.
  const overRejected = [
    "", "   ", "rgb(1 2 3))", "a]", "red */", "/* x */ red", '"a/*b"',
    "a\tb", "a\nb", "a\fb", "a\rb", "a\u0000b", "a\u007fb",
  ];
  it.each(rejected.filter((v) => !overRejected.includes(v)))("rejected value %j damages a sentinel", (v) => {
    expect(sentinelsIntact(v)).toBe(false);
  });
  it.each(overRejected)("over-rejected value %j leaves sentinels intact (documented gap)", (v) => {
    expect(sentinelsIntact(v)).toBe(true);
  });
});

describe("S2.6 hrefs admitted", () => {
  const ok = [
    "https://a.example/", "HTTPS://a.example/x?y#z", "http://a.example", "mailto:a@example.com", "MAILTO:a@example.com",
    "/", "/x/y", "./", "./x", "../x", ".", "..", "?q=1", "#section",
  ];
  const content = (href: string): MastheadContent[] => [
    { brand: { text: "B", href } },
    { brand: { text: "B", href: "/" }, localNav: [{ href, label: "L" }] },
    { brand: { text: "B", href: "/" }, ecosystem: [{ href, label: "L" }] },
  ];
  it.each(ok)("admits %j everywhere", (href) => {
    for (const c of content(href)) expect(validateMasthead(c, false)).toEqual([]);
  });
});

describe("S2.7 hrefs rejected", () => {
  const bad = [
    "", " /x", "/x ", "\t/x", "/x\n", "java\tscript:alert(1)", "/\\host", "\\\\host", "//host", "///host",
    "https:host", "https:/host", "javascript:alert(1)", "JavaScript:x", "data:text/html,x", "blob:x",
    "ftp://a.example", "about/", "x:y", "https://", "/x\u0000", "/x\u007f",
  ];
  it.each(bad)("rejects %j as href-scheme at the right path", (href) => {
    const brand = validateMasthead({ brand: { text: "B", href } }, false);
    expect(brand).toHaveLength(1);
    expect(brand[0]).toMatchObject({ code: "href-scheme", path: "brand.href" });
    const nav = validateMasthead({ brand: { text: "B", href: "/" }, localNav: [{ href, label: "L" }] }, false);
    expect(nav.map((e) => [e.code, e.path])).toEqual([["href-scheme", "localNav[0].href"]]);
    const eco = validateMasthead({ brand: { text: "B", href: "/" }, ecosystem: [{ href, label: "L" }] }, false);
    expect(eco.map((e) => [e.code, e.path])).toEqual([["href-scheme", "ecosystem[0].href"]]);
  });
});

describe("S2.10 current", () => {
  const l = (current?: boolean) => ({ href: "/", label: "L", ...(current === undefined ? {} : { current }) });
  const b = { text: "B", href: "/" };
  it("flags two current entries in one row, once per row", () => {
    const errs = validateMasthead({ brand: b, localNav: [l(true), l(true), l(true)], ecosystem: [l(true), l(true)] }, false);
    expect(errs.map((e) => [e.code, e.path])).toEqual([
      ["current-not-unique", "localNav"],
      ["current-not-unique", "ecosystem"],
    ]);
  });
  it("accepts one current in each row", () => {
    expect(validateMasthead({ brand: b, localNav: [l(true), l()], ecosystem: [l(), l(true)] }, false)).toEqual([]);
  });
});

describe("S2.11 nav conflict (HTML side)", () => {
  const b = { text: "B", href: "/" };
  const nav = [{ href: "/", label: "L" }];
  it("conflicts only when both are non-empty", () => {
    expect(validateMasthead({ brand: b, localNav: nav }, true).map((e) => e.code)).toEqual(["nav-conflict"]);
    expect(validateMasthead({ brand: b, localNav: nav }, false)).toEqual([]);
    expect(validateMasthead({ brand: b, localNav: [] }, true)).toEqual([]);
    expect(validateMasthead({ brand: b }, true)).toEqual([]);
  });
});

describe("S2.12 blank text (P2)", () => {
  it.each(["", " "])("rejects %j in every text field at that path", (v) => {
    const errs = validateMasthead(
      {
        brand: { text: v, href: "/" },
        localNav: [{ href: "/", label: v }],
        ecosystem: [{ href: "/", label: v }],
        labels: { localNav: v, ecosystem: v },
      },
      false,
    );
    expect(errs.map((e) => [e.code, e.path])).toEqual([
      ["text-empty", "brand.text"],
      ["text-empty", "localNav[0].label"],
      ["text-empty", "ecosystem[0].label"],
      ["text-empty", "labels.localNav"],
      ["text-empty", "labels.ecosystem"],
    ]);
  });
  it("accepts omitted labels and empty meta and slogan", () => {
    expect(validateMasthead({ brand: { text: "B", href: "/" }, meta: "", slogan: "" }, false)).toEqual([]);
  });
});

describe("S2.13 collected in input order", () => {
  it("returns one error of every code, in input order", () => {
    const errs = validateMasthead(
      {
        brand: { text: " ", href: "javascript:x" },
        localNav: [{ href: "/", label: "A", current: true }, { href: "/", label: "B", current: true }],
      },
      true,
    );
    expect(errs.map((e) => [e.code, e.path])).toEqual([
      ["href-scheme", "brand.href"],
      ["text-empty", "brand.text"],
      ["current-not-unique", "localNav"],
      ["nav-conflict", "localNav"],
    ]);
    // token-invalid joins them in renderMasthead, which prepends the theme's errors (S4).
    expect(new Set([...errs.map((e) => e.code), "token-invalid"]).size).toBe(5);
  });
});

describe("token naming", () => {
  it("serializes names as kebab-case under --mh-", () => {
    expect(tokenNames.map(kebab)[0]).toBe("color-background");
    expect(kebab("sizePageHeading")).toBe("size-page-heading");
  });
});
