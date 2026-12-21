// The SubZeroDev preset: the ecosystem row, its label and two themes. Values are transcribed from
// SubZeroDev.com's palette (dark) and the Journal's light palette and masthead rules, so this file is
// their one home in this package. No React here (M11).
import { buildPackageTheme } from "../theme.js";
import type { MastheadLink, Theme } from "../types.js";

const link = (href: string, label: string): MastheadLink => Object.freeze({ href, label });

/** The three sites, in order. Frozen; no entry carries `current` (M15, M17). */
export const ecosystem: readonly MastheadLink[] = Object.freeze([
  link("https://subzerodev.com/", "SubZeroDev.com"),
  link("https://blog.subzerodev.com/", "Journal"),
  link("https://portfolio.subzerodev.com/", "Portfolio"),
]);

export const ecosystemLabel: string = "SubZeroDev sites";

const shared = {
  fontBody: "Verdana, Geneva, sans-serif",
  fontMono: 'ui-monospace, SFMono-Regular, "Cascadia Code", Consolas, monospace',
  sizeBrand: "clamp(1.6rem, 2.5vw, 2rem)",
  sizeSlogan: "clamp(1.05rem, 1.6vw, 1.2rem)",
  sizeSmall: "0.8rem",
  sizePageHeading: "1.953rem",
  spaceGutter: "0.75rem",
  spaceGap: "0.8rem",
} as const;

export const darkTheme: Theme = buildPackageTheme({
  ...shared,
  colorBackground: "#111113",
  colorText: "#F3F1EC",
  colorTextMuted: "#9A989F",
  colorRule: "#2B2B31",
  colorLink: "#6FD3FF",
  colorFocus: "#6FD3FF",
});

export const lightTheme: Theme = buildPackageTheme({
  ...shared,
  colorBackground: "#FFFFFF",
  colorText: "#20242A",
  colorTextMuted: "#535B66",
  colorRule: "#D5DAE0",
  colorLink: "#006A96",
  colorFocus: "#006A96",
});
