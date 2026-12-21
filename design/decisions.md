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
