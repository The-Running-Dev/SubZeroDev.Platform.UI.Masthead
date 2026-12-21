# Contract — SubZeroDev.Platform.UI.Masthead

Derived from [`00-brief.md`](00-brief.md) and the approved plan
([`plans/masthead-package-plan.md`](../plans/masthead-package-plan.md), D1–D4). There is no
`10-design.md` yet; where this document needed an architectural choice the plan did not make, the
choice is stated here with its rejected alternatives, and moves to the design document when one is
written. Where this document and the brief disagree, one of them is a defect; say which rather than
reconciling.

Language: TypeScript, published as ES modules with `.d.ts` declarations.

**Every declaration below is a scaffold**, because there is no tree. A scaffold that becomes code
becomes a pointer to the file that declares it, in the same commit, and a pointer never returns to
being a scaffold. What stays here after that is what the types cannot carry.

> **Amended 2026-12-21** after the red-team review of head `1dffe38`: token validation gains a
> declaration-containment check (proposed, `P1`); `M3` follows WHATWG URL parsing through one shared
> rule; themes and published constants are frozen at runtime; theme precedence is by specificity, not
> stylesheet order (`M9`); blank brand text and link labels are rejected (proposed, `P2`); the React
> equivalence check compares parsed DOM rather than bytes; `R1` is closed from the Portfolio's source.
> Acceptance criteria for every guarantee are in [`30-slices.md`](30-slices.md). **Two items are
> proposals awaiting the owner's decision and are marked `Proposed` where they appear.**

---

## Package surface

Three export paths and two static assets. Nothing else in the package is importable; `exports` in
`package.json` is the canonical copy of this list once it exists.

| Export path | Holds | React |
|---|---|---|
| `subzerodev-platform-ui-masthead` | The core: types, `defineTheme`, `renderMasthead`, `validateMasthead`, `mastheadCss`, `pageHeadingClass`, `classPrefix`, `defaultTheme` | No |
| `subzerodev-platform-ui-masthead/react` | `Masthead`, `MastheadInputError`, the React wrapper | Yes |
| `subzerodev-platform-ui-masthead/presets/subzerodev` | The SubZeroDev preset: ecosystem links, label, two themes | No |
| `subzerodev-platform-ui-masthead/masthead.css` | `mastheadCss(defaultTheme)`, as a file | — |
| `subzerodev-platform-ui-masthead/presets/subzerodev.css` | The preset's themes as custom-property declarations, as a file | — |

**Packaging facts the surface depends on:**

- **No runtime dependencies.** `dependencies` is empty.
- **React and React DOM are optional peer dependencies** (`peerDependencies` plus
  `peerDependenciesMeta.<name>.optional: true`), range `^18.2.0 || ^19.0.0` (`R2`). Without the optional
  flag, npm 7 and later install a peer automatically, and SubZeroDev.com would get React in its tree for
  importing a function that never touches it. The core and the preset never import React, directly or
  transitively.
- **ES modules only**, `"type": "module"`. Node 22 or later for the build and tests.
- **`sideEffects`** lists only the two `.css` files.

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
/** A complete token set. Frozen at runtime; see M15. */
export type Theme = {
  readonly [validated]: true;
  readonly tokens: Readonly<Required<ThemeTokens>>;
};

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
  | "token-invalid"        // a token value fails Token validation
  | "href-scheme"          // an href outside M3's admitted forms (name kept from D2-era API)
  | "current-not-unique"   // more than one link in one row marked current
  | "nav-conflict"         // both localNav and a nav slot supplied
  | "text-empty";          // Proposed (P2): blank brand text, link label or nav label

export type MastheadError = {
  readonly code: MastheadErrorCode;
  readonly path: string;   // e.g. "theme.colorLink", "ecosystem[2].href", "brand.text"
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

export declare class MastheadInputError extends Error {
  readonly errors: readonly MastheadError[];
}
```

```ts
// ── SubZeroDev preset (…/presets/subzerodev) ─────────────────────────────

export declare const ecosystem: readonly MastheadLink[];   // frozen; no entry carries `current`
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
export function validateMasthead(content: MastheadContent, navSlotPresent: boolean): readonly MastheadError[];
export function renderMasthead(input: MastheadInput): Result<RenderedMasthead>;
export function mastheadCss(theme?: Theme): string;

// …/react
export function Masthead(props: MastheadProps): React.ReactNode;
```

**`defineTheme`** reads each supplied token once, validates it (*Token validation*), and on success
returns a new theme whose `tokens` object is a fresh copy of the default values merged with the
supplied ones. Both the theme and its `tokens` are frozen (`M15`). It never throws, and it keeps no
reference to the argument.

**`validateMasthead`** is the one content check both renderers run: `M3`, `M4`, `nav-conflict` and
`P2`, over the typed fields. `navSlotPresent` is whether the caller's renderer has a non-empty nav slot.
It is exported so that the React wrapper and the HTML renderer cannot drift: neither carries a second
copy of any rule.

**`renderMasthead`** runs `validateMasthead`, re-validates the tokens of whatever theme it is given
(a `Theme` can be forged with a cast, so the brand is not trusted at runtime), then renders. It never
throws: every input its type admits yields either both strings or every error found, not only the
first. Its `css` holds the theme declarations, then the rules for the classes present in its own
`html`, then the page-heading rule, then `extraCss`. A part not rendered contributes no rule, so every
class selector in `css` has a user in `html` or is `pageHeadingClass`.

**`mastheadCss`** returns the theme declarations and the rules for every class the package defines,
whether or not a given render uses it, for consumers that render through the React wrapper.
`masthead.css` is `mastheadCss(defaultTheme)`, written at package build time and asserted
byte-identical to it.

**`Masthead`** runs `validateMasthead` with `navSlotPresent` true when `nav` is non-empty, and throws
`MastheadInputError` carrying that list when it is non-empty, because a component cannot return a
result. It renders the same element tree as `renderMasthead` for the same content (`M16`). It renders
no stylesheet: a React consumer loads `masthead.css` and, for SubZeroDev sites,
`presets/subzerodev.css`.

**Slots.** `aside`, `nav`, `asideHtml` and `navHtml` are inserted where *Markup* says, and nothing
about them is inspected, escaped or validated. A slot is **empty** when it is `undefined`, `null`,
`false`, `true` or `""` (React), or `undefined` or `""` (HTML). An empty slot renders no wrapper.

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
  heading level. Rejected: the brand as `<h1>`, because on every other page of every other site the
  page's own title is the `<h1>`, and a general masthead that claims the level would leave each
  consumer two `<h1>`s or none. Rejected: a prop choosing the element, because it doubles the markup
  the contract must describe for a choice no consumer has asked for.
- **Whitespace.** The HTML renderer emits no whitespace between tags. The block above is indented for
  reading only.
- **Every `href` is emitted exactly as supplied**, HTML-escaped and otherwise unchanged. Validation
  resolves it; rendering never rewrites it.

## Token validation

Each token is emitted as one custom-property declaration, `--mh-<kebab-name>: <value>;`, inside one
rule. Validation has two parts with two different jobs, and they are kept apart on purpose.

**1. The blocklist (D2, decided 2026-12-20).** A value is `token-invalid` if it contains, in any case,
any of `url(`, `@import`, `;`, `{`, `}` or `</style`. Unchanged by this amendment.

**2. Declaration containment — `P1`, Proposed 2026-12-21, pending the owner's decision.** The
blocklist alone does not keep one value inside one declaration. Each of these passes it and, once
serialized, reaches past its own declaration into the rest of the stylesheet:

| Value | What it does once serialized |
|---|---|
| `rgb(1 2 3` | The open `(` swallows the `;` and every later declaration and rule until end of stylesheet |
| `"Inter` | An unclosed string runs to end of stylesheet |
| `red /*` | An unclosed comment comments out the rest of the stylesheet |
| `red\` | The trailing backslash escapes the serializer's own `;` |
| `red` + newline + `"x` | A newline ends a string early as a bad-string token and invalidates what follows |

The proposed check, applied after the blocklist, rejects a value as `token-invalid` when:

- it is empty or whitespace-only;
- it contains a C0 control character (U+0000–U+001F, which includes tab, newline, carriage return and
  form feed) or U+007F;
- it contains `/*` or `*/` anywhere, outside or inside a string;
- a string (`"` or `'`) opened in it is not closed within it, honouring backslash escapes;
- outside strings, `(` / `)` and `[` / `]` do not balance and nest correctly;
- it ends with an odd number of backslashes.

Nothing else about the value is checked. **The check is about syntax, not content.** It does not make a
value safe to load, and it is not an allowlist (the owner's decision of 2026-12-20 stands). A valid
value is serialized byte for byte as supplied, so the check changes no output for any value it admits.
Rejected: tokenizing with a full CSS parser, which is a dependency, and stricter than containment
needs. Rejected: escaping or repairing a value, because a repaired value is a different value from the
one the caller wrote.

**Two guarantees, kept separate:**

- **Containment (`M6a`)** holds for every theme `renderMasthead` accepts, consumer-supplied or not, once
  `P1` is adopted. Until it is, it holds for the package's own themes only.
- **No-fetch (`M6b`)** holds for `defaultTheme`, `darkTheme` and `lightTheme`, which are the package's
  values and are tested. It does **not** hold for consumer-supplied values: `image-set("x.png" 1x)` and a
  CSS escape spelling `url(` (`\75rl(`) pass both parts. Gating supplied values for fetches is the
  consumer's job, as gating `extraCss` is (`M14`). Known and retained, on the owner's decision of
  2026-12-20.

## Theme precedence

**The layers are ordered by specificity and inheritance, never by stylesheet order**, because
Docusaurus's final CSS order between a package import and `customCss` is the bundler's and not a
contract anyone can hold.

| Layer | Declared by | Selector | Specificity |
|---|---|---|---|
| 0. Core defaults, or the theme passed to `mastheadCss` / `renderMasthead` | the core | `:where(:root)` | 0,0,0 |
| 1. Preset dark | `presets/subzerodev.css` | `:root` | 0,1,0 |
| 2. Preset light | `presets/subzerodev.css` | `html[data-theme='light']` | 0,1,1 |
| 3. Consumer override | the consumer's stylesheet | `.mh-masthead`, or any selector matching the masthead or an ancestor below `html` | — |

Layer 3 wins over all of 0–2 whatever the order and whatever its own specificity, because a declaration
on the element, or on a nearer ancestor, beats a value inherited from the root. That is the supported
override. Overriding at `:root` instead is possible but is ordinary cascade, order-sensitive at equal
specificity, and not promised. A consumer that passes its own theme to `renderMasthead` and also loads
`presets/subzerodev.css` gets the preset's values, by layer 1 beating layer 0; doing both is a consumer
error the package does not detect.

Within one generated stylesheet the order is fixed: theme declarations, structural rules, the
page-heading rule, then `extraCss`, so `extraCss` wins ties against the package's own rules.

## Invariants

Each invariant is checked by the acceptance criteria named in [`30-slices.md`](30-slices.md) §
*Traceability*.

- **M1 — Pure, total, deterministic.** No I/O, clock, randomness, environment or global state in any
  export. The same input yields the same bytes from the HTML renderer. `renderMasthead`,
  `defineTheme`, `validateMasthead` and `mastheadCss` return for every input their types admit. URL
  parsing uses the platform's WHATWG `URL`, which is deterministic and does no I/O.
- **M2 — Typed text is escaped.** Every typed string (`brand`, `meta`, `slogan`, labels, every link's
  `label` and `href`) is HTML-escaped in text and attribute position: `&`, `<`, `>`, `"` and `'`.
- **M3 — Hrefs are admitted by one rule, matching browser parsing.** A typed `href` (the brand's and
  every link's) is admitted only if every step holds, in order; otherwise it is `href-scheme`:
  1. It is not empty, and its first and last characters are not whitespace (WHATWG strips leading and
     trailing C0 controls and spaces; the package rejects rather than strips, so what it validated is
     what it emits).
  2. It contains no ASCII tab, line feed or carriage return (WHATWG deletes them, so `java\tscript:`
     would parse as `javascript:`), no other C0 control, no U+007F, and no backslash (WHATWG reads `\`
     as `/` in special schemes, so `/\host` is authority-relative).
  3. **Absolute form.** It begins with `https://` or `http://` (scheme in any case) and `new URL(href)`
     succeeds; or it begins with `mailto:` (any case) and `new URL(href)` succeeds with protocol
     `mailto:`. The slashes are required: WHATWG accepts `https:host` as `https://host/`, and the
     package does not.
  4. **Relative form.** It begins with exactly one of `/` followed by anything but `/`, `./`, `../`, `?`
     or `#`, or is exactly `/`, `.` or `..`; and `new URL(href, "https://masthead.invalid/a/b/")`
     succeeds with origin `https://masthead.invalid`. The base is fixed and synthetic (`.invalid` is
     reserved, RFC 2606); it is never emitted.
  5. Anything else is rejected, including `//host` (authority-relative), `javascript:`, `data:`,
     `blob:`, a bare path like `about/` and any other scheme.

  Both renderers apply this through `validateMasthead` and nowhere else.
- **M4 — At most one current link per row.** In each of `localNav` and `ecosystem`, at most one entry
  carries `current: true`, and that entry alone gets `aria-current="page"`. More than one is
  `current-not-unique`. The package never decides which entry is current.
- **M5 — The package's own markup fetches and executes nothing.** With slots empty, `html` holds no
  `script`, `style`, `link`, `img`, `iframe`, `object`, `embed`, `svg`, `video`, `audio` or `source`
  element, no `src`, `srcset`, `style` or `on*` attribute.
- **M6a — Containment.** Every token declaration the package emits ends where it begins: removing any
  one token's declaration from the serialized stylesheet leaves every other rule and declaration
  parsing identically. Holds for every accepted theme once `P1` is adopted; for the package's own
  themes until then.
- **M6b — No fetch.** With `extraCss` empty and the theme one of `defaultTheme`, `darkTheme` or
  `lightTheme`, `css` and both `.css` files hold no `@import`, `@font-face`, `url(`, `image-set(`,
  `src(` or `</style` sequence, in any case. Consumer-supplied token values are outside it.
- **M7 — One class prefix.** Every class in `html`, every class selector in `css` and
  `pageHeadingClass` begin with `classPrefix`. Every custom property the package declares or reads
  begins `--mh-`. Every class selector in `renderMasthead`'s `css` has a user in its `html` or is
  `pageHeadingClass`.
- **M8 — Motion only under `prefers-reduced-motion: no-preference`.** No transform, translation, scale,
  rotation, position change, scroll behaviour, animation or transition of a positional property outside
  that query. A transition of colour is not motion.
- **M9 — Theme precedence is by specificity and inheritance.** The layers and selectors are those in
  *Theme precedence*. The core's declarations are zero-specificity; the preset's are not; a consumer
  declaration on `.mh-masthead` or a nearer ancestor wins over all of them in any stylesheet order.
- **M10 — Guarantees are versioned.** Any change to an invariant, the markup, a class name, a token
  name, the token validation rules, the error codes, the precedence layers or an export path is a
  major version. The first release is `1.0.0`.
- **M11 — No React outside `…/react`.** The core and the preset import nothing from React or React DOM.
- **M12 — No SubZeroDev in the core.** No string containing `subzerodev` (any case) and no preset value
  appears in the core's source or output. Asserted over the built core, not the source alone.
- **M13 — Accessible by construction.** The default theme's text and link colours each reach a
  contrast ratio of at least 4.5:1 against its background, and so do both preset themes; focus is
  visible on every link by an outline in `colorFocus`; source order is visual order at every width;
  every rendered link has a non-blank accessible name and every rendered `nav` a non-blank label
  (with `P2`; see *Error semantics* for what holds without it).
- **M14 — Slots, `extraCss` and consumer-supplied token values are outside `M2`, `M5`, `M6b` and
  `M7`.** Those are stated for output with slots and `extraCss` empty and, for `M6b`, the package's own
  themes. A consumer that fills them owns what they contain.
- **M15 — Themes and published constants are immutable at runtime.** `defaultTheme`, `darkTheme`,
  `lightTheme` and every theme `defineTheme` returns are frozen, and so is each one's `tokens` object.
  `ecosystem` is a frozen array of frozen entries. TypeScript's `readonly` does not prevent a writable
  alias (a `Theme` assigns to a mutable type without a diagnostic under TypeScript 5.9.3), so the
  guarantee is the runtime freeze, not the type. Mapping `ecosystem` into new entries to mark one
  current is unaffected.
- **M16 — The React wrapper renders the HTML renderer's element tree.** For the same slot-free content
  and no `linkAs`, the parsed DOM of `renderToStaticMarkup(<Masthead …/>)` and of
  `renderMasthead(…).value.html` have the same elements in the same order, the same attribute names
  and values on each (attribute order ignored), and the same text. Byte equality is not promised for
  React; it is for the HTML renderer (`M1`).
- **M17 — The preset's ecosystem.** `SubZeroDev.com` (`https://subzerodev.com/`), `Journal`
  (`https://blog.subzerodev.com/`) and `Portfolio` (`https://portfolio.subzerodev.com/`), in that
  order: every `href` absolute `https:`, no two equal, none carrying `current`.

## Error semantics

| Code | Raised when | Not raised when |
|---|---|---|
| `token-invalid` | A supplied token value contains a blocked sequence, or (with `P1`) fails containment; also for a forged theme whose values fail either | A token is omitted (the default applies) |
| `href-scheme` | A typed `href` fails any step of `M3` | The href is in a slot (slots are not inspected) |
| `current-not-unique` | Two or more entries in one row carry `current: true` | Each row has one, even if both rows do |
| `nav-conflict` | `localNav` is non-empty and a nav slot is non-empty | Either is empty |
| `text-empty` | **Proposed (`P2`).** `brand.text`, any link's `label`, or a supplied `labels.localNav` / `labels.ecosystem` is empty or whitespace-only | `meta` or `slogan` is empty (the element is omitted); a nav label is `undefined` (the default applies) |

Errors are collected, not short-circuited, in input order, each with a `path` naming the field.

**`P2` — Proposed 2026-12-21, pending the owner's decision.** The brief promises an accessible
masthead; the draft contract let a blank brand or label render an empty link, which has no accessible
name. `P2` rejects blank brand text and link labels, and gives an explicitly supplied blank nav label
the same answer rather than silently swapping in the default. **If `P2` is rejected**, the draft's
behaviour stands: blank text renders an empty link, a blank nav label renders `aria-label=""`, and the
brief's accessibility clause and `M13` are narrowed to say "when the consumer supplies non-blank
text". Adopting `P2` adds `text-empty` to SubZeroDev.com's `U12` scaffold union (*SubZeroDev.com
follow-ups*, below).

## The SubZeroDev preset

**Ecosystem** is `M17`, decided by the owner 2026-12-20. GitHub is not in the row. Each site marks its
own entry current by mapping the list.

**`ecosystemLabel`** is `SubZeroDev sites`, the Journal's existing label.

**Themes.** `darkTheme` takes its colours from SubZeroDev.com's `src/presentation/palette.ts` at
`489e9a6`, which the Journal's dark palette already equals; `lightTheme` takes the Journal's
`html[data-theme='light']` values from `docs/src/css/custom.css`. Fonts, sizes and spacing come from
the Journal's masthead rules in the same file. The values are transcribed into the preset's source at
slice time, not here, so they have one home.

**`presets/subzerodev.css`** declares `darkTheme`'s properties under `:root` and `lightTheme`'s under
`html[data-theme='light']` (layers 1 and 2 of *Theme precedence*), generated from the two constants at
build time. The Docusaurus selector is in the preset, not the core, because the preset is SubZeroDev's
and two of its three sites are Docusaurus sites.

## How each known consumer uses it

Not part of the contract; the fixtures the package's tests render.

- **SubZeroDev.com:** `renderMasthead` with brand `SubZeroDev` linking to `./`, its derived meta line,
  `primarySlogan`, its four section tabs as `localNav` (`#…` hrefs), the preset's `ecosystem` with its
  own entry marked current, `ecosystemLabel`, `darkTheme`, no slots, no `extraCss`. Inlines `html` and
  `css`, and has no React in its dependency tree.
- **The Journal:** `<Masthead>` with brand, meta, slogan, the preset's `ecosystem` with the Journal
  entry current, its reading controls in `aside`, Docusaurus's `NavbarLayout`/`NavbarContent` in `nav`,
  Docusaurus `Link` as `linkAs`; loads `masthead.css` and `presets/subzerodev.css`, and keeps its
  Docusaurus-specific rules in its own stylesheet.
- **The Portfolio** (verified from `AbsoluteZeroDev/SubZeroDev.Portfolio` at `9e2df72`): `<Masthead>`
  with brand, meta, slogan, the preset's `ecosystem` with the Portfolio entry current, **no aside** (it
  has no reading controls), `NavbarLayout`/`NavbarContent` in `nav`, Docusaurus `Link` as `linkAs`. Its
  Docusaurus config today puts the sibling sites inside `NavbarContent` as four `position: 'right'`
  items (SubZeroDev.com, Blog, GitHub, and Portfolio with `site-masthead__ecosystem-active`). **Its
  adoption removes all four**, so the slotted navbar holds only Portfolio, Projects (`custom-Projects`)
  and CV (`custom-CV`), and the preset's row is the only ecosystem row on the page. Its mobile *Explore*
  drawer (`src/theme/Navbar/MobileSidebar/`) already lists only non-right items, and keeps listing
  Portfolio, Projects and CV. Its colour mode is dark only, so layer 1 applies. Observed, not changed
  here: its brand links to `https://subzerodev.com/`, not to its own root; which it should link to is the
  Portfolio's decision in its adoption.

## SubZeroDev.com follow-ups

Compared with SubZeroDev.com's `U12`, `X2`, `X12`, `X13` and `S23.1` after PR #150 (merge
`bffcd53`). Only differences that need a .com change are listed.

1. **`MastheadError["code"]`** in `U12`'s scaffold gains `"text-empty"` if `P2` is adopted. No .com
   input is blank, so `X13` stays green; the change is to the scaffold `S23.1` compares against.
2. **`Theme`** in `U12`'s scaffold is `{ readonly tokens: Readonly<Record<string, string>> }`; this
   contract's is branded with a closed token set. `U12` says a rename alone changes no obligation, but
   `S23.1` compares surfaces, so the scaffold should follow this shape.

No other difference reaches .com: `M3` admits `./`, `#…` and the preset's `https:` addresses .com
passes; `M15`'s freeze does not affect mapping the list; `M9` changes nothing for a site that inlines
one theme block and loads no preset stylesheet; `U12`'s eight obligations each map to `M1`, `M2`,
`M5`/`M6b`, `M7`, `M8`, `M17`/`M4`, `M11` and `M10`.

## Unresolved

- **R1 — The Portfolio's masthead.** Closed 2026-12-21 from `AbsoluteZeroDev/SubZeroDev.Portfolio` at
  `9e2df72` (`src/theme/Navbar/index.tsx`, `src/theme/Navbar/MobileSidebar/`, `docusaurus.config.ts`).
- **R2 — React peer range.** The Portfolio resolves `react` and `react-dom` `19.2.0` (its
  `pnpm-lock.yaml` at `9e2df72`). The Journal builds on
  `ghcr.io/the-running-dev/docs-template@sha256:f2e9df53…`; that image's layers could not be read from
  the session that wrote this (the registry's blob host is outside its network allowance). The
  template's `pnpm-lock.yaml` has resolved `react` and `react-dom` `19.1.1` in every commit since
  2026-07-24, but no record ties the digest to a commit. **Settled when** the React-wrapper slice reads
  `node_modules/react/package.json` and `node_modules/react-dom/package.json` from that exact image.
  The range `^18.2.0 || ^19.0.0` covers both 19.1.1 and 19.2.0, so the range is not expected to move.
- **R3 — Ecosystem entries.** Closed 2026-12-20: the three sites only. Retained so citations resolve.
- **R4 — Token validation.** Closed 2026-12-20: the plan's blocklist. `P1` adds containment on top of
  it without replacing it.
- **P1 — Declaration containment.** Proposed 2026-12-21; owner's decision open.
- **P2 — `text-empty`.** Proposed 2026-12-21; owner's decision open.
