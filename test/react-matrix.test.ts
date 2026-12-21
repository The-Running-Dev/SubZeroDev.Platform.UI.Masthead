// S5.1 and S5.4 against React 18.2.0, 19.1.1 (the Journal's pair) and 19.2.0 (the Portfolio's), run
// against the packed tarball installed into a scratch project, so what is tested is what is published.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { renderMasthead } from "../src/index.js";
import { tree } from "./dom.js";
import { slotFree } from "./fixtures.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const VERSIONS = ["18.2.0", "19.1.1", "19.2.0"];

let work: string;
let tarball: string;
const projects = new Map<string, string>();

beforeAll(() => {
  work = mkdtempSync(path.join(tmpdir(), "mh-react-"));
  const out = execFileSync("npm", ["pack", "--json", "--pack-destination", work], { cwd: root, encoding: "utf8" });
  tarball = path.join(work, JSON.parse(out)[0].filename as string);
  for (const v of VERSIONS) {
    const dir = path.join(work, `react-${v}`);
    mkdirSync(dir);
    writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: "consumer", private: true, type: "module" }));
    execFileSync("npm", ["install", "--no-audit", "--no-fund", tarball, `react@${v}`, `react-dom@${v}`], { cwd: dir, stdio: "pipe" });
    projects.set(v, dir);
  }
}, 300_000);

afterAll(() => rmSync(work, { recursive: true, force: true }));

describe.each(VERSIONS)("React %s", (version) => {
  it("is the version under test", () => {
    const pkg = JSON.parse(readFileSync(path.join(projects.get(version)!, "node_modules", "react", "package.json"), "utf8"));
    expect(pkg.version).toBe(version);
  });

  it("S5.1/S5.5 renders the HTML renderer's element tree for every slot-free fixture", () => {
    const dir = projects.get(version)!;
    writeFileSync(path.join(dir, "fixtures.json"), JSON.stringify(Object.fromEntries(slotFree)));
    writeFileSync(
      path.join(dir, "server.mjs"),
      `import { readFileSync } from "node:fs";
       import { createElement } from "react";
       import { renderToStaticMarkup } from "react-dom/server";
       import { Masthead } from "subzerodev-platform-ui-masthead/react";
       const f = JSON.parse(readFileSync("fixtures.json", "utf8"));
       console.log(JSON.stringify(Object.fromEntries(Object.entries(f).map(([n, p]) => [n, renderToStaticMarkup(createElement(Masthead, p))]))));`,
    );
    const out = JSON.parse(execFileSync(process.execPath, ["server.mjs"], { cwd: dir, encoding: "utf8" })) as Record<string, string>;
    expect(Object.keys(out).sort()).toEqual(slotFree.map(([n]) => n).sort());
    for (const [name, input] of slotFree) {
      const html = renderMasthead(input);
      if (!html.ok) throw new Error("fixture invalid");
      expect(tree(out[name]!), name).toEqual(tree(html.value.html));
    }
  }, 60_000);
});

// ── S5.4 hydration, in a real browser ───────────────────────────────────────
type Chromium = { launch: () => Promise<{ newPage: () => Promise<any>; close: () => Promise<void> }> };
async function browser() {
  try {
    const { chromium } = require("playwright") as { chromium: Chromium };
    return await chromium.launch();
  } catch {
    return null;
  }
}

describe.each(VERSIONS)("S5.4/S5.5 hydration, React %s", (version) => {
  it("fires aside and nav handlers after hydration with no console warnings", async (ctx) => {
    const b = await browser();
    if (b === null) return ctx.skip(); // no Chromium here; reported as not run, never as passed
    try {
      const dir = projects.get(version)!;
      writeFileSync(
        path.join(dir, "hydrate-fixture.mjs"),
        `import { createElement as h } from "react";
         import { Masthead } from "subzerodev-platform-ui-masthead/react";
         export const el = () => h(Masthead, {
           brand: { text: "B", href: "/" },
           ecosystem: [{ href: "https://a.example/", label: "A", current: true }],
           aside: h("button", { id: "aside-btn", onClick: () => { globalThis.asideClicks = (globalThis.asideClicks ?? 0) + 1; } }, "Aside"),
           nav: h("button", { id: "nav-btn", onClick: () => { globalThis.navClicks = (globalThis.navClicks ?? 0) + 1; } }, "Toggle"),
         });`,
      );
      writeFileSync(
        path.join(dir, "client.mjs"),
        `import { hydrateRoot } from "react-dom/client";
         import { el } from "./hydrate-fixture.mjs";
         hydrateRoot(document.getElementById("root"), el());
         setTimeout(() => { globalThis.hydrated = true; }, 300);`,
      );
      writeFileSync(
        path.join(dir, "render.mjs"),
        `import { renderToString } from "react-dom/server";
         import { el } from "./hydrate-fixture.mjs";
         process.stdout.write(renderToString(el()));`,
      );
      const markup = execFileSync(process.execPath, ["render.mjs"], { cwd: dir, encoding: "utf8" });
      const esbuild = await import("esbuild");
      const bundle = (
        await esbuild.build({
          entryPoints: [path.join(dir, "client.mjs")],
          absWorkingDir: dir,
          bundle: true,
          write: false,
          format: "iife",
          minify: false,
          define: { "process.env.NODE_ENV": '"development"' },
        })
      ).outputFiles[0]!.text.replace(/<\/script/gi, "<\\/script");

      const page = await b.newPage();
      const messages: string[] = [];
      page.on("console", (m: { type(): string; text(): string }) => {
        if (["error", "warning"].includes(m.type())) messages.push(`${m.type()}: ${m.text()}`);
      });
      page.on("pageerror", (e: Error) => messages.push(`pageerror: ${e.message}`));
      await page.setContent(`<!doctype html><html><body><div id="root">${markup}</div><script>${bundle}</script></body></html>`);
      await page.waitForFunction("globalThis.hydrated === true");
      await page.click("#aside-btn");
      await page.click("#nav-btn");
      expect(await page.evaluate("[globalThis.asideClicks, globalThis.navClicks]")).toEqual([1, 1]);
      expect(messages).toEqual([]);
    } finally {
      await b.close();
    }
  }, 120_000);
});

