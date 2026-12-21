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

## S2

- **`css-tree` (and `@types/css-tree`) as the CSS parser in S2.5's containment test.** It follows the
  CSS Syntax tokenizer, which is the behaviour the test must model: a custom-property value's `(`
  swallows later `;`, an unclosed string or comment runs to the end. Rejected: `postcss` (a lenient
  parser that throws on some of these and silently accepts others, so "parses identically" would be
  tested against postcss's own rules, not the specification's); a hand-written tokenizer in the test
  (it would share the author's misreadings with the code under test).

## S4

- **`parse5` for the DOM parses in S4.4, S4.6 and (later) S5.1.** A spec-compliant HTML parser with no
  DOM emulation, which is all the tests need: element order, attribute names and values, text.
  Rejected: `jsdom` (a whole browser emulation, heavy, and S5.4 needs a real browser anyway);
  `linkedom` (a looser parser than the one browsers use); regular expressions over the output (they
  would test the renderer against the author's own assumptions about its markup).

## S5

- **`react`, `react-dom` 19.2.0, `@types/react`, `@types/react-dom` as development dependencies**, so the
  wrapper is type-checked and the direct tests run in the repository. The other pairs (18.2.0, 19.1.1,
  19.2.0) are installed next to the packed tarball in scratch projects, so the matrix tests the published
  artifact rather than the source. Rejected: npm aliases for each version inside the repository (the
  wrapper imports `react` by name, so an alias would test a different import graph); a CI matrix of
  jobs (the shared workflow is not this repository's to change, and a local matrix runs everywhere).
- **`esbuild` to bundle the S5.4 hydration fixture for the browser.** Rejected: loading React from a CDN
  (a test that needs the network is not a test); a Docusaurus build (S6.4 already does that, S5.4 only
  needs hydration).
- **Playwright is not added as a dependency.** The S5.4 test uses the Chromium the machine already has
  and skips itself, visibly, where there is none; it ran in the session that wrote it and does not run in
  the shared GitHub workflow. Rejected: a `playwright` dev dependency, because a browser download in
  every CI run is a cost the shared workflow does not carry. Revisit when S6.4 needs it anyway.

## S6

- **The Docusaurus precedence fixture installs Docusaurus 3 into a scratch directory at test time; it is
  not a dependency of this package.** `npm run test:docusaurus` runs it (an install and five production
  builds, about 70 seconds); `npm run ci` does not. Rejected: a Docusaurus dev dependency (hundreds of
  packages in every install for one slice's check); a hand-written cascade test in a bare browser page
  (it would not exercise Docusaurus's own stylesheet ordering, which is the thing S6.4 exists to cover);
  folding it into `ci` (the shared workflow installs no browser, so it would skip there anyway).
