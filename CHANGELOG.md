# Changelog

## [0.0.3] - 2026-12-21

New theme token `spaceInlineInset`: the masthead's left and right padding. `spaceGutter` now sets only the top and bottom padding. Defaults are unchanged (`1rem` in the default theme, `1.618rem` in both SubZeroDev preset themes), so rendered output is identical until a host overrides the token. A host that already pads its content column sets `spaceInlineInset: "0"` in its theme to align the masthead with that content, with no `extraCss`.

Because `ThemeTokens` gains a key, a `Theme` built by an earlier version has no `spaceInlineInset`; build themes with `defineTheme`, which fills it.

## [0.0.2] - 2026-12-21

First working release, for testing in the consumer sites before 1.0.0. The core renderer: `renderMasthead`, `validateMasthead`, `defineTheme`, `mastheadCss`, `defaultTheme`, token validation (blocklist and declaration containment), `href` validation, runtime-frozen themes, and the generated `masthead.css`. The React wrapper (`subzerodev-platform-ui-masthead/react`): `Masthead`, `MastheadInputError`. The SubZeroDev preset (`subzerodev-platform-ui-masthead/presets/subzerodev`): `ecosystem`, `ecosystemLabel`, `darkTheme`, `lightTheme`, and the generated `presets/subzerodev.css`.

## [0.0.1]

Placeholder release. It reserves the package name and enables npm trusted publishing. It contains the package scaffold only; the masthead renderer is not included yet.
