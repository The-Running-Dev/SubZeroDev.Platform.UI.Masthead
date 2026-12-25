// S5.4 (and S7.2): the server render hydrates in Chromium, both slot handlers fire, and React reports
// nothing. `npm run test:browser` repeats this for each React pair (S5.5).
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { version } from "react";
import { renderToString } from "react-dom/server";
import { chromium } from "playwright";
import type { Browser } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { tree } from "./hydration.fixture.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..", "..");
const matrix = process.env["REACT_MATRIX"];
const modules = path.join(root, ...(matrix ? [".react-matrix", matrix] : []), "node_modules");

let browser: Browser;
let script: string;

beforeAll(async () => {
  const out = await build({
    entryPoints: [path.join(here, "hydration.client.ts")],
    bundle: true,
    write: false,
    format: "iife",
    // The development build, which is the one that reports hydration mismatches.
    define: { "process.env.NODE_ENV": '"development"' },
    alias: { react: path.join(modules, "react"), "react-dom": path.join(modules, "react-dom") },
  });
  script = out.outputFiles[0]!.text;
  browser = await chromium.launch();
}, 60_000);

afterAll(() => browser?.close());

describe("S5.4 slots after hydration", () => {
  it("hydrates a server render with interactive slots and no hydration warning", async () => {
    const page = await browser.newPage();
    const problems: string[] = [];
    page.on("console", (m) => {
      if (m.type() === "error" || m.type() === "warning") problems.push(m.text());
    });
    page.on("pageerror", (e) => problems.push(e.message));

    await page.setContent(`<!doctype html><div id="root">${renderToString(tree())}</div>`);
    const before = await page.locator("#root").innerHTML();
    await page.addScriptTag({ content: script });
    await page.locator(`#root[data-react="${version}"]`).waitFor();
    expect(await page.locator("#root").innerHTML()).toBe(before);

    for (const id of ["reading-controls", "navbar-toggle"]) {
      const button = page.locator(`#${id}`);
      expect(await button.getAttribute("data-on")).toBe("false");
      await button.click();
      await page.locator(`#${id}[data-on="true"]`).waitFor({ timeout: 5_000 });
    }
    expect(problems).toEqual([]);
    await page.close();
  });
});
