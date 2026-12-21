# Brief — SubZeroDev.Platform.UI.Masthead

> Written by me, not by a model. A model may interrogate it (`/brief-check`) but not author it.

> **Provenance, 2026-12-20.** Transcribed from decisions I gave in session (the plan in
> `plans/masthead-package-plan.md`, decisions D1–D4, and the cards that followed it), from
> SubZeroDev.com's `design/` at `489e9a6`, and from the Journal's masthead as it stands in its
> repository. **The wording throughout is a model's; the decisions are mine.** Rewrite the prose in my
> own voice before treating this as authored. This notice comes out when I have.

> **Amended 2026-12-21** after the red-team review of PR #1 at `1dffe38`: the style clause separates
> declaration containment from no-fetch, the accessibility clause states what it requires of typed
> text, and the Portfolio's masthead is read rather than assumed. Two of those changes rest on
> proposals awaiting my decision (`P1`, `P2` in the contract) and say so.

## Problem

Three sites, SubZeroDev.com, the SubZeroDev Journal and the SubZeroDev Portfolio, each render a
masthead: a brand, a meta line, a slogan, a row of links to the sibling sites, and the site's own
navigation. Each carries its own copy. The three have drifted, in markup, in style and in which sibling
sites they list, and nothing keeps them in step.

The owner's ruling of 2026-12-19 is that the mastheads and the page-level headings match across the
three, from one source. The amendment of 2026-12-20 is that the source is **a general-purpose
masthead, not a SubZeroDev one**: it knows nothing about SubZeroDev, and both what it says and how it
looks are supplied by whoever renders it. The SubZeroDev values that keep the three sites matching are
a preset shipped alongside it, not part of it.

The sites are not alike, and the masthead has to fit both kinds:

- **SubZeroDev.com** is a static site with no runtime and no React. It takes the masthead as an HTML
  string and a CSS string at build time and inlines both, under rules that forbid anything loading,
  executing or moving.
- **The Journal and the Portfolio** are Docusaurus sites. The Journal's masthead hosts interactive
  React controls and Docusaurus's own navigation row and mobile menu, and switches between light and
  dark colour modes.

## Who it is for

- **The three SubZeroDev sites**, which are its reason to exist and its only known consumers.
- **Any other site that wants the same masthead**, which is why the core is brand-free. No such
  consumer exists, and none is designed for beyond keeping SubZeroDev out of the core.

## Non-goals

The binding list. Out of scope for every agent, permanently, until this file changes.

- **No SubZeroDev in the core.** No brand, address, colour, font or copy specific to SubZeroDev in the
  core renderer, its stylesheet or its default theme. SubZeroDev lives only in the preset.
- **No runtime behaviour of its own.** The package emits no script, registers no event handler, reads
  no clock, environment, file or network, and keeps no state. Interactive controls a site wants in its
  masthead are that site's, supplied through a slot.
- **Nothing in its own output loads anything.** No font, image, icon, linked stylesheet, `@import` or
  `url(` in the markup, the stylesheet or the default theme. A consumer that injects such a thing has
  injected it; the package did not emit it.
- **No navigation logic.** The package does not work out which link is current, does not read routes,
  and does not build a mobile menu. It renders what it is given. A site that has a menu supplies it
  through a slot.
- **No colour-mode switching.** The package defines the theme as custom properties and stops there. A
  site with light and dark modes maps the properties itself.
- **No page layout beyond the masthead**, except one class for page-level headings, so that those match
  too. No footer, no body typography, no reset.
- **No framework beyond the thin React wrapper.** No Vue, Svelte, web component or Docusaurus theme
  package. The HTML renderer is what any other framework uses.
- **No runtime delivery.** Not served from a CDN, not loaded by a script tag, not fetched at page load.
  It is a build-time dependency, pinned exactly by its consumers.
- **It does not gate what it is given.** Raw extra CSS and raw HTML slots are inserted verbatim. The
  package's guarantees cover its own markup, its own stylesheet and the typed values it validates and
  escapes, and nothing a consumer injects. Gating injected content is the consumer's job.
- **Repository creation and publishing are not agent decisions.** Creating the repository and
  publishing a release to npm each need the owner's go-ahead at the time.

## Definition of done

- **A brand-free core.** Given a brand and nothing else, it renders a complete, usable masthead with
  a neutral default theme, and no SubZeroDev string, address or value appears anywhere in the core's
  output. Asserted by a test over the output, not by inspection.
- **Content is injectable.** Brand, meta line, slogan, local navigation, ecosystem links and the two
  navigation labels are typed inputs, each escaped by the package in text and attribute position. An
  aside slot and a local-navigation slot accept raw HTML in the HTML renderer and React nodes in the
  React wrapper.
- **Style is injectable.** Theme tokens are typed inputs emitted as CSS custom properties with
  defaults, checked against a blocklist (`url(`, `@import`, `;`, `{`, `}`, `</style`) and, if the
  proposed containment check (`P1`) is adopted, a syntax check that keeps each value inside its own
  declaration. Neither stops every way a consumer-supplied value can load something: the package's own
  themes are guaranteed not to fetch, and a consumer that supplies its own token values gates them for
  that, as it gates extra CSS. A raw extra-CSS string is appended verbatim. A consumer can also set the same custom properties in its own
  stylesheet and the masthead follows them.
- **Pure, total and deterministic.** The same input yields the same bytes, every input the types admit
  yields output or a documented validation error, and nothing is read from outside the arguments.
- **One fixed class prefix.** Every class the package emits or styles shares one prefix, and every
  class selector in its stylesheet has a user in its own markup or is the page-heading class.
- **The package's own output passes the forbidden-content checks** SubZeroDev.com applies to what it
  inlines: no script, style, link, image or frame element, no `src` or event-handler attribute, no
  `@import`, `@font-face`, `url(` or `</style` in the stylesheet, and motion only under
  `prefers-reduced-motion: no-preference`. Asserted by the package's own tests over its own output,
  with slots and extra CSS empty.
- **Accessible by construction.** Both link rows are `nav` elements with labels, a link marked current
  carries `aria-current="page"`, focus is visible, and the source order is the visual order. Every link
  has a non-blank name and every `nav` a non-blank label: under the proposed `P2` the package rejects
  blank brand text, link labels and nav labels; without it, this clause holds only when the consumer
  supplies non-blank text.
- **The React wrapper is a separate export path**, so a consumer that imports only the HTML renderer
  gets no React in its build.
- **The SubZeroDev preset is a separate export path in the same package**, carrying the shared
  ecosystem list and the SubZeroDev theme values. One repository, one version, one pin per site.
- **Released by version tag to public npm**, under semantic versioning, where any change to a
  guarantee in the contract is a major version.
- **Each of the three sites can render its current masthead with it**: SubZeroDev.com through the HTML
  renderer with no slots, the Journal through the React wrapper with its reading controls and
  Docusaurus navigation in the slots, and the Portfolio through the React wrapper with its
  Docusaurus navigation in the nav slot and no aside, its sibling-site links moved out of that
  navigation into the shared row. Asserted by a fixture per site in the package's tests. Adoption in each site is that site's own work.

## Environment

A library, not a site. TypeScript, published as JavaScript with type declarations. Two renderers over
one model: a pure function returning HTML and CSS strings, and a React component that renders the same
markup. Consumed at build time by static site generators. No runtime, no state, no concurrency, no
network.

Repository `SubZeroDev.Platform.UI.Masthead`, npm package `subzerodev-platform-ui-masthead`, public,
both names decided 2026-12-20 (D4). Licensed MIT (decided 2026-12-20). Companion of `SubZeroDev.Platform.UI.LandingPage`, which it does not
depend on and which does not depend on it.

## Lifespan

Maintained as long as the three sites share a masthead, which is meant to be years. Its consumers pin
exactly, so an unmaintained release keeps working; what decays is the match between sites, not any one
site.

## Source material

- `plans/masthead-package-plan.md`, the approved plan, and its decisions D1 to D4.
- SubZeroDev.com `design/20-contract.md` § `U12` at `489e9a6`: what that site relies on. It was written
  for a SubZeroDev-specific package and is amended on the .com side to match this one; where the two
  differ, this package's contract states the package's surface and .com's amendment states what .com
  does with it.
- The Journal's masthead: `docs/src/theme/Navbar/index.tsx`, `docs/src/css/custom.css` and the
  `ecosystemLinks` constant in `docs/docusaurus.config.ts`. It is the closest existing implementation
  of the target, and its palette is the same as SubZeroDev.com's in dark mode.
- The Portfolio's masthead: `src/theme/Navbar/index.tsx`, `src/theme/Navbar/MobileSidebar/` and the
  navbar items in `docusaurus.config.ts`, in `AbsoluteZeroDev/SubZeroDev.Portfolio` at `9e2df72`.
