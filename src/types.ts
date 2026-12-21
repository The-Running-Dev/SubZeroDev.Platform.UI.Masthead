/** A link in either row. `current` marks the page being rendered. */
export type MastheadLink = {
  readonly href: string;
  readonly label: string;
  readonly current?: boolean;
};

export type MastheadContent = {
  readonly brand: { readonly text: string; readonly href: string };
  readonly meta?: string;
  readonly slogan?: string;
  readonly localNav?: readonly MastheadLink[];
  readonly ecosystem?: readonly MastheadLink[];
  readonly labels?: {
    readonly localNav?: string; // default "Site navigation"
    readonly ecosystem?: string; // default "Related sites"
  };
};

/** Every token is optional; an omitted token takes the default theme's value. */
export type ThemeTokens = {
  readonly colorBackground?: string;
  readonly colorText?: string;
  readonly colorTextMuted?: string;
  readonly colorRule?: string;
  readonly colorLink?: string;
  readonly colorFocus?: string;
  readonly fontBody?: string;
  readonly fontMono?: string;
  readonly sizeBrand?: string;
  readonly sizeSlogan?: string;
  readonly sizeSmall?: string;
  readonly sizePageHeading?: string;
  readonly spaceGutter?: string;
  readonly spaceInlineInset?: string;
  readonly spaceGap?: string;
};

declare const validated: unique symbol;
/** A complete token set. Frozen at runtime; see M15. */
export type Theme = {
  readonly [validated]: true;
  readonly tokens: Readonly<Required<ThemeTokens>>;
};

export type MastheadInput = MastheadContent & {
  readonly theme?: Theme; // default: defaultTheme
  readonly extraCss?: string; // appended verbatim, never inspected
  readonly slots?: {
    readonly asideHtml?: string; // inserted verbatim after the ecosystem row
    readonly navHtml?: string; // inserted verbatim in place of the local nav row
  };
};

export type RenderedMasthead = { readonly html: string; readonly css: string };

export type MastheadErrorCode =
  | "token-invalid" // a token value fails Token validation
  | "href-scheme" // an href outside M3's admitted forms
  | "current-not-unique" // more than one link in one row marked current
  | "nav-conflict" // both localNav and a nav slot supplied
  | "text-empty"; // blank brand text, link label or nav label (P2)

export type MastheadError = {
  readonly code: MastheadErrorCode;
  readonly path: string; // e.g. "theme.colorLink", "ecosystem[2].href", "brand.text"
  readonly message: string;
};

export type Result<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly errors: readonly MastheadError[] };
