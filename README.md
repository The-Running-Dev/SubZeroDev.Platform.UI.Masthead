# SubZeroDev.Platform.UI.Masthead

A general-purpose masthead (site header) with injectable content and styles. One package, four entry points:

| Import | Holds | React |
|---|---|---|
| `subzerodev-platform-ui-masthead` | `renderMasthead`, `validateMasthead`, `defineTheme`, `mastheadCss`, `defaultTheme` | no |
| `subzerodev-platform-ui-masthead/react` | `Masthead`, `MastheadInputError` | yes (optional peer, `^18.2.0 \|\| ^19.0.0`) |
| `subzerodev-platform-ui-masthead/presets/subzerodev` | the SubZeroDev ecosystem row and two themes | no |
| `subzerodev-platform-ui-masthead/audit` | `auditMasthead`: a Playwright audit of the rendered page (contrast, reduced motion, keyboard order, headings) | no |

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

## Auditing the rendered page

The package checks its own CSS text. Whether a built page still meets it, after a site's own CSS and theme have been applied, only a browser can say. `…/audit` runs four checks on a Playwright `Page` that is already showing your built site and returns every failure it finds, in the same `Result` shape as `renderMasthead` (it never throws on a failed check):

```ts
import { test, expect } from "@playwright/test";
import { auditMasthead } from "subzerodev-platform-ui-masthead/audit";

test("masthead accessibility", async ({ page }) => {
  await page.goto("/");
  const result = await auditMasthead(page, { themes: ["dark", "light"] });
  expect(result.ok ? [] : result.errors).toEqual([]);
});
```

Install `axe-core` and `playwright` (or `@playwright/test`) in the site; both are optional peers and neither is bundled. The audit loads `axe-core` on demand and takes `Page` as a type only.

| Check | Fails with | What it does |
|---|---|---|
| Contrast | `contrast` | axe-core's `color-contrast` rule, scoped to `.mh-masthead`, once per theme in `themes`. A theme is `"light"` or `"dark"` (sets `prefers-color-scheme`), or `{ name, apply(page) }` to switch your own way, such as setting `data-theme`. Default: one pass over the page as it is. |
| Reduced motion | `motion` | With `prefers-reduced-motion: reduce`, no running or declared animation or transition of `transform`, `translate`, `scale`, `rotate`, `top`, `right`, `bottom`, `left`, `inset` or `all` in the masthead, after hovering and focusing each link. A colour transition is not motion. The same scan with `no-preference` is reported as `motionControlSawAnimation`, to show the scan can see motion when it is allowed. |
| Keyboard | `keyboard-unreachable`, `keyboard-order`, `keyboard-visual-order`, `focus-outline` | At each of `widths` (default 360 and 1280), Tab through the visible links: all reachable, in DOM order, which equals visual order (rows top to bottom, then left to right, or right to left in `rtl`), each with a visible focus outline (a style, a width above zero, not transparent, not the colour of its background). |
| Headings | `heading-in-masthead`, `h1-count` | No heading element inside the masthead. The page has exactly one `h1`; pass `requireSingleH1: false` when the page does not need one. The brand is a link, not a heading, so the page supplies its own `h1`. |

Anything else that stops the audit (no masthead on the page, `axe-core` missing, the page closed) is one `setup` error. The audit restores the viewport and resets `reducedMotion`, and `colorScheme` when a theme names one, to the browser's defaults, which discards any emulation you had set before calling it.

Known limits:

- axe cannot resolve contrast over images or gradients. Those elements are counted in `contrastIncomplete` on a passing result, not failed; review them by hand.
- The keyboard check proves that Tab order, DOM order and visual order agree. It does not prove the order is sensible.
- The package cannot make a site run the audit. Each site calls it in its own tests.

## Development

Node 22 or later.

```sh
npm ci
npm run ci            # type-check, build, test (also React 18.2.0 and 19.1.1)
npm run test:browser  # Docusaurus precedence build in Chromium (about a minute)
```
