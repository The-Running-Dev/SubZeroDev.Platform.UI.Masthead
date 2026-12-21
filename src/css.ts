import { classPrefix, pageHeadingClass } from "./classes.js";
import { defaultTheme, kebab, tokenNames } from "./theme.js";
import type { Theme } from "./types.js";

const v = (name: string): string => `var(--${classPrefix}${name})`;
const focus = (sel: string): string =>
  `${sel}:focus-visible{outline:2px solid ${v("color-focus")};outline-offset:2px}`;

/** A theme as `--mh-<kebab>: <value>;` declarations, byte for byte as supplied. */
export function declarations(theme: Theme): string {
  return tokenNames.map((n) => `--${classPrefix}${kebab(n)}: ${theme.tokens[n]};`).join("");
}

/** Layer 0 of the theme precedence: zero specificity, so any consumer or preset declaration wins. */
export function themeBlock(theme: Theme): string {
  return `:where(:root){${declarations(theme)}}`;
}

type Rule = { readonly cls: string; readonly rules: readonly string[]; readonly motion?: string };

/** Structural rules, keyed by the class they style, in emission order. */
const rules: readonly Rule[] = [
  {
    cls: "mh-masthead",
    rules: [
      `.mh-masthead{box-sizing:border-box;padding:${v("space-gutter")} ${v("space-inline-inset")};background:${v("color-background")};color:${v("color-text")};font-family:${v("font-body")}}`,
    ],
  },
  {
    cls: "mh-identity-row",
    rules: [`.mh-identity-row{display:flex;flex-wrap:wrap;align-items:flex-start;justify-content:space-between;gap:${v("space-gap")}}`],
  },
  { cls: "mh-identity", rules: [".mh-identity{min-width:0}"] },
  {
    cls: "mh-brand",
    rules: [
      `.mh-brand{color:${v("color-text")};font-size:${v("size-brand")};font-weight:700;line-height:1.2;text-decoration:none}`,
      focus(".mh-brand"),
    ],
    motion: "transition:color .15s ease",
  },
  {
    cls: "mh-meta",
    rules: [`.mh-meta{margin:.25rem 0 0;color:${v("color-text-muted")};font-family:${v("font-mono")};font-size:${v("size-small")}}`],
  },
  {
    cls: "mh-slogan",
    rules: [`.mh-slogan{margin:.25rem 0 0;color:${v("color-text-muted")};font-size:${v("size-slogan")}}`],
  },
  {
    cls: "mh-aside",
    rules: [`.mh-aside{display:flex;flex-direction:column;align-items:flex-end;gap:${v("space-gap")}}`],
  },
  {
    cls: "mh-ecosystem",
    rules: [`.mh-ecosystem{display:flex;flex-wrap:wrap;gap:${v("space-gap")}}`],
  },
  {
    cls: "mh-local",
    rules: [`.mh-local{display:flex;flex-wrap:wrap;gap:${v("space-gap")};margin-top:${v("space-gap")}}`],
  },
  {
    cls: "mh-link",
    rules: [
      `.mh-link{color:${v("color-link")};font-size:${v("size-small")};text-decoration:underline}`,
      `.mh-link[aria-current="page"]{color:${v("color-text")};font-weight:700;text-decoration:none}`,
      focus(".mh-link"),
    ],
    motion: "transition:color .15s ease",
  },
  { cls: "mh-nav-slot", rules: [`.mh-nav-slot{margin-top:${v("space-gap")}}`] },
  {
    cls: "mh-rule",
    rules: [`.mh-rule{margin:${v("space-gap")} 0 0;border:0;border-top:1px solid ${v("color-rule")}}`],
  },
  {
    cls: pageHeadingClass,
    rules: [
      `.${pageHeadingClass}{margin:${v("space-gap")} 0 0;color:${v("color-text")};font-family:${v("font-body")};font-size:${v("size-page-heading")};line-height:1.2}`,
    ],
  },
];

/** Every class the package defines a rule for, in emission order. */
export const styledClasses: readonly string[] = rules.map((r) => r.cls);

/**
 * The structural rules for the classes in `used` (a class with no rule, such as `mh-aside-slot`, is
 * ignored), then the page-heading rule, which is always present. Motion lives in one block under
 * `prefers-reduced-motion: no-preference` (M8).
 */
export function structuralCss(used: ReadonlySet<string>): string {
  const wanted = rules.filter((r) => r.cls === pageHeadingClass || used.has(r.cls));
  const motion = wanted.filter((r) => r.motion !== undefined).map((r) => `.${r.cls}{${r.motion}}`);
  const parts = wanted.flatMap((r) => r.rules);
  if (motion.length > 0) parts.push(`@media (prefers-reduced-motion:no-preference){${motion.join("")}}`);
  return parts.join("\n");
}

/**
 * The theme declarations and the rules for every class the package defines, whether or not a given
 * render uses it, for consumers that render through the React wrapper. `masthead.css` is
 * `mastheadCss(defaultTheme)`.
 */
export function mastheadCss(theme: Theme = defaultTheme): string {
  return `${themeBlock(theme)}\n${structuralCss(new Set(styledClasses))}\n`;
}
