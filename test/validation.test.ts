import * as csstree from "css-tree";
import { describe, expect, it } from "vitest";
import { defaultTheme, defineTheme, renderMasthead, validateMasthead } from "../src/index.js";
import type { MastheadContent, MastheadError } from "../src/index.js";

const base: MastheadContent = { brand: { text: "Brand", href: "/" } };
const pairs = (errors: readonly MastheadError[]) => errors.map((e) => `${e.code}@${e.path}`);

const accepted = [
  "#111113",
  "#fff",
  "rgb(17 17 19 / 50%)",
  "color-mix(in srgb, red 50%, blue)",
  "Verdana, Geneva, sans-serif",
  'ui-monospace, "Cascadia Code", Consolas, monospace',
  "'Segoe UI'",
  "clamp(1.6rem, 2.5vw, 2rem)",
  "calc(100% - (2 * 1rem))",
  "var(--x, 1rem)",
  "0",
  '"a\\\\"', // "a\\" : escaped backslash, then close
];
const containmentRejected = [
  "",
  "   ",
  "rgb(1 2 3",
  "rgb(1 2 3))",
  "calc(1px + (2px)",
  "[a",
  "a]",
  '"Inter',
  "'Inter",
  '"a\\"', // "a\" : escaped close
  "red /*",
  "red */",
  "/* x */ red",
  '"a/*b"',
  "red\\",
  "red\\\\\\",
  ..."\u0009\u000a\u000c\u000d\u0000\u007f".split("").map((c) => `red${c}blue`),
];
const blocklisted = ["url(x)", "URL(x)", "@import x", "@IMPORT x", "red;", "red{", "red}", "</style", "</STYLE"];

describe("S2.1 blocklist", () => {
  it.each(blocklisted)("rejects %j with one token-invalid at theme.colorLink", (bad) => {
    const r = defineTheme({ colorLink: `red ${bad} blue` });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(pairs(r.errors)).toEqual(["token-invalid@theme.colorLink"]);
  });
});

describe("S2.2 containment (P1)", () => {
  it.each(containmentRejected)("rejects %j", (bad) => {
    const r = defineTheme({ colorLink: bad });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(pairs(r.errors)).toEqual(["token-invalid@theme.colorLink"]);
  });
});

describe("S2.3 ordinary values pass", () => {
  it.each(accepted)("accepts %j", (good) => {
    expect(defineTheme({ colorLink: good }).ok).toBe(true);
  });
  it("accepts every value in defaultTheme", () => {
    expect(defineTheme({ ...defaultTheme.tokens }).ok).toBe(true);
  });
});

describe("S2.4 serialization unchanged", () => {
  it("emits `--mh-<kebab>: <value>;` byte-identical to the source for every default token", () => {
    const css = renderMasthead({ brand: { text: "B", href: "/" } });
    if (!css.ok) throw new Error("render failed");
    for (const [name, value] of Object.entries(defaultTheme.tokens)) {
      const kebab = name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
      expect(css.value.css).toContain(`--mh-${kebab}: ${value};`);
    }
  });
  it("emits a custom theme's values unchanged", () => {
    const t = defineTheme({ fontBody: "'Segoe UI', \"Inter\", sans-serif" });
    if (!t.ok) throw new Error("theme failed");
    const r = renderMasthead({ ...base, theme: t.value });
    expect(r.ok && r.value.css).toContain("--mh-font-body: 'Segoe UI', \"Inter\", sans-serif;");
  });
});

describe("S2.5 containment property (M6a)", () => {
  const stylesheet = (value: string) =>
    `.s{--a: 1;--t: ${value};--b: 2;}.sentinel{color:red}`;
  const intact = (value: string): boolean => {
    const ast = csstree.parse(stylesheet(value), { positions: false });
    const decls: Record<string, string> = {};
    let rules = 0;
    let sentinel = false;
    csstree.walk(ast, {
      visit: "Rule",
      enter(rule) {
        rules++;
        if (csstree.generate(rule.prelude) === ".sentinel") {
          sentinel = csstree.generate(rule.block) === "{color:red}";
        }
      },
    });
    csstree.walk(ast, {
      visit: "Declaration",
      enter(d) {
        decls[d.property] = d.value.type === "Raw" ? d.value.value.trim() : csstree.generate(d.value);
      },
    });
    return rules === 2 && sentinel && decls["--a"] === "1" && decls["--b"] === "2" && "--t" in decls;
  };

  it.each(accepted)("accepted %j leaves both sentinels and the rule intact", (good) => {
    expect(intact(good)).toBe(true);
  });
  // S2.5 says "exactly when accepted". Five rejected values (a stray closer, and comments that close
  // themselves) are rejected on syntax alone and do not actually escape their declaration, so the
  // converse holds for every other rejected value, not for these. Reported in the PR as a wording
  // defect in S2.5; the safe direction (accepted implies contained) holds for all of them.
  const conservative = ["rgb(1 2 3))", "a]", "red */", "/* x */ red", '"a/*b"'];
  it.each(
    containmentRejected.filter((v) => v.trim() !== "" && !/[\u0000-\u001f\u007f]/.test(v) && !conservative.includes(v)),
  )("rejected %j would break a sentinel", (bad) => {
    expect(intact(bad)).toBe(false);
  });
});

describe("S2.6 / S2.7 hrefs (M3)", () => {
  const admitted = [
    "https://a.example/", "HTTPS://a.example/x?y#z", "http://a.example", "mailto:a@example.com",
    "MAILTO:a@example.com", "/", "/x/y", "./", "./x", "../x", ".", "..", "?q=1", "#section",
  ];
  const rejected = [
    "", " /x", "/x ", "\t/x", "/x\n", "java\tscript:alert(1)", "/\\host", "\\\\host", "//host", "///host",
    "https:host", "https:/host", "javascript:alert(1)", "JavaScript:x", "data:text/html,x", "blob:x",
    "ftp://a.example", "about/", "x:y", "https://", "/x\u0000y", "/x\u007fy",
  ];
  const places = [
    ["brand.href", (href: string): MastheadContent => ({ brand: { text: "B", href } })],
    ["localNav[0].href", (href: string): MastheadContent => ({ ...base, localNav: [{ href, label: "L" }] })],
    ["ecosystem[0].href", (href: string): MastheadContent => ({ ...base, ecosystem: [{ href, label: "L" }] })],
  ] as const;

  for (const [path, make] of places) {
    it.each(admitted)(`admits %j for ${path}`, (href) => {
      expect(validateMasthead(make(href), false)).toEqual([]);
    });
    it.each(rejected)(`rejects %j for ${path}`, (href) => {
      expect(pairs(validateMasthead(make(href), false))).toEqual([`href-scheme@${path}`]);
    });
  }

  it("S2.9 emits an admitted href unchanged once unescaped", () => {
    for (const href of admitted) {
      const r = renderMasthead({ ...base, localNav: [{ href, label: "L" }] });
      if (!r.ok) throw new Error(href);
      const m = /class="mh-local".*?href="([^"]*)"/.exec(r.value.html)!;
      const unescaped = m[1]!.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
      expect(unescaped).toBe(href);
    }
  });
});

describe("S2.10 current", () => {
  const l = (current?: boolean) => ({ href: "/", label: "L", ...(current ? { current } : {}) });
  it("flags two current entries in one row once, per row", () => {
    expect(pairs(validateMasthead({ ...base, localNav: [l(true), l(true), l(true)] }, false))).toEqual(["current-not-unique@localNav"]);
    expect(
      pairs(validateMasthead({ ...base, localNav: [l(true), l(true)], ecosystem: [l(true), l(true)] }, false)),
    ).toEqual(["current-not-unique@localNav", "current-not-unique@ecosystem"]);
  });
  it("accepts one current in each row", () => {
    expect(validateMasthead({ ...base, localNav: [l(true), l()], ecosystem: [l(), l(true)] }, false)).toEqual([]);
  });
});

describe("S2.11 nav conflict", () => {
  const nav = [{ href: "/", label: "L" }];
  it("conflicts only when both are non-empty", () => {
    expect(pairs(validateMasthead({ ...base, localNav: nav }, true))).toEqual(["nav-conflict@localNav"]);
    expect(validateMasthead({ ...base, localNav: nav }, false)).toEqual([]);
    expect(validateMasthead({ ...base, localNav: [] }, true)).toEqual([]);
    expect(validateMasthead(base, true)).toEqual([]);
  });
  it("renderMasthead treats navHtml '' and undefined as empty", () => {
    expect(renderMasthead({ ...base, localNav: nav, slots: { navHtml: "" } }).ok).toBe(true);
    const r = renderMasthead({ ...base, localNav: nav, slots: { navHtml: "<b>x</b>" } });
    expect(r.ok).toBe(false);
  });
});

describe("S2.12 blank text (P2)", () => {
  it.each(["", " "])("rejects %j in every typed label", (blank) => {
    const errors = validateMasthead(
      {
        brand: { text: blank, href: "/" },
        localNav: [{ href: "/", label: blank }],
        ecosystem: [{ href: "/", label: blank }],
        labels: { localNav: blank, ecosystem: blank },
      },
      false,
    );
    expect(pairs(errors)).toEqual([
      "text-empty@brand.text",
      "text-empty@localNav[0].label",
      "text-empty@ecosystem[0].label",
      "text-empty@labels.localNav",
      "text-empty@labels.ecosystem",
    ]);
  });
  it("omitted labels render the defaults; empty meta and slogan are omitted", () => {
    const r = renderMasthead({ ...base, meta: "", slogan: "", localNav: [{ href: "/", label: "L" }], ecosystem: [{ href: "/", label: "L" }] });
    if (!r.ok) throw new Error("failed");
    expect(r.value.html).toContain('aria-label="Site navigation"');
    expect(r.value.html).toContain('aria-label="Related sites"');
    expect(r.value.html).not.toContain("mh-meta");
    expect(r.value.html).not.toContain("mh-slogan");
  });
});

describe("S2.13 collected in input order", () => {
  it("returns an error of every code, in input order", () => {
    const r = renderMasthead({
      brand: { text: " ", href: "javascript:x" },
      localNav: [
        { href: "/", label: "A", current: true },
        { href: "/", label: "B", current: true },
      ],
      slots: { navHtml: "<b>x</b>" },
      theme: { tokens: { ...defaultTheme.tokens, colorLink: "url(x)" } } as never,
    });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(pairs(r.errors)).toEqual([
        "text-empty@brand.text",
        "href-scheme@brand.href",
        "current-not-unique@localNav",
        "nav-conflict@localNav",
        "token-invalid@theme.colorLink",
      ]);
    }
  });
});

describe("S2.14 forged theme", () => {
  it("rejects a theme with a blocklisted value rather than rendering it", () => {
    const forged = { tokens: { ...defaultTheme.tokens, colorText: "red;} body{display:none" } } as never;
    const r = renderMasthead({ ...base, theme: forged });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(pairs(r.errors)).toEqual(["token-invalid@theme.colorText"]);
  });
  it("rejects a theme missing tokens", () => {
    const r = renderMasthead({ ...base, theme: {} as never });
    expect(r.ok).toBe(false);
  });
});
