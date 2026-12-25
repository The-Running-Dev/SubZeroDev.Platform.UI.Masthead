import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { defaultTheme, defineTheme, renderMasthead, validateMasthead } from "../src/index.js";
import { darkTheme, ecosystem, ecosystemLabel, lightTheme } from "../src/presets/subzerodev.js";
import { apexWithPreset, elements, markCurrent, render } from "./helpers.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const base = { brand: { text: "B", href: "/" } } as const;

describe("S6.1 ecosystem (M17)", () => {
  it("is exactly the three sites, in order", () => {
    expect(ecosystem).toEqual([
      { href: "https://subzerodev.com/", label: "SubZeroDev.com" },
      { href: "https://blog.subzerodev.com/", label: "Journal" },
      { href: "https://portfolio.subzerodev.com/", label: "Portfolio" },
    ]);
  });
  it("has https hrefs that pass M3, no duplicates, and no current", () => {
    expect(new Set(ecosystem.map((e) => e.href)).size).toBe(3);
    for (const e of ecosystem) {
      expect(e.href.startsWith("https:")).toBe(true);
      expect(e).not.toHaveProperty("current");
    }
    expect(validateMasthead({ ...base, ecosystem }, false)).toEqual([]);
  });
});

describe("S6.2 label and themes", () => {
  it("has the Journal's label", () => expect(ecosystemLabel).toBe("SubZeroDev sites"));
  it.each([["darkTheme", darkTheme], ["lightTheme", lightTheme]])("%s passes token validation (S2.3)", (_n, theme) => {
    expect(defineTheme({ ...theme.tokens }).ok).toBe(true);
    expect(renderMasthead({ ...base, theme }).ok).toBe(true);
  });
  it("both themes draw the divider from their own text and background", () => {
    const rule = "color-mix(in srgb, var(--mh-color-text) 75%, var(--mh-color-background))";
    expect([darkTheme.tokens.colorRule, lightTheme.tokens.colorRule]).toEqual([rule, rule]);
  });
  it("the themes carry the transcribed colours", () => {
    expect(darkTheme.tokens).toMatchObject({ colorBackground: "#111113", colorText: "#F3F1EC", colorLink: "#6FD3FF" });
    expect(lightTheme.tokens).toMatchObject({ colorBackground: "#FFFFFF", colorText: "#20242A", colorLink: "#006A96" });
  });
});

describe("S6.3 presets/subzerodev.css", () => {
  const css = readFileSync(path.join(root, "dist", "presets", "subzerodev.css"), "utf8");
  const decls = (t: typeof darkTheme) =>
    Object.entries(t.tokens)
      .map(([n, v]) => `--mh-${n.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}: ${v};`)
      .join("");
  it("is darkTheme under :root and lightTheme under html[data-theme='light'], and nothing else", () => {
    expect(css).toBe(`:root{${decls(darkTheme)}}\nhtml[data-theme='light']{${decls(lightTheme)}}\n`);
  });
});

describe("S3 immutability of the preset (M15)", () => {
  it("S3.1 freezes the themes, their tokens, the list and each entry", () => {
    for (const t of [darkTheme, lightTheme]) {
      expect(Object.isFrozen(t)).toBe(true);
      expect(Object.isFrozen(t.tokens)).toBe(true);
    }
    expect(Object.isFrozen(ecosystem)).toBe(true);
    for (const e of ecosystem) expect(Object.isFrozen(e)).toBe(true);
  });
  it("S3.3 throws on mutation and leaves the next render unchanged", () => {
    "use strict";
    const before = render({ ...base, theme: darkTheme, ecosystem });
    expect(() => {
      (darkTheme.tokens as unknown as Record<string, string>)["colorLink"] = "red";
    }).toThrow(TypeError);
    expect(() => {
      (lightTheme.tokens as unknown as Record<string, string>)["colorLink"] = "red";
    }).toThrow(TypeError);
    expect(() => {
      (ecosystem[0] as unknown as { href: string }).href = "https://evil.example/";
    }).toThrow(TypeError);
    expect(() => (ecosystem as unknown as unknown[]).push({})).toThrow(TypeError);
    expect(render({ ...base, theme: darkTheme, ecosystem })).toEqual(before);
    expect(defaultTheme.tokens.colorLink).not.toBe("red");
  });
  it("S3.5 mapping the list to mark one entry current type-checks, renders, and marks exactly that entry", () => {
    const marked = ecosystem.map((e) => ({ ...e, current: e.href === "https://blog.subzerodev.com/" }));
    const { html } = render({ ...base, ecosystem: marked });
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toContain('href="https://blog.subzerodev.com/" aria-current="page">Journal');
  });
});

describe("S7.1 apex fixture", () => {
  it("renders ok with the preset and marks SubZeroDev.com current", () => {
    const { html } = render(apexWithPreset);
    expect(html).toContain('href="https://subzerodev.com/" aria-current="page">SubZeroDev.com');
    expect(html).toContain('aria-label="SubZeroDev sites"');
    expect(html).toContain('<a class="mh-brand" href="./">SubZeroDev</a>');
  });
});

describe("S7.3 Portfolio fixture", () => {
  it("has one nav.mh-ecosystem and no sibling-site link inside the nav slot", () => {
    const navHtml = '<nav><a href="/">Portfolio</a><a href="/projects/">Projects</a><a href="/cv/">CV</a></nav>';
    const { html } = render({ ...base, ecosystem: markCurrent("Portfolio"), slots: { navHtml } });
    const els = elements(html);
    const eco = els.filter((e) => e.tagName === "nav" && e.attrs.some((a) => a.name === "class" && a.value === "mh-ecosystem"));
    expect(eco).toHaveLength(1);
    const slot = html.slice(html.indexOf('<div class="mh-nav-slot">'), html.indexOf('<hr'));
    expect(slot).not.toMatch(/subzerodev\.com|github\.com/);
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
  });
});
