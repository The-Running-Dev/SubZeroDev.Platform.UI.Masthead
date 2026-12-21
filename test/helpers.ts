import * as csstree from "css-tree";
import { parseFragment } from "parse5";
import type { DefaultTreeAdapterMap } from "parse5";
import { renderMasthead } from "../src/index.js";
import type { MastheadInput } from "../src/index.js";
import { darkTheme, ecosystem, ecosystemLabel } from "../src/presets/subzerodev.js";

type Node = DefaultTreeAdapterMap["node"];
type Element = DefaultTreeAdapterMap["element"];

export function render(input: MastheadInput): { html: string; css: string } {
  const r = renderMasthead(input);
  if (!r.ok) throw new Error(`render failed: ${JSON.stringify(r.errors)}`);
  return r.value;
}

export function elements(html: string): Element[] {
  const out: Element[] = [];
  const walk = (n: Node) => {
    if ("tagName" in n) out.push(n);
    if ("childNodes" in n) n.childNodes.forEach(walk);
  };
  walk(parseFragment(html));
  return out;
}

export const classesOf = (html: string): string[] =>
  elements(html).flatMap((e) => (e.attrs.find((a) => a.name === "class")?.value ?? "").split(/\s+/).filter(Boolean));

export const parseCss = (css: string): csstree.CssNode => csstree.parse(css);

/** Fixtures standing in for the three consumers; no preset is imported (that is slice S6). */
const sites = [
  { href: "https://one.example/", label: "One" },
  { href: "https://two.example/", label: "Two" },
  { href: "https://three.example/", label: "Three" },
];
const mark = (current: string) => sites.map((s) => ({ ...s, ...(s.label === current ? { current: true } : {}) }));

export const fixtures: Record<string, MastheadInput> = {
  brandOnly: { brand: { text: "Brand", href: "/" } },
  apex: {
    brand: { text: "Apex", href: "./" },
    meta: "A line of meta",
    slogan: "A slogan",
    localNav: [
      { href: "#one", label: "One" },
      { href: "#two", label: "Two", current: true },
      { href: "#three", label: "Three" },
    ],
    ecosystem: mark("One"),
    labels: { ecosystem: "Sites" },
  },
  journal: {
    brand: { text: "Journal", href: "https://blog.example/" },
    meta: "meta",
    slogan: "slogan",
    ecosystem: mark("Two"),
    slots: { asideHtml: "<button>aside</button>", navHtml: "<div>nav</div>" },
  },
  portfolio: {
    brand: { text: "Portfolio", href: "/" },
    ecosystem: mark("Three"),
    slots: { navHtml: "<div>nav</div>" },
  },
};

export const slotFree = (input: MastheadInput): MastheadInput => {
  const { slots: _slots, ...rest } = input;
  return rest;
};

/** Marks one entry of a list current, the way each consumer does with the preset's `ecosystem`. */
export const markCurrent = (label: string) => ecosystem.map((e) => (e.label === label ? { ...e, current: true } : e));

/** S7.1: SubZeroDev.com's input shape, with the preset. Not core-only, so S4.8 does not run on it. */
export const apexWithPreset: MastheadInput = {
  brand: { text: "SubZeroDev", href: "./" },
  meta: "A meta line",
  slogan: "A slogan",
  localNav: ["One", "Two", "Three", "Four"].map((label, i) => ({ href: `#s${i + 1}`, label })),
  ecosystem: markCurrent("SubZeroDev.com"),
  labels: { ecosystem: ecosystemLabel },
  theme: darkTheme,
};
