# Slices — SubZeroDev.Platform.UI.Masthead

Derived from [`20-contract.md`](20-contract.md). Each slice ends runnable. Each criterion has a stable
id (`S3.4`); drift is compared on ids, never on prose. Every invariant is checked by at least one
criterion (*Traceability*, at the end).

**Outside every slice:** publishing to npm, and any change in a consumer repository. Each needs the
owner's go-ahead at the time, and each consumer's adoption is its own slice in its own repository.
`S7` lists what those slices must check, so they inherit it rather than restate it.

**New development dependencies** a slice introduces (a test runner, a DOM parser, React for the
wrapper's tests, Docusaurus for the precedence fixture, Playwright) each get a decision-log entry naming
the alternatives rejected, in the slice that introduces them. None of them is a runtime dependency.

---

## S1 — Scaffold, build and CI

- S1.1 `package.json` declares the four export paths and two `.css` assets in the contract's *Package
  surface*, and nothing else is importable: importing any other subpath fails.
- S1.2 `dependencies` is empty. `react` and `react-dom` are in `peerDependencies` at `^18.2.0 || ^19.0.0`
  with `peerDependenciesMeta.<name>.optional: true`.
- S1.3 A clean `npm install` of the packed tarball into an empty project that imports only the core and
  the preset leaves no `react` or `react-dom` directory in `node_modules` (npm 10).
- S1.4 An import-graph test over the built output fails if any module reachable from the core or the
  preset entry imports `react`, `react-dom` or any `…/react` module (`M11`).
- S1.5 CI runs type-check, tests and build on every pull request; a failure blocks merge.

## S2 — Validation

- S2.1 **Blocklist.** Each of `url(`, `URL(`, `@import`, `@IMPORT`, `;`, `{`, `}`, `</style`,
  `</STYLE` inside an otherwise valid value yields one `token-invalid` at `theme.<token>`.
- S2.2 **Containment (`P1`).** Each of these yields `token-invalid`: `""`, `"   "`,
  `rgb(1 2 3`, `rgb(1 2 3))`, `calc(1px + (2px)`, `[a`, `a]`, `"Inter`, `'Inter`, `"a\"` (escaped
  close), `red /*`, `red */`, `/* x */ red`, `"a/*b"`, `red\`, `red\\\`, a value with U+0009, U+000A,
  U+000C, U+000D, U+0000 or U+007F.
- S2.3 **Ordinary values pass** both parts: `#111113`, `#fff`, `rgb(17 17 19 / 50%)`,
  `color-mix(in srgb, red 50%, blue)`, `Verdana, Geneva, sans-serif`,
  `ui-monospace, "Cascadia Code", Consolas, monospace`, `'Segoe UI'`, `clamp(1.6rem, 2.5vw, 2rem)`,
  `calc(100% - (2 * 1rem))`, `var(--x, 1rem)`, `0`, `"a\\"` (escaped backslash, then close), and every
  value in `defaultTheme`, `darkTheme` and `lightTheme`.
- S2.4 **Serialization unchanged.** For every token of the three package themes, the emitted
  declaration is `--mh-<kebab-name>: <value>;` with `<value>` byte-identical to the source constant;
  snapshot taken before `P1` lands and unchanged after.
- S2.5 **Containment property (`M6a`).** For each accepted value in S2.3 and each rejected value in
  S2.2, a test serializes a stylesheet containing that token between two sentinel
  declarations and a sentinel rule and parses it with a CSS parser in the test. Every accepted value
  leaves both sentinels intact. Every rejected value without a control character damages them, except
  blank values and `rgb(1 2 3))`, `a]`, `red */`, `/* x */ red` and `"a/*b"`, which are rejected
  although a parser keeps them contained.
- S2.6 **Hrefs admitted (`M3`).** Each passes for `brand.href`, `localNav[0].href` and
  `ecosystem[0].href`: `https://a.example/`, `HTTPS://a.example/x?y#z`, `http://a.example`,
  `mailto:a@example.com`, `MAILTO:a@example.com`, `/`, `/x/y`, `./`, `./x`, `../x`, `.`, `..`, `?q=1`,
  `#section`.
- S2.7 **Hrefs rejected (`M3`)**, each as `href-scheme` at the right path: `""`, `" /x"`, `"/x "`,
  `"\t/x"`, `"/x\n"`, `"java\tscript:alert(1)"`, `"/\\host"`, `"\\\\host"`, `"//host"`, `"///host"`,
  `"https:host"`, `"https:/host"`, `"javascript:alert(1)"`, `"JavaScript:x"`, `"data:text/html,x"`,
  `"blob:x"`, `"ftp://a.example"`, `"about/"`, `"x:y"`, `"https://"` (fails `new URL`), and a value
  containing U+0000 or U+007F.
- S2.8 **One rule, two renderers.** The S2.6 and S2.7 corpus is run through `renderMasthead` and
  through `<Masthead>`; for each case the set of `(code, path)` pairs from `Result.errors` equals the
  set from `MastheadInputError.errors`. The test fails if either renderer imports a validation function
  other than `validateMasthead`.
- S2.9 **Emitted unchanged.** For every admitted href in S2.6, the rendered `href` attribute, once
  HTML-unescaped, equals the input string.
- S2.10 **Current.** Two `current` entries in one row yield one `current-not-unique` per row; one in
  each row yields none.
- S2.11 **Nav conflict.** Non-empty `localNav` plus non-empty `navHtml` (HTML) or `nav` (React) yields
  `nav-conflict`; either empty yields none. React `null`, `false`, `true`, `""` and `undefined` count as
  empty.
- S2.12 **Blank text (`P2`).** `""` and `" "` in `brand.text`, `localNav[i].label`,
  `ecosystem[i].label`, `labels.localNav` and `labels.ecosystem` each yield `text-empty` at that path;
  `labels.*` omitted yields none and renders the default; empty `meta` and `slogan` yield none and omit
  their elements.
- S2.13 **Collected.** An input with one error of every code returns all of them, in input order.
- S2.14 **Forged theme.** A theme object built by cast with a blocklisted value in `tokens` makes
  `renderMasthead` return `token-invalid`, not render.

## S3 — Immutability

- S3.1 `Object.isFrozen` holds for `defaultTheme`, its `tokens`, `darkTheme`, `lightTheme`, theirs,
  every theme `defineTheme` returns and its `tokens`, `ecosystem` and each of its entries (`M15`).
- S3.2 Mutating the object passed to `defineTheme` after it returns leaves a later `renderMasthead`
  with that theme byte-identical to one rendered before the mutation.
- S3.3 In strict mode, assigning to a token of each package theme, to an entry's `href`, or calling
  `ecosystem.push` throws `TypeError`; the next render is byte-identical to one rendered before.
- S3.4 A type-level test records that a `Theme` assigns to `{ tokens: Record<string, string> }` without
  a diagnostic under the repository's TypeScript version, documenting why the freeze is the guarantee.
- S3.5 `ecosystem.map((e) => ({ ...e, current: e.href === "https://blog.subzerodev.com/" }))`
  type-checks, renders, and marks exactly the Journal entry.

## S4 — HTML renderer and stylesheet

- S4.1 Markup matches the contract's *Markup* block for: brand only; every typed field; each optional
  element absent; each slot present and absent.
- S4.2 **Escaping (`M2`).** A fixture with `& < > " '` in every typed field shows each escaped in text
  and attribute position.
- S4.3 **Determinism (`M1`).** Two renders of the same input are byte-identical; a snapshot of each
  consumer fixture's `html` and `css` is committed.
- S4.4 **No fetch or execute in markup (`M5`).** With slots empty, a DOM parse of each fixture's `html`
  finds none of the forbidden elements or attributes.
- S4.5 **No fetch in stylesheet (`M6b`).** With `extraCss` empty, `renderMasthead(…).value.css` for each
  package theme, `mastheadCss(t)` for each, `masthead.css` and `presets/subzerodev.css` contain none of
  the forbidden sequences in any case.
- S4.6 **Prefix (`M7`).** Every class in each fixture's `html`, every class selector in its `css` and
  `pageHeadingClass` start `mh-`; every custom property declared or read starts `--mh-`; every class
  selector in `renderMasthead`'s `css` has a user in its `html` or is `pageHeadingClass`.
- S4.7 **Motion (`M8`).** A CSS parse of every generated stylesheet finds no `transform`, `translate`,
  `scale`, `rotate`, positional `transition`, `animation` or `scroll-behavior` declaration outside
  `@media (prefers-reduced-motion: no-preference)`.
- S4.8 **No SubZeroDev in the core (`M12`).** The built core files and the output of every core-only
  fixture contain no `subzerodev` in any case and no preset value.
- S4.9 **Contrast (`M13`).** Text and link colours of `defaultTheme`, `darkTheme` and `lightTheme`
  each reach 4.5:1 against that theme's background, computed in the test.
- S4.10 **`masthead.css`** is byte-identical to `mastheadCss(defaultTheme)`.
- S4.11 **Stylesheet order.** In generated `css`: theme block, structural rules, page-heading rule,
  `extraCss`, in that order.

## S5 — React wrapper

- S5.1 **Element-tree equivalence (`M16`).** For every slot-free consumer fixture, the parsed DOM of
  `renderToStaticMarkup(<Masthead …/>)` and of `renderMasthead(…).value.html` match on element order,
  attribute names and values (order ignored) and text. Run against React 18.2 and React 19.
- S5.2 `linkAs` receives `className`, `href`, `aria-current` and `children` for the brand and every
  link, and rendering with a component that outputs `<a>` passes S5.1.
- S5.3 Invalid content throws `MastheadInputError` whose `errors` equal `validateMasthead`'s.
- S5.4 **Slots after hydration.** A fixture renders on the server with an `aside` holding a button and a
  `nav` holding a toggle, hydrates with `hydrateRoot` in a browser, and both handlers fire after
  hydration with no hydration warning in the console.
- S5.5 S5.1 and S5.4 also run against React and React DOM `19.1.1` (the Journal's resolved pair) and
  `19.2.0` (the Portfolio's), per contract `R2`.

## S6 — SubZeroDev preset

- S6.1 **Ecosystem (`M17`).** Exactly three entries, in the order and with the labels and hrefs `M17`
  names; each `href` passes `M3` and starts `https:`; no two are equal; none has `current`.
- S6.2 `ecosystemLabel` is `SubZeroDev sites`; `darkTheme` and `lightTheme` pass S2.3 and S4.9.
- S6.3 `presets/subzerodev.css` declares `darkTheme` under `:root` and `lightTheme` under
  `html[data-theme='light']`, generated from the constants, and nothing else.
- S6.4 **Precedence in a Docusaurus build (`M9`).** A minimal Docusaurus fixture site loads
  `masthead.css` and `presets/subzerodev.css`, renders `<Masthead>`, and is built for production twice,
  once with each stylesheet imported first. In both builds, Playwright reads the computed
  `--mh-color-link` and `color` of `.mh-link` and finds:
  - core only (preset stylesheet not loaded): the default theme's value;
  - preset loaded, `data-theme="dark"`: `darkTheme`'s value;
  - preset loaded, `data-theme="light"`: `lightTheme`'s value;
  - a consumer rule `.mh-masthead { --mh-color-link: rgb(1, 2, 3) }` in the site's `customCss`, in both
    modes: `rgb(1, 2, 3)`.

## S8 — Rendered-page audit (`…/audit`, `M18`)

Each check has a fixture that passes and one that fails it; the failing one's `errors` must name the
check by `code` and carry the theme or width in `path`. Each negative test must fail when its check in
`src/audit.ts` is disabled (revert-and-fail), and the pull request records that run.

- S8.1 **Surface.** `package.json` exports `./audit`; `axe-core` and `playwright` are optional peers
  (`peerDependenciesMeta.<name>.optional: true`), `dependencies` is empty; no module reachable from the
  core, the preset or the React entry imports `…/audit`, `axe-core` or `playwright` (extends S1.4).
- S8.2 **Contrast.** A page with the default theme, and one with the SubZeroDev preset in both `dark` and
  `light` (themes passed as `prefers-color-scheme` values and as `apply` callbacks), returns `ok: true`. A
  page whose theme sets `colorLink` to a colour under 4.5:1 against its background returns a `contrast`
  error naming that theme. Elements over an image are counted in `contrastIncomplete`, not failed.
- S8.3 **Reduced motion.** A fixture with `transition: transform .2s` on `.mh-link` returns a `motion`
  error, and so do `animation` of `top` and `transition: all`; a fixture whose `transform` transition
  sits only under `@media (prefers-reduced-motion: no-preference)` passes and reports
  `motionControlSawAnimation: true`; the package's own CSS passes.
- S8.4 **Keyboard order.** A fixture that reorders the links with CSS `order` returns
  `keyboard-visual-order` at the width where it applies; one that uses `tabindex` greater than zero returns
  `keyboard-order`; a link hidden by `display: none` is not required to take focus; the preset passes at
  360 and 1280.
- S8.5 **Focus outline.** A fixture with `a:focus-visible{outline:none}` returns `focus-outline` naming
  the link; one whose outline colour equals its background does too.
- S8.6 **Headings.** A fixture with an `h2` (and one with `role="heading"`) inside the masthead returns
  `heading-in-masthead`; a page with zero or two `h1` returns `h1-count`, and with
  `requireSingleH1: false` returns `ok: true`; the report holds the `h1` count.
- S8.7 **Never throws (`M18`).** A page with no masthead, and a closed page, each return one `setup`
  error and do not throw; the viewport is unchanged afterwards; a run that found two kinds of failure
  returns both.
- S8.8 **The Docusaurus fixture.** The page built in S6.4 (core then preset) passes in both preset modes.

## S7 — Consumer fixtures and adoption checks

The package's own tests render these fixtures; the adoption slices in each consumer repository must
pass the checks listed for them.

- S7.1 **Apex fixture.** `renderMasthead` with SubZeroDev.com's input shape (brand `SubZeroDev` →
  `./`, a meta line, a slogan, four `#…` section tabs, the preset ecosystem with the SubZeroDev.com
  entry current, `ecosystemLabel`, `darkTheme`, no slots, no `extraCss`) returns `ok`, and its output
  passes S4.4 (no fetch or execute), S4.5 (no fetch), S4.6 (fixed prefix) and S4.7 (reduced motion).
  The fixture project installing only the core and preset has no React (S1.3).
- S7.2 **Journal fixture.** `<Masthead>` with a stand-in reading-controls `aside`, a stand-in navbar in
  `nav`, and the Journal entry current, passes S5.4.
- S7.3 **Portfolio fixture.** `<Masthead>` with no `aside`, a stand-in navbar in `nav` holding
  Portfolio, Projects and CV, and the Portfolio entry current. The rendered page has exactly one element
  matching `nav.mh-ecosystem`, and no link to `subzerodev.com`, `blog.subzerodev.com` or `github.com`
  inside `.mh-nav-slot`.
- S7.4 **Journal adoption must check**, after hydration in its own build: the colour-mode, text-size
  and focus-mode controls change `data-theme`, `data-journal-text-size` and focus mode; at 375 px wide the
  mobile toggle opens the sidebar, its links navigate, and it closes; computed `--mh-color-link`
  matches `darkTheme` and `lightTheme` in the two modes.
- S7.5 **Portfolio adoption must check**, in its own build: the four `position: 'right'` sibling items
  are gone from `themeConfig.navbar.items`; exactly one `nav.mh-ecosystem` on every page; Portfolio,
  Projects and CV remain in the desktop navbar; at 375 px wide the *Explore* drawer opens after
  hydration and lists Portfolio, Projects and CV and no sibling site.
- S7.6 **SubZeroDev.com adoption** is its `S23`, which already checks `U12`'s eight obligations; the
  only additions are the *SubZeroDev.com follow-ups* in the contract.

---

## Traceability

| Guarantee | Checked by |
|---|---|
| M1 | S4.3, S2.13 |
| M2 | S4.2 |
| M3 | S2.6, S2.7, S2.8, S2.9 |
| M4 | S2.10, S3.5 |
| M5 | S4.4, S7.1 |
| M6a | S2.1, S2.2, S2.5 |
| M6b | S4.5, S7.1 |
| M7 | S4.6, S7.1 |
| M8 | S4.7, S7.1 |
| M9 | S4.11, S6.3, S6.4, S7.4 |
| M10 | Release review; no automated check |
| M11 | S1.3, S1.4, S7.1 |
| M12 | S4.8 |
| M13 | S4.9, S2.12 |
| M14 | Stated scope; S4.4 and S4.5 run with slots and `extraCss` empty |
| M15 | S3.1–S3.5 |
| M16 | S5.1, S5.2 |
| M17 | S6.1 |
| M18 | S8.1–S8.8 |
| Token blocklist, P1 | S2.1–S2.5, S2.14 |
| Serialization unchanged | S2.4 |
| Error semantics | S2.10–S2.13, S5.3 |
| Portfolio shape | S7.3, S7.5 |
| Hydration, mobile nav | S5.4, S7.2, S7.4, S7.5 |
