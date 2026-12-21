import type { MastheadContent, MastheadError, MastheadLink } from "./types.js";

// The build compiles with `lib: ES2022` and no ambient types, so declare the slice of the platform's
// WHATWG URL (M1, M3) this file uses rather than widen the build's globals.
declare class URL {
  constructor(input: string, base?: string);
  readonly protocol: string;
  readonly origin: string;
}

// eslint-disable-next-line no-control-regex
const CONTROL_OR_BACKSLASH = /[\u0000-\u001f\u007f\\]/;
const BASE = "https://masthead.invalid/a/b/";

function canParse(href: string, base?: string): URL | null {
  try {
    return base === undefined ? new URL(href) : new URL(href, base);
  } catch {
    return null;
  }
}

/** The one href rule, M3. Steps are numbered as in the contract. */
export function hrefAdmitted(href: unknown): boolean {
  if (typeof href !== "string" || href === "") return false; // 1
  if (/^\s|\s$/u.test(href)) return false; // 1
  if (CONTROL_OR_BACKSLASH.test(href)) return false; // 2
  if (/^https?:\/\//i.test(href)) return canParse(href) !== null; // 3
  if (/^mailto:/i.test(href)) return canParse(href)?.protocol === "mailto:"; // 3
  const relative =
    href === "/" ||
    href === "." ||
    href === ".." ||
    (href.startsWith("/") && !href.startsWith("//")) ||
    href.startsWith("./") ||
    href.startsWith("../") ||
    href.startsWith("?") ||
    href.startsWith("#"); // 4
  if (!relative) return false; // 5
  return canParse(href, BASE)?.origin === "https://masthead.invalid";
}

const blank = (s: unknown): boolean => typeof s !== "string" || s.trim() === "";

function checkLinks(
  name: "localNav" | "ecosystem",
  links: readonly MastheadLink[] | undefined,
  errors: MastheadError[],
): void {
  if (links === undefined) return;
  let current = 0;
  links.forEach((link, i) => {
    if (!hrefAdmitted(link?.href)) {
      errors.push({ code: "href-scheme", path: `${name}[${i}].href`, message: `${name}[${i}].href is not an admitted href` });
    }
    if (blank(link?.label)) {
      errors.push({ code: "text-empty", path: `${name}[${i}].label`, message: `${name}[${i}].label is blank` });
    }
    if (link?.current === true) current++;
  });
  if (current > 1) {
    errors.push({ code: "current-not-unique", path: name, message: `${name} has ${current} entries marked current` });
  }
}

/**
 * The one content check both renderers run (M3, M4, nav-conflict, P2). Errors are collected, not
 * short-circuited, in input-field order: brand, localNav, ecosystem, labels, then nav-conflict.
 * Within a link, href precedes label.
 */
export function validateMasthead(content: MastheadContent, navSlotPresent: boolean): readonly MastheadError[] {
  const errors: MastheadError[] = [];
  if (!hrefAdmitted(content.brand?.href)) {
    errors.push({ code: "href-scheme", path: "brand.href", message: "brand.href is not an admitted href" });
  }
  if (blank(content.brand?.text)) {
    errors.push({ code: "text-empty", path: "brand.text", message: "brand.text is blank" });
  }
  checkLinks("localNav", content.localNav, errors);
  checkLinks("ecosystem", content.ecosystem, errors);
  for (const key of ["localNav", "ecosystem"] as const) {
    const label = content.labels?.[key];
    if (label !== undefined && blank(label)) {
      errors.push({ code: "text-empty", path: `labels.${key}`, message: `labels.${key} is blank` });
    }
  }
  if (navSlotPresent && (content.localNav?.length ?? 0) > 0) {
    errors.push({ code: "nav-conflict", path: "localNav", message: "localNav and a nav slot were both supplied" });
  }
  return errors;
}
