# Plan: a general-purpose masthead package

Status: approved by Ben 2026-12-20. Brief and contract written (PR #1); red-team amendments, slices
and two proposals (`P1`, `P2` in `design/20-contract.md`), both adopted by Ben 2026-12-21. The .com amendment
landed in SubZeroDev.com PR #150 (merge `bffcd53`). The package is built (slices S1 to S8) and
published to npm; `CHANGELOG.md` records the releases. The text below is the plan as approved.
Basis: SubZeroDev.com `design/` at 489e9a6 (PRs 148 and 149 merged), the Journal's swizzled
navbar (`docs/src/theme/Navbar/`, `docs/src/css/custom.css`, `docusaurus.config.ts`), and
`portfolio-split-and-unified-masthead.md`. Portfolio's navbar was not re-read for this plan; it was
read for the 2026-12-21 amendment (`AbsoluteZeroDev/SubZeroDev.Portfolio` at `9e2df72`).

## What changed

Earlier decision (2026-12-19): a new repo `SubZeroDev.Platform.UI.Masthead`, published to public npm
as `subzerodev-platform-ui-masthead` by version tag; a pure HTML+CSS renderer with a thin React
wrapper; consumed at build time, pinned exactly, HTML and CSS inlined. The package owned the markup,
the styles and the ecosystem row.

Ben's amendment (2026-12-20): the masthead is general-purpose, not tied to SubZeroDev. Styles and
content are both injectable.

Everything in the earlier decision stays except "the package owns the styles and the ecosystem row".

## Facts that shape the design

- The Journal's masthead has an aside slot holding interactive React controls (colour mode, text
  size, focus mode) and uses Docusaurus's own nav row and mobile sidebar as its local nav. A pure
  HTML renderer cannot host either.
- The Journal has light and dark colour modes (`html[data-theme=…]`). .com has neither.
- The Journal's ecosystem list is a hand-written constant in its config (SubZeroDev.com, GitHub,
  Portfolio). .com's design expects it from the package.
- .com forbids, in what it inlines: scripts, images, fonts, `@import`, `url(`, `</style`, motion
  outside `prefers-reduced-motion: no-preference`, and any class not sharing one fixed prefix
  (`20-contract.md` § U12, obligations 1 to 8).

## Proposed shape (recommendations; each open decision below is asked separately)

**Layer 1, the core (brand-free).** Markup structure, a structural stylesheet (layout, spacing
rhythm, responsive behaviour, focus styles, reduced-motion handling) and a default neutral theme.
Knows nothing about SubZeroDev.

**Layer 2, the SubZeroDev preset.** The shared ecosystem list and the SubZeroDev theme token values.
This is what keeps the three sites matching. It ships in the same package at a separate export path (D1).

**Content injection, all typed fields, all escaped by the package:**

| Field | Required | Notes |
|---|---|---|
| brand (text, href) | yes | |
| meta line | no | .com passes its derived year as text |
| slogan | no | |
| local nav: `{href, label, current?}[]` | no | |
| ecosystem: `{href, label, current?}[]` | no | Current marking by a flag on the entry, not a site-id union |
| aria labels for both navs | no | Defaults in English |

**Slots (D3, decided 2026-12-20): both renderers take them.** The HTML renderer accepts optional
raw-HTML strings for the aside and for a local-nav replacement, inserted verbatim. The React wrapper
takes `ReactNode` in the same slots, which is how the Journal keeps its reading controls and
Docusaurus nav. The typed fields above stay and stay escaped. The package's escaping and
no-script/no-fetch guarantees cover the typed fields and its own markup only; slot content is the
consumer's to escape and gate, the same footing as `extraCss`.

**Style injection (D2, decided 2026-12-20): typed theme tokens plus raw extra CSS.** Tokens
(colours, font stacks, type scale, spacing) are emitted as CSS custom properties under the package
prefix, with defaults, and validated: a value containing `url(`, `@import`, `;`, `{`, `}` or
`</style` is rejected. (2026-12-21: a syntax check on top, `P1`, adopted by Ben, keeps each
value inside its own declaration; the blocklist is unchanged.) A consumer can also set those properties in its own stylesheet, which is how
the Journal maps light and dark modes. On top of that, an optional `extraCss` string is appended to
the returned CSS verbatim. The package does not validate `extraCss`: its guarantees (nothing loads,
one class prefix, every selector has a user) cover the package's own output and the tokens only, and
whatever a site puts in `extraCss` is that site's to gate. For .com that is already true, because its
`P1`–`P6`, `X4` and `V13` run over the inlined stylesheet whatever its source.

**Unchanged from the earlier decision:** pure, total, deterministic; one fixed class prefix (neutral,
e.g. `mh-`); `pageHeadingClass` export; React wrapper on a separate export path so .com gets no
React; semver, with any change to the guarantees a major version; exact pins in consumers.

## Conflicts with .com's merged docs (resolved by SubZeroDev.com PR #150)

**Resolved 2026-12-20** by SubZeroDev.com PR #150 (merge `bffcd53`), which amended the brief, design,
contract (`U12`, `X2`, `X12`, `X13`, `C17`, `C19`, `V4`) and `S23`. Kept below as the record of what it
resolved. What remains after the 2026-12-21 package amendment is in `design/20-contract.md` §
*SubZeroDev.com follow-ups*: the `U12` scaffold's error-code union (`text-empty`, from `P2`) and its `Theme`
shape, both made in SubZeroDev.com PR #151.

1. **Brief, non-goal exception** says the package "owns the masthead's markup, its styles and the
   ecosystem link row". Under the amendment, styles are package defaults plus injected tokens, and
   the ecosystem row comes from the preset or from .com. Brief amendment needed.
2. **Design § Masthead** ("the package owns the chrome", four values in, package decides the
   ecosystem entries) and § Module boundaries ("a function of this site's four values"). Design
   amendment needed.
3. **Contract § U12, obligations 2, 3 and 4** promise that nothing in the package's `css` loads
   anything and every selector carries the prefix. With `extraCss` (D2) that holds only when .com
   passes no `extraCss`, or .com restates the obligation as its own. Obligations 2 and 3 (every value
   escaped, nothing in `html` fetches or executes) have the same gap for raw-HTML slots (D3). The
   amendment has to say, for both, whether .com leaves them unused or owns them.
4. **Contract § U12 scaffold**: `SiteId = "com" | "journal" | "portfolio"`, `ecosystem` constant,
   `renderEcosystemRow(site)`, and `MastheadInput`'s shape will not match a general-purpose package.
   U12 itself says a differing published surface is a contract amendment, and S23.1 would stop on it.
   X2's import list (`renderMasthead`, `renderEcosystemRow`, `pageHeadingClass`) and X12's wording
   ("which entries the row carries is the package's") move with it.
5. **C17, C19, V4** read ecosystem addresses from "the package's exported list". Still workable if
   the preset exports the list, which D1 chose. Only the import path changes (the preset's export,
   not the core's), and the brief's cross-repo content exception still holds.

All five were .com `/contract` and `/design` work and had to land before S23; they have.

## Phases

- **M0. Package brief and design** in the new repo (opus/high): brief, contract with the
  guarantees above, slices. D1 to D4 are answered. Red-team amendments and `design/30-slices.md`
  written 2026-12-21; `P1` and `P2` adopted.
- **M1. Create repo, scaffold, CI, release workflow** (sonnet/medium). Needs your go-ahead: it
  creates a public repository and an npm package name.
- **M2. Core renderer + tests** (escaping, purity, prefix, token validation, forbidden-content
  checks run against the package's own output).
- **M3. React wrapper** on its own export path.
- **M4. SubZeroDev preset** (per D1).
- **M5. First release** (tag, npm publish). Needs your go-ahead: publishing is outward-facing.
- **.com:** contract/design amendment done (PR #150); the two follow-ups in PR #151, then S23
  against the published release.
- **Journal, Portfolio:** adopt via the React wrapper (their own slices).

## Decisions (2026-12-20)

- **D1. Decided 2026-12-20:** the SubZeroDev preset (ecosystem list, theme values) lives in the same package, at its own export path. One repo, one version, one pin per site.
- **D2. Decided 2026-12-20:** typed theme tokens plus an unvalidated `extraCss` string. Package guarantees cover its own output and tokens; `extraCss` is the consumer's to gate.
- **D3. Decided 2026-12-20:** raw-HTML slots in the HTML renderer and `ReactNode` slots in the React wrapper, alongside the escaped typed fields. Slot content is the consumer's to escape and gate.
- **D4. Decided 2026-12-20:** keep the name: repo `SubZeroDev.Platform.UI.Masthead`, npm `subzerodev-platform-ui-masthead`.

## Risks

- A general-purpose core with a SubZeroDev preset is still one owner's package. If nobody else uses
  it, the generality is cost without a consumer. Devil's advocate: the injectable surface is what the
  Journal's light/dark modes and React controls need anyway, so most of the cost is paid regardless.
- Token injection widens what .com must gate. The package validates values, but .com's own
  `P1`–`P5` checks still run over what it inlines; `P2`–`P4` have no gate yet (U9).
- Not verified: any live rendering. The Journal's React (19.1.1) is inferred from its image digest's
  tag and the template's frozen lockfile, not read from the image's layers (contract `R2`).
