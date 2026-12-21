import type { MastheadError, Result, Theme, ThemeTokens } from "./types.js";

/** Token names in declaration order. Each is emitted as `--mh-<kebab-name>`. */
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
  "spaceGap",
] as const satisfies readonly (keyof ThemeTokens)[];

export type TokenName = (typeof tokenNames)[number];
type FullTokens = Readonly<Required<ThemeTokens>>;

export const kebab = (name: string): string => name.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase());

const BLOCKED = ["url(", "@import", ";", "{", "}", "</style"] as const;
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u001f\u007f]/;

/**
 * Token validation (contract, "Token validation"): the blocklist, then declaration containment (P1).
 * Syntax only: a value that passes is not thereby safe to load.
 */
export function tokenValueProblem(value: unknown): string | null {
  if (typeof value !== "string") return "must be a string";
  const lower = value.toLowerCase();
  for (const b of BLOCKED) if (lower.includes(b)) return `contains blocked sequence "${b}"`;
  if (value.trim() === "") return "is empty";
  if (CONTROL.test(value)) return "contains a control character";
  if (value.includes("/*") || value.includes("*/")) return "contains a comment delimiter";

  const stack: string[] = [];
  let quote: string | null = null;
  for (let i = 0; i < value.length; i++) {
    const c = value[i]!;
    if (c === "\\") {
      i++; // the next character is escaped, inside a string or not
      continue;
    }
    if (quote !== null) {
      if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'") quote = c;
    else if (c === "(") stack.push(")");
    else if (c === "[") stack.push("]");
    else if (c === ")" || c === "]") {
      if (stack.pop() !== c) return "has unbalanced brackets";
    }
  }
  if (quote !== null) return "has an unclosed string";
  if (stack.length > 0) return "has unbalanced brackets";
  const trailing = /\\+$/.exec(value);
  if (trailing && trailing[0].length % 2 === 1) return "ends with an unpaired backslash";
  return null;
}

/** Validates every token of a (possibly forged) token set. Errors are at `theme.<token>`. */
export function validateTokens(tokens: unknown): MastheadError[] {
  const errors: MastheadError[] = [];
  if (typeof tokens !== "object" || tokens === null) {
    return [{ code: "token-invalid", path: "theme", message: "theme.tokens must be an object" }];
  }
  const record = tokens as Record<string, unknown>;
  for (const name of tokenNames) {
    const problem = tokenValueProblem(record[name]);
    if (problem !== null) errors.push({ code: "token-invalid", path: `theme.${name}`, message: `theme.${name} ${problem}` });
  }
  return errors;
}

const defaults: FullTokens = {
  colorBackground: "#ffffff",
  colorText: "#15181c",
  colorTextMuted: "#55555c",
  colorRule: "#d4d4d8",
  colorLink: "#0b57d0",
  colorFocus: "#0b57d0",
  fontBody: 'system-ui, -apple-system, "Segoe UI", sans-serif',
  fontMono: 'ui-monospace, "Cascadia Code", Consolas, monospace',
  sizeBrand: "clamp(1.6rem, 2.5vw, 2rem)",
  sizeSlogan: "1rem",
  sizeSmall: "0.875rem",
  sizePageHeading: "1.75rem",
  spaceGutter: "1rem",
  spaceGap: "0.7rem",
};

/**
 * Builds a frozen theme from defaults overlaid with `supplied`, reading each supplied token once.
 * Internal: the preset builds its themes here too. Callers validate first.
 */
export function buildTheme(supplied: ThemeTokens): Theme {
  const tokens: Record<string, string> = { ...defaults };
  for (const name of tokenNames) {
    const v = supplied[name];
    if (v !== undefined) tokens[name] = v;
  }
  return Object.freeze({ tokens: Object.freeze(tokens) }) as unknown as Theme;
}

/** Builds a package theme and throws if its values fail validation (a defect in the package). */
export function buildPackageTheme(supplied: ThemeTokens): Theme {
  const theme = buildTheme(supplied);
  const errors = validateTokens(theme.tokens);
  if (errors.length > 0) throw new Error(errors.map((e) => e.message).join("; "));
  return theme;
}

export const defaultTheme: Theme = buildPackageTheme({});

export function defineTheme(tokens: ThemeTokens): Result<Theme> {
  // Read each supplied token once, so a getter cannot hand validation and the copy different values.
  const copy: Record<string, unknown> = {};
  if (typeof tokens === "object" && tokens !== null) {
    for (const name of tokenNames) {
      const v = (tokens as Record<string, unknown>)[name];
      if (v !== undefined) copy[name] = v;
    }
  }
  const errors: MastheadError[] = [];
  for (const name of tokenNames) {
    if (!(name in copy)) continue;
    const problem = tokenValueProblem(copy[name]);
    if (problem !== null) errors.push({ code: "token-invalid", path: `theme.${name}`, message: `theme.${name} ${problem}` });
  }
  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: buildTheme(copy as ThemeTokens) };
}

/** A theme's custom-property declarations, `--mh-<kebab-name>: <value>;` each, in token order. */
export function declarations(theme: Theme): string {
  const t = theme.tokens as Record<string, string>;
  return tokenNames.map((n) => `--mh-${kebab(n)}: ${t[n]};`).join("");
}
