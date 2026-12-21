import { describe, expect, it } from "vitest";
import { defaultTheme, defineTheme, renderMasthead } from "../src/index.js";
import type { Theme } from "../src/index.js";

const content = { brand: { text: "Brand", href: "/" } } as const;
const theme = (tokens = {}): Theme => {
  const r = defineTheme(tokens);
  if (!r.ok) throw new Error("theme failed");
  return r.value;
};
const render = (t: Theme) => {
  const r = renderMasthead({ ...content, theme: t });
  if (!r.ok) throw new Error("render failed");
  return r.value;
};

describe("S3.1 frozen constants", () => {
  it("freezes defaultTheme, every defined theme, and their tokens", () => {
    for (const t of [defaultTheme, theme(), theme({ colorLink: "#000" })]) {
      expect(Object.isFrozen(t)).toBe(true);
      expect(Object.isFrozen(t.tokens)).toBe(true);
    }
  });
});

describe("S3.2 defineTheme keeps no reference to its argument", () => {
  it("is unaffected by later mutation of the argument", () => {
    const tokens = { colorLink: "#123456" };
    const t = theme(tokens);
    const before = render(t);
    tokens.colorLink = "red;}body{display:none";
    expect(render(t)).toEqual(before);
    expect(t.tokens.colorLink).toBe("#123456");
  });
});

describe("S3.3 mutation throws in strict mode", () => {
  it("rejects assignment to a token and leaves output unchanged", () => {
    "use strict";
    const before = render(defaultTheme);
    const tokens = defaultTheme.tokens as unknown as Record<string, string>;
    expect(() => {
      tokens.colorLink = "red";
    }).toThrow(TypeError);
    expect(() => {
      (defaultTheme as unknown as Record<string, unknown>).tokens = {};
    }).toThrow(TypeError);
    expect(() => {
      (defaultTheme as unknown as Record<string, unknown>).extra = 1;
    }).toThrow(TypeError);
    expect(render(defaultTheme)).toEqual(before);
  });
});

describe("S3.4 Theme is assignable to a mutable type", () => {
  it("compiles, which is why the runtime freeze is the guarantee", () => {
    const mutable: { tokens: Record<string, string> } = defaultTheme;
    expect(mutable.tokens).toBe(defaultTheme.tokens);
  });
});
