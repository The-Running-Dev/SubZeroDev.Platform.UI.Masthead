import type { MastheadError, Result, Theme, ThemeTokens } from "./types.js";

type TokenName = keyof ThemeTokens;

/** Token names in declaration order. The order is the order custom properties are emitted in. */
export const tokenNames = [
  "colorBackground",
  "colorText",
  "colorTextMuted",
  "colorRule",
  "colorLink",
  "colorFocus",
  "fontBody",
  "fontMono",
  "sizeBrand",
  "sizeSlogan",
  "sizeSmall",
  "sizePageHeading",
  "spaceGutter",
  "spaceInlineInset",
  "spaceGap",
] as const satisfies readonly TokenName[];

export const kebab = (name: string): string => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

const BLOCKLIST = ["url(", "@import", ";", "{", "}", "</style"];

/**
 * Whether `value` is a token value the package will serialize: the blocklist, then declaration
 * containment (P1). The check is about syntax, not content; a valid value is emitted unchanged.
 */
export function isValidTokenValue(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const lower = value.toLowerCase();
  if (BLOCKLIST.some((s) => lower.includes(s))) return false;

  if (value.trim() === "") return false;
  // C0 controls (tab, newline, form feed, carriage return included) and DEL.
  if (/[\u0000-\u001f\u007f]/.test(value)) return false;
  if (value.includes("/*") || value.includes("*/")) return false;

  const closers: string[] = [];
  let quote: string | null = null;
  for (let i = 0; i < value.length; i++) {
    const c = value[i]!;
    if (c === "\\") {
      if (i === value.length - 1) return false; // odd trailing backslash escapes the serializer's `;`
      i++; // the escaped character is inert
      continue;
    }
    if (quote !== null) {
      if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'") quote = c;
    else if (c === "(") closers.push(")");
    else if (c === "[") closers.push("]");
    else if (c === ")" || c === "]") {
      if (closers.pop() !== c) return false;
    }
  }
  return quote === null && closers.length === 0;
}

const tokenError = (name: string): MastheadError => ({
  code: "token-invalid",
  path: `theme.${name}`,
  message: `Theme token "${name}" is not a valid value: it contains a blocked sequence or would not stay within its own declaration.`,
});

/** The first-error-per-token list for a complete or partial token object. `undefined` is skipped when `allowOmitted`. */
export function tokenErrors(tokens: unknown, allowOmitted: boolean): MastheadError[] {
  const source = (typeof tokens === "object" && tokens !== null ? tokens : {}) as Record<string, unknown>;
  const errors: MastheadError[] = [];
  for (const name of tokenNames) {
    const value = source[name];
    if (value === undefined && allowOmitted) continue;
    if (!isValidTokenValue(value)) errors.push(tokenError(name));
  }
  return errors;
}

function freezeTheme(tokens: Required<ThemeTokens>): Theme {
  return Object.freeze({ tokens: Object.freeze(tokens) }) as unknown as Theme;
}

const defaults: Required<ThemeTokens> = {
  colorBackground: "#ffffff",
  colorText: "#111113",
  colorTextMuted: "#4b4b55",
  colorRule: "#c9c9d1",
  colorLink: "#1d4ed8",
  colorFocus: "#1d4ed8",
  fontBody: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  fontMono: 'ui-monospace, "Cascadia Code", Consolas, monospace',
  sizeBrand: "clamp(1.6rem, 2.5vw, 2rem)",
  sizeSlogan: "1rem",
  sizeSmall: "0.875rem",
  sizePageHeading: "clamp(1.5rem, 3vw, 2.25rem)",
  spaceGutter: "1rem",
  spaceInlineInset: "1rem",
  spaceGap: "0.75rem",
};

/** The neutral default theme. Frozen. */
export const defaultTheme: Theme = freezeTheme({ ...defaults });

/**
 * Validates `tokens` and returns a complete, frozen theme: the default values merged with the supplied
 * ones. Each token is read once; no reference to the argument is kept. Never throws.
 */
export function defineTheme(tokens: ThemeTokens): Result<Theme> {
  const merged: Record<string, string> = { ...defaults };
  const errors: MastheadError[] = [];
  const source = (typeof tokens === "object" && tokens !== null ? tokens : {}) as Record<string, unknown>;
  for (const name of tokenNames) {
    let value: unknown;
    try {
      value = source[name];
    } catch {
      value = null; // a throwing getter is an invalid value, not an exception
    }
    if (value === undefined) continue;
    if (isValidTokenValue(value)) merged[name] = value;
    else errors.push(tokenError(name));
  }
  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: freezeTheme(merged as Required<ThemeTokens>) };
}
