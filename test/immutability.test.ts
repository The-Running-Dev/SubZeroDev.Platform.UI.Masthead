import { describe, expect, it } from "vitest";
import { defaultTheme, defineTheme } from "../src/index.js";
import type { Theme } from "../src/index.js";

const frozenTheme = (t: Theme) => Object.isFrozen(t) && Object.isFrozen(t.tokens);

describe("S3.1 frozen themes (M15)", () => {
  it("freezes defaultTheme and its tokens", () => expect(frozenTheme(defaultTheme)).toBe(true));
  it("freezes every theme defineTheme returns", () => {
    const r = defineTheme({ colorLink: "red" });
    expect(r.ok && frozenTheme(r.value)).toBe(true);
  });
  // darkTheme, lightTheme and ecosystem are checked in S6, where they are created.
});

describe("S3.2 defineTheme keeps no reference to its argument", () => {
  it("is unaffected by later mutation", () => {
    const input: { colorLink: string } = { colorLink: "red" };
    const r = defineTheme(input);
    if (!r.ok) throw new Error("expected ok");
    const before = JSON.stringify(r.value.tokens);
    input.colorLink = "blue";
    expect(JSON.stringify(r.value.tokens)).toBe(before);
    expect(r.value.tokens.colorLink).toBe("red");
  });
  it("reads each supplied token once", () => {
    let reads = 0;
    const input = { get colorLink() { reads++; return "red"; } };
    defineTheme(input);
    expect(reads).toBe(1);
  });
});

describe("S3.3 assignment throws in strict mode", () => {
  it("throws TypeError and leaves the theme unchanged", () => {
    "use strict";
    const before = JSON.stringify(defaultTheme.tokens);
    expect(() => {
      (defaultTheme.tokens as unknown as Record<string, string>)["colorLink"] = "red";
    }).toThrow(TypeError);
    expect(JSON.stringify(defaultTheme.tokens)).toBe(before);
  });
});

describe("S3.4 readonly does not prevent a writable alias", () => {
  it("a Theme assigns to a mutable tokens record without a diagnostic", () => {
    const alias: { tokens: Record<string, string> } = defaultTheme;
    expect(Object.isFrozen(alias.tokens)).toBe(true); // the freeze, not the type, is the guarantee
  });
});
