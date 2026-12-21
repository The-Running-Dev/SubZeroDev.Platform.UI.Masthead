/** Fixed class prefix for every class and custom property the package emits. */
export const classPrefix = "mh-" as const;

export { defaultTheme, defineTheme } from "./theme.js";
export { validateMasthead } from "./validate.js";
export { mastheadCss, pageHeadingClass, renderMasthead } from "./render.js";
export type {
  MastheadContent,
  MastheadError,
  MastheadErrorCode,
  MastheadInput,
  MastheadLink,
  RenderedMasthead,
  Result,
  Theme,
  ThemeTokens,
} from "./types.js";
