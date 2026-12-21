// Public types of the core. The contract (design/20-contract.md, "Types") explains what the
// types cannot carry.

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
    readonly localNav?: string;
    readonly ecosystem?: string;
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
  readonly spaceGap?: string;
};

declare const validated: unique symbol;

/** A complete token set. Frozen at runtime (M15). */
export type Theme = {
  readonly [validated]: true;
  readonly tokens: Readonly<Required<ThemeTokens>>;
};

export type MastheadInput = MastheadContent & {
  readonly theme?: Theme;
  readonly extraCss?: string;
  readonly slots?: {
    readonly asideHtml?: string;
    readonly navHtml?: string;
  };
};

export type RenderedMasthead = { readonly html: string; readonly css: string };

export type MastheadErrorCode =
  | "token-invalid"
  | "href-scheme"
  | "current-not-unique"
  | "nav-conflict"
  | "text-empty";

export type MastheadError = {
  readonly code: MastheadErrorCode;
  readonly path: string;
  readonly message: string;
};

export type Result<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly errors: readonly MastheadError[] };
