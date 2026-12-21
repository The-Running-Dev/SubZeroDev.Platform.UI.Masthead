import { structuralCss, themeBlock } from "./css.js";
import { defaultTheme, tokenErrors } from "./theme.js";
import type { MastheadError, MastheadInput, MastheadLink, RenderedMasthead, Result } from "./types.js";
import { validateMasthead } from "./validate.js";

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => ESCAPES[c]!);

const nonEmpty = (s: string | undefined): s is string => typeof s === "string" && s !== "";

/**
 * Renders the masthead. Validates content (`validateMasthead`) and re-validates the theme's tokens,
 * since a `Theme` can be forged with a cast. Never throws for an input its types admit.
 */
export function renderMasthead(input: MastheadInput): Result<RenderedMasthead> {
  const theme = input.theme ?? defaultTheme;
  const navHtml = input.slots?.navHtml;
  const asideHtml = input.slots?.asideHtml;

  const errors: MastheadError[] = [
    ...validateMasthead(input, nonEmpty(navHtml)),
    ...tokenErrors((theme as { tokens?: unknown }).tokens, false),
  ];
  if (errors.length > 0) return { ok: false, errors };

  const used = new Set<string>();
  const cls = (name: string): string => {
    used.add(name);
    return name;
  };
  const link = (l: MastheadLink): string =>
    `<a class="${cls("mh-link")}" href="${esc(l.href)}"${l.current === true ? ' aria-current="page"' : ""}>${esc(l.label)}</a>`;
  const text = (tag: string, name: string, value: string | undefined): string =>
    nonEmpty(value) ? `<${tag} class="${cls(name)}">${esc(value)}</${tag}>` : "";

  const ecosystem = Array.isArray(input.ecosystem) ? input.ecosystem : [];
  const localNav = Array.isArray(input.localNav) ? input.localNav : [];

  const identity =
    `<div class="${cls("mh-identity")}">` +
    `<a class="${cls("mh-brand")}" href="${esc(input.brand.href)}">${esc(input.brand.text)}</a>` +
    text("p", "mh-meta", input.meta) +
    text("p", "mh-slogan", input.slogan) +
    `</div>`;

  const ecosystemRow =
    ecosystem.length > 0
      ? `<nav class="${cls("mh-ecosystem")}" aria-label="${esc(input.labels?.ecosystem ?? "Related sites")}">${ecosystem.map(link).join("")}</nav>`
      : "";
  const asideSlot = nonEmpty(asideHtml) ? `<div class="${cls("mh-aside-slot")}">${asideHtml}</div>` : "";
  const aside = ecosystemRow + asideSlot === "" ? "" : `<div class="${cls("mh-aside")}">${ecosystemRow}${asideSlot}</div>`;

  const nav =
    localNav.length > 0
      ? `<nav class="${cls("mh-local")}" aria-label="${esc(input.labels?.localNav ?? "Site navigation")}">${localNav.map(link).join("")}</nav>`
      : nonEmpty(navHtml)
        ? `<div class="${cls("mh-nav-slot")}">${navHtml}</div>`
        : "";

  const html =
    `<header class="${cls("mh-masthead")}">` +
    `<div class="${cls("mh-identity-row")}">${identity}${aside}</div>` +
    nav +
    `<hr class="${cls("mh-rule")}">` +
    `</header>`;

  // Theme block, structural rules, page-heading rule, then extraCss (S4.11).
  const css = [themeBlock(theme), structuralCss(used), ...(nonEmpty(input.extraCss) ? [input.extraCss] : [])].join("\n");
  return { ok: true, value: { html, css } };
}
