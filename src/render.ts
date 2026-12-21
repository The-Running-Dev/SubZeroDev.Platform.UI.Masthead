import { kebab, tokenNames, validateTokens } from "./theme.js";
import { defaultTheme } from "./theme.js";
import type { MastheadError, MastheadInput, MastheadLink, RenderedMasthead, Result, Theme } from "./types.js";
import { validateMasthead } from "./validate.js";

export const pageHeadingClass = "mh-page-heading" as const;

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => ESCAPES[c]!);

const nonEmpty = (s: string | undefined): s is string => typeof s === "string" && s !== "";

function link(l: MastheadLink): string {
  const current = l.current === true ? ' aria-current="page"' : "";
  return `<a class="mh-link" href="${esc(l.href)}"${current}>${esc(l.label)}</a>`;
}

/** Structural rules in output order, each keyed by the class whose presence in `html` admits it. */
const rules: readonly (readonly [cls: string, css: string])[] = [
  ["mh-masthead", ".mh-masthead{background:var(--mh-color-background);color:var(--mh-color-text);font-family:var(--mh-font-body);padding:var(--mh-space-gutter)}"],
  ["mh-identity-row", ".mh-identity-row{display:flex;flex-wrap:wrap;align-items:flex-start;justify-content:space-between;gap:var(--mh-space-gap)}"],
  ["mh-identity", ".mh-identity{display:flex;flex-direction:column}"],
  ["mh-brand", ".mh-brand{color:var(--mh-color-text);font-size:var(--mh-size-brand);font-weight:700;text-decoration:none}"],
  ["mh-meta", ".mh-meta{margin:0;color:var(--mh-color-text-muted);font-family:var(--mh-font-mono);font-size:var(--mh-size-small)}"],
  ["mh-slogan", ".mh-slogan{margin:0;color:var(--mh-color-text-muted);font-size:var(--mh-size-slogan)}"],
  ["mh-aside", ".mh-aside{display:flex;flex-direction:column;align-items:flex-end;gap:var(--mh-space-gap)}"],
  ["mh-ecosystem", ".mh-ecosystem{display:flex;flex-wrap:wrap;gap:var(--mh-space-gap);font-size:var(--mh-size-small)}"],
  ["mh-aside-slot", ".mh-aside-slot{display:flex;align-items:center;gap:var(--mh-space-gap)}"],
  ["mh-local", ".mh-local{display:flex;flex-wrap:wrap;gap:var(--mh-space-gap);margin-top:var(--mh-space-gap)}"],
  ["mh-nav-slot", ".mh-nav-slot{margin-top:var(--mh-space-gap)}"],
  ["mh-link", ".mh-link{color:var(--mh-color-link);text-decoration:underline}"],
  ["mh-link", ".mh-link:focus-visible{outline:2px solid var(--mh-color-focus);outline-offset:2px}"],
  ["mh-link", ".mh-link[aria-current='page']{font-weight:700;text-decoration:none}"],
  ["mh-link", "@media (prefers-reduced-motion: no-preference){.mh-link{transition:color .15s ease}}"],
  ["mh-rule", ".mh-rule{margin:var(--mh-space-gap) 0 0;border:0;border-top:1px solid var(--mh-color-rule)}"],
];
const pageHeadingRule = `.${pageHeadingClass}{color:var(--mh-color-text);font-size:var(--mh-size-page-heading)}`;

function themeBlock(theme: Theme): string {
  const t = theme.tokens as Record<string, string>;
  return `:where(:root){${tokenNames.map((n) => `--mh-${kebab(n)}: ${t[n]};`).join("")}}`;
}

function stylesheet(theme: Theme, present: ReadonlySet<string> | "all", extraCss: string): string {
  const parts = [themeBlock(theme)];
  for (const [cls, css] of rules) if (present === "all" || present.has(cls)) parts.push(css);
  parts.push(pageHeadingRule);
  if (extraCss !== "") parts.push(extraCss);
  return parts.join("\n");
}

/** The theme's declarations and the rules for every class the package defines. */
export function mastheadCss(theme: Theme = defaultTheme): string {
  // A theme forged by a cast must not reach the stylesheet; fall back to the default (M6a, M1).
  const safe = validateTokens(theme?.tokens).length === 0 ? theme : defaultTheme;
  return stylesheet(safe, "all", "");
}

export function renderMasthead(input: MastheadInput): Result<RenderedMasthead> {
  const asideHtml = input.slots?.asideHtml;
  const navHtml = input.slots?.navHtml;
  const theme = input.theme ?? defaultTheme;

  const errors: MastheadError[] = [
    ...validateMasthead(input, nonEmpty(navHtml)),
    ...validateTokens(theme?.tokens),
  ];
  if (errors.length > 0) return { ok: false, errors };

  const present = new Set<string>(["mh-masthead", "mh-identity-row", "mh-identity", "mh-brand", "mh-rule"]);
  const labels = input.labels;
  const localNav = input.localNav ?? [];
  const ecosystem = input.ecosystem ?? [];

  let html = `<header class="mh-masthead"><div class="mh-identity-row"><div class="mh-identity">`;
  html += `<a class="mh-brand" href="${esc(input.brand.href)}">${esc(input.brand.text)}</a>`;
  if (nonEmpty(input.meta)) {
    present.add("mh-meta");
    html += `<p class="mh-meta">${esc(input.meta)}</p>`;
  }
  if (nonEmpty(input.slogan)) {
    present.add("mh-slogan");
    html += `<p class="mh-slogan">${esc(input.slogan)}</p>`;
  }
  html += `</div>`;
  if (ecosystem.length > 0 || nonEmpty(asideHtml)) {
    present.add("mh-aside");
    html += `<div class="mh-aside">`;
    if (ecosystem.length > 0) {
      present.add("mh-ecosystem").add("mh-link");
      html += `<nav class="mh-ecosystem" aria-label="${esc(labels?.ecosystem ?? "Related sites")}">${ecosystem.map(link).join("")}</nav>`;
    }
    if (nonEmpty(asideHtml)) {
      present.add("mh-aside-slot");
      html += `<div class="mh-aside-slot">${asideHtml}</div>`;
    }
    html += `</div>`;
  }
  html += `</div>`;
  if (localNav.length > 0) {
    present.add("mh-local").add("mh-link");
    html += `<nav class="mh-local" aria-label="${esc(labels?.localNav ?? "Site navigation")}">${localNav.map(link).join("")}</nav>`;
  }
  if (nonEmpty(navHtml)) {
    present.add("mh-nav-slot");
    html += `<div class="mh-nav-slot">${navHtml}</div>`;
  }
  html += `<hr class="mh-rule"></header>`;

  const extra = typeof input.extraCss === "string" ? input.extraCss : "";
  return { ok: true, value: { html, css: stylesheet(theme, present, extra) } };
}
