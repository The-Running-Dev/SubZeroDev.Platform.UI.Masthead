# Contract — SubZeroDev.Platform.UI.Masthead

Derived from [`00-brief.md`](00-brief.md) and the approved plan (`plans/masthead-package-plan.md`,
D1–D4). There is no `10-design.md` yet; where this document needed an architectural choice the plan did
not make, the choice is stated here with its rejected alternatives, and moves to the design document
when one is written. Where this document and the brief disagree, one of them is a defect; say which
rather than reconciling.

> **Location.** The repository does not exist yet. This file lives in the project's shared files
> until it does, then moves to `design/20-contract.md`.

Language: TypeScript, published as ES modules with `.d.ts` declarations.

**Every declaration below is a scaffold**, because there is no tree. The rule SubZeroDev.com's
contract states applies here from the first commit: a scaffold that becomes code becomes a pointer to
the file that declares it, in the same commit, and a pointer never returns to being a scaffold. What
stays here after that is what the types cannot carry.

---

## Package surface

Three export paths and one static asset. Nothing else in the package is importable; `exports` in
`package.json` is the canonical copy of this list once it exists.

| Export path | Holds | React |
|---|---|---|
| `subzerodev-platform-ui-masthead` | The core: types, `defineTheme`, `renderMasthead`, `mastheadCss`, `pageHeadingClass`, `classPrefix`, `defaultTheme` | No |
| `subzerodev-platform-ui-masthead/react` | `Masthead`, the React wrapper | Yes |
| `subzerodev-platform-ui-masthead/presets/subzerodev` | The SubZeroDev preset: ecosystem links, labels, two themes | No |
| `subzerodev-platform-ui-masthead/masthead.css` | The full stylesheet with the default theme, as a file | — |
| `subzerodev-platform-ui-masthead/presets/subzerodev.css` | The preset's themes as custom-property declarations, as a file | — |

**Packaging facts the surface depends on:**

- **No runtime dependencies.** `dependencies` is empty.
- **React is an optional peer dependency** (`peerDependencies` plus `peerDependenciesMeta.react.optional:
  true`). Without the optional flag, npm 7 and later install a peer automatically, and SubZeroDev.com
  would get React in its tree for importing a function that never touches it. The core and the preset
  never import React, directly or transitively; an import-graph test asserts it.
- **ES modules only**, `"type": "module"`. Node 22 or later for the build and tests. Both consumers
  already run ES modules and Node 22.
- **`sideEffects: false`** apart from the two `.css` files.

---

## Types

```ts
// ── Content ──────────────────────────────────────────────────────────────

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
    readonly localNav?: string;   // default "Site navigation"
    readonly ecosystem?: string;  // default "Related sites"
  };
};

// ── Style ────────────────────────────────────────────────────────────────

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
/** A complete, validated token set. Only `defineTheme` and the package's own constants produce one. */
export type Theme = { readonly [validated]: true; readonly tokens: Required<ThemeTokens> };

// ── HTML renderer ────────────────────────────────────────────────────────

export type MastheadInput = MastheadContent & {
  readonly theme?: Theme;          // default: defaultTheme
  readonly extraCss?: string;      // appended verbatim, never inspected
  readonly slots?: {
    readonly asideHtml?: string;   // inserted verbatim after the ecosystem row
    readonly navHtml?: string;     // inserted verbatim in place of the local nav row
  };
};

export type RenderedMasthead = { readonly html: string; readonly css: string };

// ── Errors ───────────────────────────────────────────────────────────────

export type MastheadErrorCode =
  | "token-invalid"        // a token value containing a blocked sequence
  | "href-scheme"          // an href whose scheme is not admitted
  | "current-not-unique"   // more than one link in one row marked current
  | "nav-conflict";        // both localNav and a nav slot supplied

export type MastheadError = {
  readonly code: MastheadErrorCode;
  readonly path: string;   // e.g. "theme.colorLink", "ecosystem[2].href"
  readonly message: string;
};

export type Result<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly errors: readonly MastheadError[] };
```

```ts
// ── React wrapper (…/react) ──────────────────────────────────────────────

export type LinkComponent = (props: {
  readonly className: string;
  readonly href: string;
  readonly "aria-current"?: "page";
  readonly children: React.ReactNode;
}) => React.ReactNode;

export type MastheadProps = MastheadContent & {
  readonly aside?: React.ReactNode;
  readonly nav?: React.ReactNode;
  readonly linkAs?: LinkComponent;   // default: a plain <a>
};
```

```ts
// ── SubZeroDev preset (…/presets/subzerodev) ─────────────────────────────

export declare const ecosystem: readonly MastheadLink[];   // no entry carries `current`
export declare const ecosystemLabel: string;
export declare const darkTheme: Theme;
export declare const lightTheme: Theme;
```

## Public signatures

```ts
export declare const classPrefix: "mh-";
export declare const pageHeadingClass: "mh-page-heading";
export declare const defaultTheme: Theme;

export function defineTheme(tokens: ThemeTokens): Result<Theme>;
export function renderMasthead(input: MastheadInput): Result<RenderedMasthead>;
export function mastheadCss(theme?: Theme): string;

// …/react
export function Masthead(props: MastheadProps): React.ReactNode;
```

**`defineTheme`** merges `tokens` over the default theme's values and validates every supplied value
against the blocklist (*Token validation*, below). It never throws.

**`renderMasthead`** validates, then renders. It never throws: every input its type admits yields
either both strings or every error found, not only the first. Its `css` holds the theme declarations,
then the rules for the classes present in its own `html`, then the page-heading rule, then `extraCss`.
A part not rendered contributes no rule, so every class selector in `css` has a user in `html` or is
`pageHeadingClass`.

**`mastheadCss`** returns the theme declarations and the rules for every class the package defines,
whether or not a given render uses it. It is for consumers that render through the React wrapper and
cannot know in advance which parts a page will render. `masthead.css` is
`mastheadCss(defaultTheme)`, written at package build time and asserted byte-identical to it.

**`Masthead`** renders the same markup as `renderMasthead` for the same content. With no slots and no
`linkAs`, `renderToStaticMarkup(<Masthead {...c} />)` equals `renderMasthead(c).value.html` byte for
byte, asserted by test. It renders no stylesheet: a React consumer loads `masthead.css` (or
`mastheadCss(theme)`) itself. On invalid content it throws `MastheadInputError`, whose `errors` holds
the same `MastheadError[]` `renderMasthead` would return, because a component cannot return a result.

**`aside`, `nav`, `asideHtml` and `navHtml` are slots**: inserted where the markup below says, and
nothing about them is inspected, escaped or validated.

## Markup

The class names and structure below are public. A consumer's `extraCss` and its own stylesheet target
them, so renaming a class, moving an element or changing what an element is counts as a change to the
contract (`M10`).

```html
<header class="mh-masthead">
  <div class="mh-identity-row">
    <div class="mh-identity">
      <a class="mh-brand" href="{brand.href}">{brand.text}</a>
      <p class="mh-meta">{meta}</p>                         <!-- only when meta is non-empty -->
      <p class="mh-slogan">{slogan}</p>                     <!-- only when slogan is non-empty -->
    </div>
    <div class="mh-aside">                                  <!-- only when either child is present -->
      <nav class="mh-ecosystem" aria-label="{labels.ecosystem}">   <!-- only when ecosystem is non-empty -->
        <a class="mh-link" href="…" aria-current="page">…</a>…
      </nav>
      <div class="mh-aside-slot">{aside}</div>              <!-- only when the aside slot is non-empty -->
    </div>
  </div>
  <nav class="mh-local" aria-label="{labels.localNav}">     <!-- when localNav is non-empty, or -->
    <a class="mh-link" href="…">…</a>…
  </nav>
  <div class="mh-nav-slot">{nav}</div>                      <!-- when the nav slot is non-empty -->
  <hr class="mh-rule">
</header>
```

- **The brand is a link, not a heading.** A page's own heading carries `pageHeadingClass` and owns its
  heading level. Rejected: the brand as `<h1>`, which is what SubZeroDev.com writes today, because on
  every other page of every other site the page's own title is the `<h1>`, and a general masthead that
  claims the level would leave each consumer two `<h1>`s or none. Rejected: a prop choosing the
  element, because it doubles the markup the contract must describe for a choice no consumer has asked
  for.
- **Whitespace.** The renderer emits no whitespace between tags. The block above is indented for
  reading only.

## Token validation

**A blocklist, as the plan has it** (owner's decision 2026-12-20, over the recommendation of an
allowlist per token kind). `defineTheme` rejects a supplied value that contains, in any case, any of
`url(`, `@import`, `;`, `{`, `}` or `</style`. Nothing else about a value is checked, and a rejected
value is rejected whole, never repaired.

**Known and retained:** the blocklist stops a token from breaking out of its declaration, and from
the two most common ways of loading a file. It does not stop every way. `image-set("x.png" 1x)` loads
an image and contains none of the six sequences, and a CSS escape can spell `url(` without the
characters (`\75rl(`). So a token value the package accepts can still load something, and gating
supplied token values is the consumer's job in the same way gating `extraCss` is (`M14`). A consumer
that passes only the default theme or a preset theme is not exposed, because those values are the
package's and `M6` covers them. Rejected: an allowlist per token kind (colour, font, length), which
closes both gaps by construction at the cost of refusing some valid but unusual CSS values.

## Invariants

- **M1 — Pure, total, deterministic.** No I/O, clock, randomness, environment or global state in any
  export. The same input yields the same bytes. `renderMasthead`, `defineTheme` and `mastheadCss`
  return for every input their types admit.
- **M2 — Typed text is escaped.** Every typed string (`brand`, `meta`, `slogan`, labels, every link's
  `label` and `href`) is HTML-escaped in text and attribute position: `&`, `<`, `>`, `"` and `'`.
- **M3 — Hrefs are admitted by scheme.** A typed `href` is absolute `https:` or `http:`, `mailto:`, or
  relative (beginning `/`, `#`, `?` or `.`). Anything else, including `javascript:` and `data:`, is
  `href-scheme`. Protocol-relative `//` is rejected too.
- **M4 — At most one current link per row.** In each of `localNav` and `ecosystem`, at most one entry
  carries `current: true`, and that entry alone gets `aria-current="page"`. More than one is
  `current-not-unique`. The package never decides which entry is current.
- **M5 — The package's own markup fetches and executes nothing.** With slots empty, `html` holds no
  `script`, `style`, `link`, `img`, `iframe`, `object`, `embed`, `svg`, `video`, `audio` or `source`
  element, no `src`, `srcset`, `style` or `on*` attribute.
- **M6 — The package's own stylesheet loads nothing.** With `extraCss` empty and the theme either
  `defaultTheme` or a preset theme, `css` holds no `@import`, `@font-face`, `url(`, `image-set(`,
  `src(` or `</style` sequence, in any case. With a theme from `defineTheme`, only the six sequences in
  *Token validation* are excluded from the token values.
- **M7 — One class prefix.** Every class in `html`, every class selector in `css` and
  `pageHeadingClass` begin with `classPrefix`. Every custom property the package declares or reads
  begins `--mh-`. Every class selector in `renderMasthead`'s `css` has a user in its `html` or is
  `pageHeadingClass`.
- **M8 — Motion only under `prefers-reduced-motion: no-preference`.** No transform, translation, scale,
  rotation, position change, scroll behaviour, animation or transition of a positional property outside
  that query. A transition of colour is not motion.
- **M9 — Theme declarations yield to the consumer.** The package declares its custom properties in a
  selector of zero specificity (`:where(:root)`), so any consumer rule that sets the same property
  wins. This is how a site maps light and dark modes without the package knowing they exist.
- **M10 — Guarantees are versioned.** Any change to an invariant, the markup, a class name, a token
  name, the blocked sequences, the error codes or an export path is a major version. The first release is
  `1.0.0`, so that "major" means the first number from the start.
- **M11 — No React outside `…/react`.** The core and the preset import nothing from React.
- **M12 — No SubZeroDev in the core.** No string containing `subzerodev` (any case) and no preset value
  appears in the core's source or output. Asserted over the built core, not the source alone.
- **M13 — Accessible defaults.** The default theme's text and link colours each reach a contrast ratio
  of at least 4.5:1 against its background; focus is visible on every link by an outline in
  `colorFocus`; source order is visual order at every width.
- **M14 — Slots, `extraCss` and consumer-supplied token values are outside every guarantee above.**
  `M2`, `M5`, `M6` and `M7` are stated for output with slots and `extraCss` empty, and `M6` for the
  package's own themes. A consumer that fills them owns what they contain.

## Error semantics

| Code | Raised when | Not raised when |
|---|---|---|
| `token-invalid` | A supplied token value contains a blocked sequence | A token is omitted (the default applies) |
| `href-scheme` | A typed `href` is not admitted by `M3` | The href is in a slot (slots are not inspected) |
| `current-not-unique` | Two or more entries in one row carry `current: true` | Each row has one, even if both rows do |
| `nav-conflict` | `localNav` is non-empty and a nav slot is non-empty | Either is empty |

Errors are collected, not short-circuited, in input order, with a `path` naming the field. An empty
string is not an error anywhere: an empty optional field omits its element, an empty brand text
renders an empty link, and an empty label renders an empty link. Content is the consumer's.

## The SubZeroDev preset

**Ecosystem.** The three sites and nothing else, decided by the owner 2026-12-20: `SubZeroDev.com`
(`https://subzerodev.com/`), `Journal` (`https://blog.subzerodev.com/`) and `Portfolio`
(`https://portfolio.subzerodev.com/`), in that order, none marked current. Each site marks its own entry
current by mapping the list. GitHub is not in the row: the Journal's current row drops it, and
SubZeroDev.com's *Projects* link to its GitHub account is not carried by the package. Whether .com
keeps that link elsewhere is .com's amendment to decide, not this package's.

**`ecosystemLabel`** is `SubZeroDev sites`, the Journal's existing label.

**Themes.** `darkTheme` takes its colours from SubZeroDev.com's `src/presentation/palette.ts` at
`489e9a6`, which the Journal's dark palette already equals; `lightTheme` takes the Journal's
`html[data-theme='light']` values from `docs/src/css/custom.css`. Fonts, sizes and spacing come from
the Journal's masthead rules in the same file. The values are transcribed into the preset's source at
slice time, not here, so they have one home.

**`presets/subzerodev.css`** declares `darkTheme`'s properties under `:where(:root)` and
`lightTheme`'s under `:where(html[data-theme='light'])`, generated from the two constants at build
time. The Docusaurus selector is in the preset, not the core, because the preset is SubZeroDev's and
two of its three sites are Docusaurus sites. It exists so the Journal and the Portfolio take the light
values from the package rather than restating them.

## How each known consumer uses it

Not part of the contract; the fixtures the package's tests render, so a change that breaks one of
them is seen here first.

- **SubZeroDev.com:** `renderMasthead` with brand, its derived meta line, slogan, its section tabs as
  `localNav`, the preset's `ecosystem` with its own entry marked current, `darkTheme`, no slots, no
  `extraCss`. Inlines `html` and `css`. What it must amend on its side is in the plan's *Conflicts*
  list.
- **The Journal:** `<Masthead>` with brand, meta, slogan, the preset's `ecosystem`, its reading
  controls in `aside`, Docusaurus's `NavbarLayout` in `nav`, Docusaurus `Link` as `linkAs`; loads
  `masthead.css` and `presets/subzerodev.css`, and keeps its Docusaurus-specific rules in its own
  stylesheet.
- **The Portfolio:** as the Journal, unread (see `R1`).

## Unresolved

- **R1 — The Portfolio's masthead was not read.** Its repository was not reachable from the session
  that wrote this. Its fixture copies the Journal's shape until someone reads it. **Settled when** the
  slice that writes the fixtures has read it.
- **R2 — React peer range.** The Journal resolves React through its Docusaurus platform dependency, and
  the version was not found in its repository; tools inside it use React 19. Recommended range
  `^18.2.0 || ^19.0.0`. **Settled when** the React-wrapper slice reads the Journal's and the
  Portfolio's resolved React versions from their lockfiles.
- **R3 — Ecosystem entries.** Closed 2026-12-20: the three sites only. Retained so citations resolve.
- **R4 — Token validation.** Closed 2026-12-20: the plan's blocklist, with its gap recorded under
  *Token validation*. Retained so citations resolve.
