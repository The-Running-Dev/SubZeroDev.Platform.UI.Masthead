const gh = "https://github.com";

export const site = {
    name: "masthead", title: "Masthead", group: "Developer Tools",
    card: "A site header package with your own content and styles, plus an accessibility audit.",
    headline: "A Site Header You Can Fill In",
    source: `${gh}/The-Running-Dev/SubZeroDev.Platform.UI.Masthead`, licence: "MIT",
    intro: "Masthead renders a site header from the content and theme you pass in. It works with plain HTML or React, and it can check the finished page in a real browser.",
    status: "Published on npm, version 0.0.5.",
    picture: (h) => h.shot("masthead-default.png", "A header with the name Example, a slogan and three navigation links", "The default theme, rendered by version 0.0.5."),
    overview: (h) => [
      h.part("What It Does", [
        "Renders the same input to the same bytes, and never throws. Every input problem is returned with a code and a path.",
        "Ships a React component for React 18.2 or 19. The core has no React.",
        "Audits a rendered page for contrast, reduced motion, keyboard order and headings.",
      ]),
      h.part("Where It Is Used", ["SubZeroDev.com, the Journal, the Portfolio and the Packages site."]),
      h.part("Limits", ["The audit does not judge contrast over images or gradients. Review those by hand.", "The keyboard check proves that Tab order matches what you see, not that the order is sensible."]),
    ].join(""),
    docs: (h) => [
      h.head("Install"),
      h.code("npm install subzerodev-platform-ui-masthead"),
      h.head("Render HTML"),
      h.code(`import { renderMasthead } from "subzerodev-platform-ui-masthead";

const result = renderMasthead({
  brand: { text: "Example", href: "/" },
  slogan: "A slogan",
  localNav: [{ href: "#about", label: "About", current: true }],
});
if (result.ok) {
  // result.value.html and result.value.css
} else {
  // result.errors: each with a code and a path
}`),
      h.head("Or Use React"),
      h.code(`import { Masthead } from "subzerodev-platform-ui-masthead/react";
import "subzerodev-platform-ui-masthead/masthead.css";

<Masthead brand={{ text: "Journal", href: "/" }} />;`),
      h.head("Audit the Page"),
      h.p("Install axe-core and Playwright in your site, then run the audit in your own tests."),
      h.code(`import { test, expect } from "@playwright/test";
import { auditMasthead } from "subzerodev-platform-ui-masthead/audit";

test("masthead accessibility", async ({ page }) => {
  await page.goto("/");
  const result = await auditMasthead(page, { themes: ["dark", "light"] });
  expect(result.ok ? [] : result.errors).toEqual([]);
});`),
    ].join(""),
  };
