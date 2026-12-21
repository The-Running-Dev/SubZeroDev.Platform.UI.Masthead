import type { MastheadContent, MastheadError, MastheadErrorCode, MastheadLink } from "./types.js";

const BASE = "https://masthead.invalid/a/b/"; // fixed and synthetic; never emitted

function parses(href: string, base?: string): URL | null {
  try {
    return base === undefined ? new URL(href) : new URL(href, base);
  } catch {
    return null;
  }
}

/** M3: the one rule that admits a typed href. Both renderers reach it only through `validateMasthead`. */
function hrefAdmitted(href: unknown): boolean {
  if (typeof href !== "string" || href === "") return false;
  if (/^\s|\s$/.test(href)) return false;
  if (/[\u0000-\u001f\u007f\\]/.test(href)) return false;

  if (/^https?:\/\//i.test(href)) return parses(href) !== null;
  if (/^mailto:/i.test(href)) return parses(href)?.protocol === "mailto:";

  const relative =
    href === "/" ||
    href === "." ||
    href === ".." ||
    (href.startsWith("/") && !href.startsWith("//")) ||
    href.startsWith("./") ||
    href.startsWith("../") ||
    href.startsWith("?") ||
    href.startsWith("#");
  if (!relative) return false;
  return parses(href, BASE)?.origin === new URL(BASE).origin;
}

const isBlank = (text: unknown): boolean => typeof text !== "string" || text.trim() === "";

const messages: Record<MastheadErrorCode, string> = {
  "token-invalid": "Theme token is not a valid value.",
  "href-scheme": "href is not an admitted form: https, http, mailto, or a path, query or fragment.",
  "current-not-unique": "More than one link in this row is marked current.",
  "nav-conflict": "Both localNav and a nav slot were supplied.",
  "text-empty": "Text is empty or whitespace-only.",
};

const error = (code: MastheadErrorCode, path: string): MastheadError => ({ code, path, message: messages[code] });

function checkLinks(row: "localNav" | "ecosystem", links: readonly MastheadLink[] | undefined, out: MastheadError[]): void {
  if (!Array.isArray(links)) return;
  let current = 0;
  links.forEach((link, i) => {
    if (isBlank(link?.label)) out.push(error("text-empty", `${row}[${i}].label`));
    if (!hrefAdmitted(link?.href)) out.push(error("href-scheme", `${row}[${i}].href`));
    if (link?.current === true) current++;
  });
  if (current > 1) out.push(error("current-not-unique", row));
}

/**
 * The one content check both renderers run: M3, M4, `nav-conflict` and P2 over the typed fields.
 * Errors are collected in input order: brand, meta, slogan, localNav, ecosystem, labels.
 * `navSlotPresent` is whether the caller's renderer has a non-empty nav slot.
 */
export function validateMasthead(content: MastheadContent, navSlotPresent: boolean): readonly MastheadError[] {
  const out: MastheadError[] = [];
  if (isBlank(content.brand?.text)) out.push(error("text-empty", "brand.text"));
  if (!hrefAdmitted(content.brand?.href)) out.push(error("href-scheme", "brand.href"));

  checkLinks("localNav", content.localNav, out);
  if (navSlotPresent && Array.isArray(content.localNav) && content.localNav.length > 0) {
    out.push(error("nav-conflict", "localNav"));
  }
  checkLinks("ecosystem", content.ecosystem, out);

  if (content.labels?.localNav !== undefined && isBlank(content.labels.localNav)) {
    out.push(error("text-empty", "labels.localNav"));
  }
  if (content.labels?.ecosystem !== undefined && isBlank(content.labels.ecosystem)) {
    out.push(error("text-empty", "labels.ecosystem"));
  }
  return out;
}
