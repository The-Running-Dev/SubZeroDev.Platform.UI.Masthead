// S6.4 theme precedence (M9) in real production builds of a minimal Docusaurus site. Heavy (an install and
// five builds), so it runs under `npm run test:docusaurus`, not `npm run ci`. It skips itself, visibly,
// when MH_DOCUSAURUS is unset or no Chromium is available.
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { defaultTheme } from "../src/index.js";
import { darkTheme, lightTheme } from "../src/presets/subzerodev.js";

const enabled = process.env["MH_DOCUSAURUS"] === "1";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);

type Variant = { name: string; css: string[]; override: boolean };
const CORE = 'import "subzerodev-platform-ui-masthead/masthead.css";';
const PRESET = 'import "subzerodev-platform-ui-masthead/presets/subzerodev.css";';
const variants: Variant[] = [
  { name: "core-only", css: [CORE], override: false },
  { name: "core-first", css: [CORE, PRESET], override: false },
  { name: "preset-first", css: [PRESET, CORE], override: false },
  { name: "core-first+override", css: [CORE, PRESET], override: true },
  { name: "preset-first+override", css: [PRESET, CORE], override: true },
];

let work = "";
const outDirs = new Map<string, string>();

beforeAll(() => {
  if (!enabled) return;
  work = mkdtempSync(path.join(tmpdir(), "mh-docusaurus-"));
  const packed = JSON.parse(execFileSync("npm", ["pack", "--json", "--pack-destination", work], { cwd: root, encoding: "utf8" }));
  const tarball = path.join(work, packed[0].filename as string);
  const site = path.join(work, "site");
  cpSync(path.join(root, "test", "docusaurus-fixture"), site, { recursive: true });
  writeFileSync(path.join(site, "package.json"), JSON.stringify({ name: "fixture", private: true, version: "0.0.0" }));
  execFileSync(
    "npm",
    ["install", "--no-audit", "--no-fund", "@docusaurus/core@3", "@docusaurus/preset-classic@3", "react@19.2.0", "react-dom@19.2.0", tarball],
    { cwd: site, stdio: "pipe" },
  );
  for (const v of variants) {
    writeFileSync(path.join(site, "src", "order.js"), v.css.join("\n") + "\n");
    const out = path.join(work, `build-${v.name}`);
    execFileSync("npx", ["docusaurus", "build", "--out-dir", out], {
      cwd: site,
      stdio: "pipe",
      env: { ...process.env, OVERRIDE: v.override ? "1" : "0" },
    });
    outDirs.set(v.name, out);
  }
}, 900_000);

afterAll(() => work !== "" && rmSync(work, { recursive: true, force: true }));

function serve(dir: string): Promise<{ url: string; close: () => void }> {
  const server = createServer((req, res) => {
    const rel = decodeURIComponent((req.url ?? "/").split("?")[0]!);
    let file = path.join(dir, rel);
    if (!file.startsWith(dir)) return void res.writeHead(403).end();
    if (existsSync(file) && !path.extname(file)) file = path.join(file, "index.html");
    if (!existsSync(file)) return void res.writeHead(404).end();
    const types: Record<string, string> = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript" };
    res.writeHead(200, { "content-type": types[path.extname(file)] ?? "application/octet-stream" }).end(readFileSync(file));
  });
  return new Promise((resolve) =>
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address() as { port: number };
      resolve({ url: `http://127.0.0.1:${port}/`, close: () => server.close() });
    }),
  );
}

const rgb = (hex: string) => {
  const n = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgb(${n.join(", ")})`;
};

async function read(name: string, mode: "dark" | "light") {
  const { chromium } = require("playwright") as { chromium: { launch: () => Promise<any> } };
  const browser = await chromium.launch();
  const server = await serve(outDirs.get(name)!);
  try {
    const page = await browser.newPage();
    await page.goto(server.url, { waitUntil: "networkidle" });
    await page.waitForTimeout(500); // Docusaurus sets data-theme itself while it hydrates; let it finish first
    await page.evaluate((m: string) => document.documentElement.setAttribute("data-theme", m), mode);
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => document.documentElement.getAttribute("data-theme"))).toBe(mode);
    return (await page.evaluate(() => {
      const el = document.querySelector(".mh-link")!;
      const cs = getComputedStyle(el);
      return { token: cs.getPropertyValue("--mh-color-link").trim(), color: cs.color };
    })) as { token: string; color: string };
  } finally {
    await browser.close();
    server.close();
  }
}

const maybe = enabled ? describe : describe.skip;
maybe("S6.4 precedence in a Docusaurus production build (M9)", () => {
  it("core only: the default theme's value, in both modes", async () => {
    for (const mode of ["dark", "light"] as const) {
      const r = await read("core-only", mode);
      expect(r.token.toLowerCase()).toBe(defaultTheme.tokens.colorLink.toLowerCase());
      expect(r.color).toBe(rgb(defaultTheme.tokens.colorLink));
    }
  });
  it.each(["core-first", "preset-first"])("%s: preset loaded gives darkTheme in dark and lightTheme in light", async (name) => {
    const dark = await read(name, "dark");
    expect(dark.token.toLowerCase()).toBe(darkTheme.tokens.colorLink.toLowerCase());
    expect(dark.color).toBe(rgb(darkTheme.tokens.colorLink));
    const light = await read(name, "light");
    expect(light.token.toLowerCase()).toBe(lightTheme.tokens.colorLink.toLowerCase());
    expect(light.color).toBe(rgb(lightTheme.tokens.colorLink));
  });
  it.each(["core-first+override", "preset-first+override"])("%s: a .mh-masthead rule wins in both modes", async (name) => {
    for (const mode of ["dark", "light"] as const) {
      const r = await read(name, mode);
      expect(["rgb(1, 2, 3)", "#010203"]).toContain(r.token); // the minifier may rewrite the literal
      expect(r.color).toBe("rgb(1, 2, 3)");
    }
  });
});

if (!enabled) describe("S6.4", () => it.skip("skipped: set MH_DOCUSAURUS=1 (npm run test:docusaurus)", () => {}));
