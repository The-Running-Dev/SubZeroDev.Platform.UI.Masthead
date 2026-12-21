# SubZeroDev.Platform.UI.Masthead

A general-purpose masthead (site header) with injectable content and styles. One package, three entry points:

| Import | Holds | React |
|---|---|---|
| `subzerodev-platform-ui-masthead` | `renderMasthead`, `validateMasthead`, `defineTheme`, `mastheadCss`, `defaultTheme` | no |
| `subzerodev-platform-ui-masthead/react` | `Masthead`, `MastheadInputError` | yes (optional peer, `^18.2.0 \|\| ^19.0.0`) |
| `subzerodev-platform-ui-masthead/presets/subzerodev` | the SubZeroDev ecosystem row and two themes | no |

Plus two stylesheets: `…/masthead.css` and `…/presets/subzerodev.css`. Nothing else is importable.

```ts
import { renderMasthead } from "subzerodev-platform-ui-masthead";

const result = renderMasthead({
  brand: { text: "Example", href: "/" },
  slogan: "A slogan",
  localNav: [{ href: "#about", label: "About", current: true }],
});
if (result.ok) {
  // result.value.html and result.value.css; byte-deterministic, never throws
} else {
  // result.errors: every problem found, each with a code and a path
}
```

```tsx
import { Masthead } from "subzerodev-platform-ui-masthead/react";
import { ecosystem, ecosystemLabel } from "subzerodev-platform-ui-masthead/presets/subzerodev";
import "subzerodev-platform-ui-masthead/masthead.css";
import "subzerodev-platform-ui-masthead/presets/subzerodev.css";

<Masthead
  brand={{ text: "Journal", href: "/" }}
  ecosystem={ecosystem.map((e) => ({ ...e, current: e.label === "Journal" }))}
  labels={{ ecosystem: ecosystemLabel }}
/>;
```

The guarantees (escaping, `href` rules, token validation, theme precedence, no React in the core) are the contract in [`design/20-contract.md`](design/20-contract.md); the acceptance checks are in [`design/30-slices.md`](design/30-slices.md). The brief is [`design/00-brief.md`](design/00-brief.md).

License: MIT.

## Development

Node 22 or later.

```sh
npm ci
npm run ci            # type-check, build, test (also React 18.2.0 and 19.1.1)
npm run test:browser  # Docusaurus precedence build in Chromium (about a minute)
```
