# SubZeroDev.Platform.UI.Masthead

A general-purpose masthead (site header) package with injectable content and styles.

**Status: scaffold only (slice S1).** The package builds and CI runs, but the renderers are not implemented yet and nothing is published to npm. The brief and contract in [`design/`](design/) govern.

- [`design/00-brief.md`](design/00-brief.md): problem, non-goals, definition of done
- [`design/20-contract.md`](design/20-contract.md): invariants, error semantics, public surface
- [`design/30-slices.md`](design/30-slices.md): implementation slices and their acceptance criteria

License: MIT.

## Development

Node 22 or later.

```sh
npm ci
npm run ci   # type-check, build, test
```
