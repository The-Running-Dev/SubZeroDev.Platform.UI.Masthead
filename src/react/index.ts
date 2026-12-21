import { createElement } from "react";
import type { ReactNode } from "react";
import { validateMasthead } from "../validate.js";
import type { MastheadContent, MastheadError, MastheadLink } from "../types.js";

export type LinkComponent = (props: {
  readonly className: string;
  readonly href: string;
  readonly "aria-current"?: "page";
  readonly children: ReactNode;
}) => ReactNode;

export type MastheadProps = MastheadContent & {
  readonly aside?: ReactNode;
  readonly nav?: ReactNode;
  readonly linkAs?: LinkComponent; // default: a plain <a>
};

/** Thrown by `Masthead` for invalid content; `errors` is `validateMasthead`'s list. */
export class MastheadInputError extends Error {
  readonly errors: readonly MastheadError[];
  constructor(errors: readonly MastheadError[]) {
    super(`Invalid masthead content: ${errors.map((e) => `${e.code} at ${e.path}`).join("; ")}`);
    this.name = "MastheadInputError";
    this.errors = errors;
  }
}

/** A slot is empty when it is `undefined`, `null`, `false`, `true` or `""`. */
const isEmpty = (slot: ReactNode): boolean =>
  slot === undefined || slot === null || slot === false || slot === true || slot === "";

const plainLink: LinkComponent = ({ className, href, "aria-current": current, children }) =>
  createElement("a", { className, href, ...(current === undefined ? {} : { "aria-current": current }) }, children);

/**
 * Renders the same element tree as `renderMasthead` (M16). It renders no stylesheet: load `masthead.css`
 * and, for SubZeroDev sites, `presets/subzerodev.css`. Throws `MastheadInputError` for invalid content.
 */
export function Masthead(props: MastheadProps): ReactNode {
  const { aside, nav, linkAs, brand, meta, slogan, labels } = props;
  const localNav = props.localNav ?? [];
  const ecosystem = props.ecosystem ?? [];

  const errors = validateMasthead(props, !isEmpty(nav));
  if (errors.length > 0) throw new MastheadInputError(errors);

  const Link = linkAs ?? plainLink;
  const link = (className: string, l: { href: string; label: string; current?: boolean }, key?: number) =>
    createElement(Link, {
      className,
      href: l.href,
      children: l.label,
      ...(l.current === true ? { "aria-current": "page" as const } : {}),
      ...(key === undefined ? {} : { key }),
    });
  const row = (cls: string, label: string, links: readonly MastheadLink[]) =>
    createElement("nav", { className: cls, "aria-label": label }, links.map((l, i) => link("mh-link", l, i)));
  const text = (tag: string, cls: string, value: string | undefined) =>
    value === undefined || value === "" ? null : createElement(tag, { className: cls }, value);

  const ecosystemRow = ecosystem.length > 0 ? row("mh-ecosystem", labels?.ecosystem ?? "Related sites", ecosystem) : null;
  const asideSlot = isEmpty(aside) ? null : createElement("div", { className: "mh-aside-slot" }, aside);

  return createElement(
    "header",
    { className: "mh-masthead" },
    createElement(
      "div",
      { className: "mh-identity-row" },
      createElement(
        "div",
        { className: "mh-identity" },
        link("mh-brand", { href: brand.href, label: brand.text }),
        text("p", "mh-meta", meta),
        text("p", "mh-slogan", slogan),
      ),
      ecosystemRow === null && asideSlot === null ? null : createElement("div", { className: "mh-aside" }, ecosystemRow, asideSlot),
    ),
    localNav.length > 0
      ? row("mh-local", labels?.localNav ?? "Site navigation", localNav)
      : isEmpty(nav)
        ? null
        : createElement("div", { className: "mh-nav-slot" }, nav),
    createElement("hr", { className: "mh-rule" }),
  );
}
