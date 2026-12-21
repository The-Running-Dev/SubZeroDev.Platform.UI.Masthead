import { defineTheme } from "../theme.js";
import type { MastheadLink, Theme } from "../types.js";

/**
 * The SubZeroDev preset. Colours are transcribed from SubZeroDev.com's `src/presentation/palette.ts`
 * (dark, which the Journal's dark palette equals) and the Journal's `html[data-theme='light']` rules in
 * `docs/src/css/custom.css`; fonts, sizes and spacing from the Journal's masthead rules in the same file.
 * This is their one home in this package.
 */

const deepFreeze = <T extends readonly unknown[]>(items: T): T => {
  items.forEach((item) => Object.freeze(item));
  return Object.freeze(items);
};

/** The row's three sites, in order. Each caller marks its own entry current by mapping the list. */
export const ecosystem: readonly MastheadLink[] = deepFreeze([
  { href: "https://subzerodev.com/", label: "SubZeroDev.com" },
  { href: "https://blog.subzerodev.com/", label: "Journal" },
  { href: "https://portfolio.subzerodev.com/", label: "Portfolio" },
] as const);

export const ecosystemLabel = "SubZeroDev sites";

const shared = {
  fontBody: "Verdana, Geneva, sans-serif",
  fontMono: 'ui-monospace, SFMono-Regular, "Cascadia Code", Consolas, monospace',
  sizeBrand: "clamp(1.6rem, 2.5vw, 2rem)",
  sizeSlogan: "clamp(1.05rem, 1.6vw, 1.2rem)",
  sizeSmall: "0.8rem",
  spaceGutter: "1.618rem",
  spaceInlineInset: "1.618rem",
  spaceGap: "0.8rem",
} as const;

function theme(colors: {
  background: string;
  text: string;
  muted: string;
  rule: string;
  link: string;
}): Theme {
  const result = defineTheme({
    ...shared,
    colorBackground: colors.background,
    colorText: colors.text,
    colorTextMuted: colors.muted,
    colorRule: colors.rule,
    colorLink: colors.link,
    colorFocus: colors.link,
  });
  if (!result.ok) throw new Error("The SubZeroDev preset theme is invalid.");
  return result.value;
}

export const darkTheme: Theme = theme({
  background: "#111113",
  text: "#F3F1EC",
  muted: "#9A989F",
  rule: "#2B2B31",
  link: "#6FD3FF",
});

export const lightTheme: Theme = theme({
  background: "#FFFFFF",
  text: "#20242A",
  muted: "#535B66",
  rule: "#D5DAE0",
  link: "#006A96",
});
