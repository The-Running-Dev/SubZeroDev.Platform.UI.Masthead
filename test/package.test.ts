import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));
const NAME = "subzerodev-platform-ui-masthead";

// On Windows npm is `npm.cmd`, which Node only spawns through a shell.
const win = process.platform === "win32";
const npm = (args: string[], options: { cwd: string; encoding?: "utf8"; stdio?: "pipe" }) =>
  execFileSync(win ? "npm.cmd" : "npm", args, { ...options, shell: win }).toString();
const posix = (p: string) => p.split(path.sep).join("/");

describe("S1.1 export surface", () => {
  it("declares exactly the four entry points and two css assets", () => {
    expect(Object.keys(pkg.exports).sort()).toEqual(
      [".", "./audit", "./masthead.css", "./presets/subzerodev", "./presets/subzerodev.css", "./react"].sort(),
    );
  });
  it("lists only the two css files in sideEffects", () => {
    expect([...pkg.sideEffects].sort()).toEqual(["./dist/masthead.css", "./dist/presets/subzerodev.css"]);
  });
});

describe("S1.2 dependencies", () => {
  it("has no runtime dependencies", () => {
    expect(pkg.dependencies ?? {}).toEqual({});
  });
  it("declares react and react-dom as optional peers", () => {
    for (const name of ["react", "react-dom"]) {
      expect(pkg.peerDependencies[name]).toBe("^18.2.0 || ^19.0.0");
      expect(pkg.peerDependenciesMeta[name]).toEqual({ optional: true });
    }
  });
});

describe("S8.1 audit surface", () => {
  it("declares axe-core and playwright as optional peers, and no dependency", () => {
    for (const name of ["axe-core", "playwright"]) {
      expect(pkg.peerDependencies[name], name).toEqual(expect.any(String));
      expect(pkg.peerDependenciesMeta[name], name).toEqual({ optional: true });
    }
    expect(pkg.dependencies ?? {}).toEqual({});
    expect(pkg.exports["./audit"]).toEqual({ types: "./dist/audit.d.ts", default: "./dist/audit.js" });
  });
});

describe("packed tarball", () => {
  let work: string;
  let project: string;

  beforeAll(() => {
    work = mkdtempSync(path.join(tmpdir(), "mh-pack-"));
    const out = npm(["pack", "--json", "--pack-destination", work], { cwd: root, encoding: "utf8" });
    const tarball = path.join(work, JSON.parse(out)[0].filename as string);
    project = path.join(work, "consumer");
    mkdirSync(project);
    writeFileSync(path.join(project, "package.json"), JSON.stringify({ name: "consumer", private: true, type: "module" }));
    npm(["install", "--no-audit", "--no-fund", tarball], { cwd: project, stdio: "pipe" });
  }, 120_000);

  afterAll(() => rmSync(work, { recursive: true, force: true }));

  const run = (code: string) =>
    execFileSync(process.execPath, ["--input-type=module", "-e", code], { cwd: project, encoding: "utf8", stdio: "pipe" });

  it("S1.1 resolves every declared path", () => {
    run(`
      await import("${NAME}");
      // The react entry imports react, an optional peer that S1.3 deliberately leaves uninstalled.
      import.meta.resolve("${NAME}/react");
      await import("${NAME}/presets/subzerodev");
      // The audit loads axe-core on demand, so importing it needs no browser library installed.
      await import("${NAME}/audit");
      import.meta.resolve("${NAME}/masthead.css");
      import.meta.resolve("${NAME}/presets/subzerodev.css");
    `);
  });

  it.each(["dist/index.js", "src/index.ts", "package.json", "presets/subzerodev.js", "react/index.js"])(
    "S1.1 refuses subpath %s",
    (sub) => {
      expect(() => run(`await import("${NAME}/${sub}")`)).toThrow(/ERR_PACKAGE_PATH_NOT_EXPORTED/);
    },
  );

  it("S1.3 installs without react or react-dom for core and preset consumers", () => {
    const nm = path.join(project, "node_modules");
    expect(existsSync(path.join(nm, "react"))).toBe(false);
    expect(existsSync(path.join(nm, "react-dom"))).toBe(false);
    run(`await import("${NAME}"); await import("${NAME}/presets/subzerodev");`);
  });
});

describe("S1.4 import graph", () => {
  const dist = path.join(root, "dist");
  const IMPORT_RE = /(?:from|import)\s*\(?\s*["']([^"']+)["']/g;

  const files = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)],
    );

  const isReact = (spec: string) => /^react(-dom)?(\/|$)/.test(spec) || /(^|\/)react$/.test(spec) || /\/react\//.test(spec);

  function reachable(entry: string): { file: string; spec: string }[] {
    const seen = new Set<string>();
    const bad: { file: string; spec: string }[] = [];
    const walk = (file: string) => {
      if (seen.has(file)) return;
      seen.add(file);
      for (const m of readFileSync(file, "utf8").matchAll(IMPORT_RE)) {
        const spec = m[1]!;
        if (isReact(spec)) bad.push({ file: posix(path.relative(dist, file)), spec });
        else if (spec.startsWith(".")) walk(path.resolve(path.dirname(file), spec));
      }
    };
    walk(path.join(dist, entry));
    return bad;
  }

  it("builds the entry files", () => {
    expect(files(dist).map((f) => posix(path.relative(dist, f))).sort()).toEqual(
      expect.arrayContaining(["index.js", "presets/subzerodev.js", "react/index.js"]),
    );
  });
  it.each(["index.js", "presets/subzerodev.js"])("%s reaches no react module", (entry) => {
    expect(reachable(entry)).toEqual([]);
  });
  it.each(["index.js", "presets/subzerodev.js", "react/index.js"])("S8.1 %s reaches neither the audit, axe-core nor playwright", (entry) => {
    const seen = new Set<string>();
    const hits: string[] = [];
    const walk = (file: string) => {
      if (seen.has(file)) return;
      seen.add(file);
      for (const m of readFileSync(file, "utf8").matchAll(IMPORT_RE)) {
        const spec = m[1]!;
        if (/(^|\/)audit(\.js)?$/.test(spec) || /^(axe-core|playwright)(\/|$)/.test(spec)) hits.push(spec);
        else if (spec.startsWith(".")) walk(path.resolve(path.dirname(file), spec));
      }
    };
    walk(path.join(dist, entry));
    expect(hits).toEqual([]);
  });
  it("the detector flags a react import", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "mh-det-"));
    writeFileSync(path.join(dir, "a.js"), `import { createElement } from "react/jsx-runtime";\nimport "./b.js";`);
    writeFileSync(path.join(dir, "b.js"), `import("../react");`);
    const hits = [...readFileSync(path.join(dir, "a.js"), "utf8").matchAll(IMPORT_RE)].map((m) => m[1]!).filter(isReact);
    expect(hits).toEqual(["react/jsx-runtime"]);
    rmSync(dir, { recursive: true, force: true });
  });
});
