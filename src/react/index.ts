// The React wrapper. The only entry point allowed to import React (M11).
import { createElement } from "react";
import type { FunctionComponent, ReactNode } from "react";
import { validateMasthead } from "../validate.js";
import type { MastheadContent, MastheadError, MastheadLink } from "../types.js";

export type { MastheadContent, MastheadError, MastheadLink } from "../types.js";

export type LinkComponent = (props: {
  readonly className: string;
  readonly href: string;
  readonly "aria-current"?: "page";
  readonly children: ReactNode;
}) => ReactNode;

export type MastheadProps = MastheadContent & {
  readonly aside?: ReactNode;
  readonly nav?: ReactNode;
  readonly linkAs?: LinkComponent;
};

/** Thrown by `Masthead` for invalid content, because a component cannot return a result. */
export class MastheadInputError extends Error {
  readonly errors: readonly MastheadError[];
  constructor(errors: readonly MastheadError[]) {
    super(`Invalid masthead: ${errors.map((e) => `${e.path}: ${e.message}`).join("; ")}`);
    this.name = "MastheadInputError";
    this.errors = errors;
  }
}

/** A slot is empty when it is undefined, null, false, true or "". */
const isEmptySlot = (n: ReactNode): boolean => n === undefined || n === null || typeof n === "boolean" || n === "";

export function Masthead(props: MastheadProps): ReactNode {
  const { brand, meta, slogan, labels, aside, nav, linkAs } = props;
  const localNav = props.localNav ?? [];
  const ecosystem = props.ecosystem ?? [];

  const errors = validateMasthead(props, !isEmptySlot(nav));
  if (errors.length > 0) throw new MastheadInputError(errors);

  const anchor = (className: string, href: string, children: ReactNode, current: boolean, key?: string) => {
    const linkProps = { className, href, ...(current ? { "aria-current": "page" as const } : {}), children };
    return linkAs !== undefined
      ? createElement(linkAs as FunctionComponent<typeof linkProps>, key === undefined ? linkProps : { ...linkProps, key })
      : createElement("a", key === undefined ? linkProps : { ...linkProps, key });
  };
  const links = (list: readonly MastheadLink[]) =>
    list.map((l, i) => anchor("mh-link", l.href, l.label, l.current === true, String(i)));

  const identity: ReactNode[] = [anchor("mh-brand", brand.href, brand.text, false, "brand")];
  if (meta !== undefined && meta !== "") identity.push(createElement("p", { key: "meta", className: "mh-meta" }, meta));
  if (slogan !== undefined && slogan !== "") identity.push(createElement("p", { key: "slogan", className: "mh-slogan" }, slogan));

  const row: ReactNode[] = [createElement("div", { key: "identity", className: "mh-identity" }, identity)];
  const hasAside = !isEmptySlot(aside);
  if (ecosystem.length > 0 || hasAside) {
    const parts: ReactNode[] = [];
    if (ecosystem.length > 0) {
      parts.push(
        createElement("nav", { key: "ecosystem", className: "mh-ecosystem", "aria-label": labels?.ecosystem ?? "Related sites" }, links(ecosystem)),
      );
    }
    if (hasAside) parts.push(createElement("div", { key: "aside-slot", className: "mh-aside-slot" }, aside));
    row.push(createElement("div", { key: "aside", className: "mh-aside" }, parts));
  }

  const header: ReactNode[] = [createElement("div", { key: "row", className: "mh-identity-row" }, row)];
  if (localNav.length > 0) {
    header.push(createElement("nav", { key: "local", className: "mh-local", "aria-label": labels?.localNav ?? "Site navigation" }, links(localNav)));
  }
  if (!isEmptySlot(nav)) header.push(createElement("div", { key: "nav-slot", className: "mh-nav-slot" }, nav));
  header.push(createElement("hr", { key: "rule", className: "mh-rule" }));
  return createElement("header", { className: "mh-masthead" }, header);
}
