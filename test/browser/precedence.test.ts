// S6.4: theme precedence in a Docusaurus production build, read by Playwright from computed styles.
import { execFile, execFileSync } from "node:child_process";
import { promisify } from "node:util";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { Server } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import type { Browser, Page } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { darkTheme, lightTheme } from "../../src/presets/subzerodev.js";
import { defaultTheme } from "../../src/index.js";
import { auditMasthead } from "../../src/audit.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const win = process.platform === "win32";
const npm = (args: string[], cwd: string) =>
  execFileSync(win ? "npm.cmd" : "npm", args, { cwd, stdio: "pipe", shell: win, maxBuffer: 1 << 28 });

const CORE = 'import "subzerodev-platform-ui-masthead/masthead.css";';
const PRESET = 'import "subzerodev-platform-ui-masthead/presets/subzerodev.css";';
const builds = {
  "core, then preset": `${CORE}\n${PRESET}`,
  "preset, then core": `${PRESET}\n${CORE}`,
  "core only": CORE,
} as const;
type Build = keyof typeof builds;

const rgb = (hex: string): string => {
  const n = parseInt(hex.replace("#", ""), 16);
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
};

let work: string;
let browser: Browser;
const servers: Server[] = [];
const ports: Record<string, number> = {};
const outDirs: Record<string, string> = {};

beforeAll(async () => {
  work = mkdtempSync(path.join(tmpdir(), "mh-docusaurus-"));
  const site = path.join(work, "site");
  cpSync(path.join(root, "fixtures", "docusaurus"), site, { recursive: true });

  // Install the packed package, so the fixture runs what would be published.
  const packed = JSON.parse(npm(["pack", "--json", "--pack-destination", work], root).toString())[0].filename as string;
  npm(["install", "--no-audit", "--no-fund", path.join(work, packed)], site);

  const template = readFileSync(path.join(site, "page.template.js"), "utf8");
  for (const [name, imports] of Object.entries(builds)) {
    writeFileSync(path.join(site, "src", "pages", "index.js"), template.replace("// __IMPORTS__", imports), { flag: "w" });
    // S8.8: a second page, with one masthead and one h1, for the audit.
    writeFileSync(path.join(site, "src", "pages", "audit.js"), `${imports}\n${readFileSync(path.join(site, "audit.page.js"), "utf8")}`);
    const out = `build-${name.replace(/\W+/g, "-")}`;
    // Asynchronous, so the worker keeps answering Vitest's heartbeat during a minute of builds.
    await promisify(execFile)(process.execPath, [path.join(site, "node_modules", "@docusaurus", "core", "bin", "docusaurus.mjs"), "build", "--out-dir", out], {
      cwd: site,
      maxBuffer: 1 << 28,
    });
    outDirs[name] = path.join(site, out);
  }

  // Each build is served from its own port, because Docusaurus emits root-relative asset URLs.
  for (const [name, dir] of Object.entries(outDirs)) {
    const server = createServer((req, res) => {
      const rel = decodeURIComponent((req.url ?? "/").split("?")[0]!);
      const file = path.join(dir, rel.endsWith("/") ? `${rel}index.html` : rel);
      try {
        const body = readFileSync(file);
        res.setHeader("content-type", file.endsWith(".css") ? "text/css" : file.endsWith(".js") ? "text/javascript" : "text/html");
        res.end(body);
      } catch {
        res.statusCode = 404;
        res.end();
      }
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    servers.push(server);
    ports[name] = (server.address() as { port: number }).port;
  }
  browser = await chromium.launch();
}, 20 * 60_000);

afterAll(async () => {
  await browser?.close();
  servers.forEach((s) => s.close());
  if (work) rmSync(work, { recursive: true, force: true });
});

async function read(build: Build, mode: "dark" | "light") {
  // Reduced motion switches off the colour transition, so `color` is read settled after the mode flips.
  const page = await browser.newPage({ reducedMotion: "reduce" });
  try {
    await page.goto(`http://127.0.0.1:${ports[build]}/`);
    await page.evaluate((m) => document.documentElement.setAttribute("data-theme", m), mode);
    const raw = await page.evaluate(() => {
      const probe = (id: string) => {
        const masthead = document.querySelector(`#${id} .mh-masthead`)!;
        const link = document.querySelector(`#${id} .mh-ecosystem .mh-link:not([aria-current])`)!;
        return {
          variable: getComputedStyle(masthead).getPropertyValue("--mh-color-link").trim().toLowerCase(),
          color: getComputedStyle(link).color,
        };
      };
      return { plain: probe("plain"), element: probe("element"), ancestor: probe("ancestor") };
    });
    // Docusaurus' CSS minifier may respell a colour (`rgb(1, 2, 3)` as `#010203`); compare the colour, not the spelling.
    const norm = (v: string) => (v.startsWith("#") ? rgb(v) : v);
    return Object.fromEntries(Object.entries(raw).map(([k, p]) => [k, { ...p, variable: norm(p.variable) }])) as typeof raw;
  } finally {
    await page.close();
  }
}

describe("S6.4 precedence in a Docusaurus production build (M9)", () => {
  it.each(["core, then preset", "preset, then core"] as const)("with %s", async (build) => {
    const dark = await read(build, "dark");
    expect(dark.plain).toEqual({ variable: rgb(darkTheme.tokens.colorLink), color: rgb(darkTheme.tokens.colorLink) });
    const light = await read(build, "light");
    expect(light.plain).toEqual({ variable: rgb(lightTheme.tokens.colorLink), color: rgb(lightTheme.tokens.colorLink) });
    for (const mode of [dark, light]) {
      expect(mode.element).toEqual({ variable: "rgb(1, 2, 3)", color: "rgb(1, 2, 3)" });
      expect(mode.ancestor).toEqual({ variable: "rgb(4, 5, 6)", color: "rgb(4, 5, 6)" });
    }
  });

  it("with the core stylesheet only, both modes show the default theme", async () => {
    for (const mode of ["dark", "light"] as const) {
      const r = await read("core only", mode);
      expect(r.plain).toEqual({ variable: rgb(defaultTheme.tokens.colorLink), color: rgb(defaultTheme.tokens.colorLink) });
      expect(r.element.color).toBe("rgb(1, 2, 3)");
    }
  });
});

describe("S8.8 the audit passes on a Docusaurus production build", () => {
  // The preset's themes are chosen by `data-theme`, as in the Journal and the Portfolio.
  const themes = (["dark", "light"] as const).map((mode) => ({
    name: mode,
    apply: (page: Page) => page.evaluate((m) => document.documentElement.setAttribute("data-theme", m), mode).then(() => undefined),
  }));

  it.each(["core, then preset", "preset, then core"] as const)("with %s", async (build) => {
    const page = await browser.newPage();
    try {
      await page.goto(`http://127.0.0.1:${ports[build]}/audit/`);
      const result = await auditMasthead(page, { themes });
      expect(result).toMatchObject({ ok: true, value: { h1Count: 1, themes: ["dark", "light"] } });
    } finally {
      await page.close();
    }
  });
});
