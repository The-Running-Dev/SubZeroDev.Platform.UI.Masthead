# Decision log

Development dependencies, each with the alternatives rejected (`30-slices.md`, *New development
dependencies*). None is a runtime dependency.

## S1

- **TypeScript (`typescript`), `tsc` as the only build tool.** The output is plain ES modules with
  declarations, one file per source file, which keeps the S1.4 import-graph test a literal reading of
  `dist`. Rejected: `tsup`, `unbuild`, `esbuild` (a bundler adds a dependency and hides the import
  graph the test inspects); publishing TypeScript source (consumers would need to compile it).
- **Vitest (`vitest`) as the test runner.** TypeScript and ESM work without configuration, and it is
  the runner the later DOM and React tests need. Rejected: `node:test` (no TypeScript without a loader,
  weaker DOM and snapshot tooling); Jest (ESM and TypeScript need transforms).
- **`@types/node`** for the build script and the packed-tarball tests. No alternative; types only.
- **CI and release through the shared libraries, not a custom workflow.** `package.yml` calls
  `GitHub-ActionTemplates/npm-package.yml@v2` (type-check and test on every pull request; a `v*` tag
  publishes and releases), and `claude-review.yml` calls `The-Running-Dev/.github`'s shared review.
  Rejected: a workflow of our own in this repository (it would drift from the other SubZeroDev
  repositories); `node-ci.yml` alone (no pack, publish or release path).

## S2–S4 (core renderer)

- **`parse5`** parses rendered `html` in tests (S4.1, S4.4, S4.6), so the checks read an element tree and
  not a regular expression over bytes. Rejected: `jsdom` and `happy-dom` (a whole DOM and a Vitest
  environment for a parser's job; slower, and many more transitive packages); `linkedom` (a lenient
  parser that normalises markup, which would hide a malformed render); regular expressions over the
  string (cannot tell an attribute from text).
- **`css-tree`** (and `@types/css-tree`) parses generated stylesheets in tests (S2.5, S4.6, S4.7). Its
  parser follows CSS error recovery, so a value that escapes its declaration visibly damages the
  sentinels around it. Rejected: `postcss` (its tokenizer is lenient about unclosed strings and
  parentheses, the very cases S2.5 probes); `lightningcss` (a native binary per platform, which CI on
  Windows and Linux would each have to fetch); a hand-written CSS tokenizer in the tests (it would
  check the package against its own author's reading of the spec).

Both are development dependencies. Neither is imported by `src/`.

## S5 (React wrapper)

- **`react` and `react-dom` 19.2.0 (exact), with `@types/react` and `@types/react-dom`**, as development
  dependencies: the types for `src/react`, and the Portfolio's resolved pair (`R2`). They stay optional
  peers for consumers.
- **React 18.2.0 and 19.1.1 are installed by `scripts/test.mjs` into `.react-matrix/<version>/`
  (git-ignored) and aliased in by `vitest.config.ts`**, and `npm test` runs `test/react` against each
  (S5.1, S5.5). Rejected: npm aliases such as `react18@npm:react@18.2.0` (the aliased `react-dom`
  still requires `react` by its real name and so loads the root copy, mixing two Reacts in one run);
  a Vitest workspace with one project per version (the same resolution problem); one CI job per version
  (the shared workflow is not ours to fork).
- **`jsdom`** for the hydration test (S5.4). *Superseded: the test now runs in Chromium, see
  `test/browser/hydration.test.ts`.* `jsdom` stays for the
  other DOM tests.

## S6.4 (precedence in a Docusaurus build)

- **Docusaurus (`@docusaurus/core` and `preset-classic` 3.10.2), in `fixtures/docusaurus`, not in the root
  `package.json`.** The fixture is installed into a temporary copy by the test, together with the packed
  tarball, so it exercises what would be published and adds nothing to the package's own install. Rejected:
  a hand-made bundler setup (it would not show Docusaurus's own CSS ordering, which is what `M9` is about);
  Docusaurus as a root dev dependency (hundreds of packages in every `npm ci`).
- **Playwright (`playwright`, exact `1.63.0`) with Chromium.** A real browser is the only thing that
  computes custom-property inheritance and specificity as a user's browser does. Rejected: jsdom
  (does not resolve `var()` or cascade layers reliably); reading the built CSS and reasoning about it (that
  is the claim under test). `npm run test:browser` installs Chromium and runs the test; the package workflow
  runs it as a script after `test`. It is not part of `npm test`, so a local run needs no browser.
- **Three builds, not two.** Docusaurus merges every imported stylesheet into one global file, so "preset
  not loaded" needs a build of its own: core then preset, preset then core, and core only. The consumer
  overrides are one selector on the masthead (`.consumer-element .mh-masthead`) and one on an ancestor
  below `html`, both allowed by *Theme precedence*, so a single page proves layer 3 in every build.

## S8 (rendered-page audit)

- **`axe-core` (exact `4.14.1`) as an optional peer dependency and an exact-pinned
  development dependency.** It supplies the `color-contrast` rule, which resolves the effective
  foreground and background colours through ancestors, opacity and alpha. Rejected: hand-rolled contrast
  math (it would be the package's author's reading of the algorithm, and has to re-derive stacking,
  alpha compositing and large-text thresholds); Lighthouse (a whole application and its own Chrome
  launcher to reach one rule, and it audits a URL, not a page the caller's test already holds);
  `pa11y` (it drives its own browser, so the caller could not hand it the `Page` their test is in);
  `@axe-core/playwright` (a second package, and a second version to pin, for an `evaluate` call).
- **`playwright` as an optional peer dependency (`>=1.40`) for the types of the `Page` the audit
  receives, exact `1.63.0` as a development dependency (already present from S6.4).** The audit imports
  only types from it, so a site pays no runtime cost. Rejected: depending on `playwright-core` (consumers
  hold `playwright` or `@playwright/test`, and two copies of the types would not unify); accepting a
  structural `Page`-like interface (a hand-written subset drifts from the real one and hides which calls the
  audit relies on).
- **Neither is bundled and `dependencies` stays empty.** Bundling `axe-core` (about 600 kB) and a browser
  driver into a package every site installs, to serve the sites that run an audit, contradicts S1.2.

## S5.4 in a real browser

- **`esbuild` (exact `0.28.2`) as a development dependency** bundles the client script that hydrates the
  server render in Chromium, against whichever React pair `REACT_MATRIX` names. It was already installed
  as a dependency of Vite. Rejected: Vite's library build (more configuration for one throwaway bundle);
  React's UMD builds (React 19 ships none).
