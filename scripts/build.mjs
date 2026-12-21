// Build: compile src to dist with tsc, then write the two static .css assets.
// masthead.css is mastheadCss(defaultTheme); presets/subzerodev.css is generated from the preset's themes.
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
rmSync(dist, { recursive: true, force: true });

const tsc = path.join(root, "node_modules", "typescript", "bin", "tsc");
execFileSync(process.execPath, [tsc, "-p", "tsconfig.build.json"], { cwd: root, stdio: "inherit" });

mkdirSync(path.join(dist, "presets"), { recursive: true });
const core = await import(pathToFileURL(path.join(dist, "index.js")).href);
writeFileSync(path.join(dist, "masthead.css"), core.mastheadCss(core.defaultTheme));
// presets/subzerodev.css: layer 1 (:root) and layer 2 (html[data-theme='light']) of the contract's theme
// precedence, generated from the two constants and nothing else.
const { declarations } = await import(pathToFileURL(path.join(dist, "theme.js")).href);
const preset = await import(pathToFileURL(path.join(dist, "presets", "subzerodev.js")).href);
writeFileSync(
  path.join(dist, "presets", "subzerodev.css"),
  `:root{${declarations(preset.darkTheme)}}\nhtml[data-theme='light']{${declarations(preset.lightTheme)}}`,
);
