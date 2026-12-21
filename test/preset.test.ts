import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { defaultTheme, defineTheme, renderMasthead } from "../src/index.js";
import { ecosystem, ecosystemLabel, darkTheme, lightTheme } from "../src/presets/subzerodev.js";
import { declarations, tokenNames, tokenValueProblem } from "../src/theme.js";
import { hrefAdmitted } from "../src/validate.js";
import { themeContrasts } from "./contrast.js";

const require = createRequire(import.meta.url);
const csstree = require("css-tree") as typeof import("css-tree");
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

describe("S6.1 ecosystem (M17)", () => {
  it("has exactly the three entries, in order", () => {
    expect(ecosystem.map((e) => [e.label, e.href])).toEqual([
      ["SubZeroDev.com", "https://subzerodev.com/"],
      ["Journal", "https://blog.subzerodev.com/"],
      ["Portfolio", "https://portfolio.subzerodev.com/"],
    ]);
  });
  it("every href passes M3 and is absolute https; none equal; none current", () => {
    for (const e of ecosystem) {
      expect(hrefAdmitted(e.href)).toBe(true);
      expect(e.href.startsWith("https:")).toBe(true);
      expect("current" in e).toBe(false);
    }
    expect(new Set(ecosystem.map((e) => e.href)).size).toBe(3);
  });
});

describe("S6.2 label and themes", () => {
  it("has the label", () => expect(ecosystemLabel).toBe("SubZeroDev sites"));
  it.each([["darkTheme", darkTheme], ["lightTheme", lightTheme]] as const)("%s passes S2.3 and S4.9", (_n, t) => {
    for (const k of tokenNames) expect(tokenValueProblem(t.tokens[k])).toBeNull();
    expect(defineTheme({ ...t.tokens }).ok).toBe(true);
    for (const c of themeContrasts(t)) expect(c).toBeGreaterThanOrEqual(4.5);
  });
});

describe("S6.3 presets/subzerodev.css", () => {
  const css = readFileSync(path.join(root, "dist", "presets", "subzerodev.css"), "utf8");
  it("declares darkTheme under :root and lightTheme under html[data-theme='light'], and nothing else", () => {
    const ast = csstree.parse(css);
    const rules: [string, string][] = [];
    let atrules = 0;
    csstree.walk(ast, {
      visit: "Atrule",
      enter: () => void atrules++,
    });
    csstree.walk(ast, {
      visit: "Rule",
      enter: (node) => void rules.push([csstree.generate(node.prelude), csstree.generate(node.block)]),
    });
    expect(atrules).toBe(0);
    expect(rules.map((r) => r[0])).toEqual([":root", 'html[data-theme="light"]']);
    expect(css).toBe(`:root{${declarations(darkTheme)}}\nhtml[data-theme='light']{${declarations(lightTheme)}}`);
  });
});

describe("S3 on the preset (M15)", () => {
  const frozen = (t: { tokens: object }) => Object.isFrozen(t) && Object.isFrozen(t.tokens);
  it("S3.1 freezes darkTheme, lightTheme, ecosystem and each entry", () => {
    expect(frozen(darkTheme) && frozen(lightTheme)).toBe(true);
    expect(Object.isFrozen(ecosystem)).toBe(true);
    for (const e of ecosystem) expect(Object.isFrozen(e)).toBe(true);
  });
  it("S3.3 refuses mutation with TypeError and renders byte-identically afterwards", () => {
    const render = () => renderMasthead({ brand: { text: "B", href: "/" }, ecosystem, theme: darkTheme });
    const before = JSON.stringify(render());
    expect(() => {
      (darkTheme.tokens as unknown as Record<string, string>)["colorLink"] = "red";
    }).toThrow(TypeError);
    expect(() => {
      (ecosystem[0] as unknown as { href: string }).href = "https://evil.example/";
    }).toThrow(TypeError);
    expect(() => (ecosystem as unknown as unknown[]).push({})).toThrow(TypeError);
    expect(JSON.stringify(render())).toBe(before);
  });
  it("S3.5 mapping the ecosystem to mark one entry current type-checks, renders and marks exactly it", () => {
    const marked = ecosystem.map((e) => ({ ...e, current: e.href === "https://blog.subzerodev.com/" }));
    const r = renderMasthead({ brand: { text: "B", href: "/" }, ecosystem: marked });
    if (!r.ok) throw new Error(JSON.stringify(r.errors));
    expect(r.value.html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(r.value.html).toContain('<a class="mh-link" href="https://blog.subzerodev.com/" aria-current="page">Journal</a>');
  });
});

describe("S4.8 no preset value in the core (M12)", () => {
  const coreFiles = readdirSync(path.join(root, "dist"), { withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => path.join(root, "dist", e.name));
  const presetOnly = new Set<string>();
  // A value the default theme also holds is not the preset's own (white is white).
  const defaults = new Set(tokenNames.map((k) => defaultTheme.tokens[k].toLowerCase()));
  for (const t of [darkTheme, lightTheme]) for (const k of tokenNames) if (!defaults.has(t.tokens[k].toLowerCase())) presetOnly.add(t.tokens[k]);
  it("has preset-only values to look for", () => expect(presetOnly.size).toBeGreaterThan(8));
  it.each(coreFiles)("%s holds none of them", (f) => {
    const text = readFileSync(f, "utf8").toLowerCase();
    for (const v of presetOnly) expect(text).not.toContain(v.toLowerCase());
  });
});

describe("M6b for the preset themes", () => {
  it("carry no fetch sequence", () => {
    for (const t of [darkTheme, lightTheme]) {
      for (const k of tokenNames) expect(t.tokens[k]).not.toMatch(/@import|@font-face|url\(|image-set\(|\bsrc\(|<\/style/i);
    }
  });
});
