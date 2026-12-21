import type { MastheadInput, MastheadLink } from "../src/index.js";

const ecosystem: readonly MastheadLink[] = [
  { href: "https://example.org/", label: "Example", current: true },
  { href: "https://blog.example.org/", label: "Blog" },
  { href: "https://portfolio.example.org/", label: "Portfolio" },
];

/** Core-only fixtures: nothing here names a package preset. */
export const fixtures: Record<string, MastheadInput> = {
  minimal: { brand: { text: "Brand", href: "/" } },
  full: {
    brand: { text: "Brand", href: "./" },
    meta: "Est. 2020",
    slogan: "A slogan",
    localNav: [
      { href: "#about", label: "About", current: true },
      { href: "#work", label: "Work" },
    ],
    ecosystem,
    labels: { localNav: "Sections", ecosystem: "Our sites" },
  },
  // The shape of the apex consumer: section tabs, an ecosystem row, no slots, no extraCss.
  apex: {
    brand: { text: "Apex", href: "./" },
    meta: "Since 2014",
    slogan: "Primary slogan",
    localNav: [
      { href: "#one", label: "One" },
      { href: "#two", label: "Two" },
      { href: "#three", label: "Three" },
      { href: "#four", label: "Four" },
    ],
    ecosystem,
  },
  withSlots: {
    brand: { text: "Brand", href: "/" },
    slots: { asideHtml: "<button>Controls</button>", navHtml: "<nav>Slotted</nav>" },
  },
  asideOnly: { brand: { text: "Brand", href: "/" }, slots: { asideHtml: "<i>x</i>" } },
};

export const slotFree = Object.entries(fixtures).filter(([, f]) => f.slots === undefined);
