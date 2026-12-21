// Build: compile src to dist with tsc, then write the two static .css assets.
// masthead.css is mastheadCss(defaultTheme), generated from the built core (S4.10).
// presets/subzerodev.css is generated from the preset themes (S6.3).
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
const { mastheadCss, defaultTheme } = await import(pathToFileURL(path.join(dist, "index.js")).href);
writeFileSync(path.join(dist, "masthead.css"), mastheadCss(defaultTheme));
// presets/subzerodev.css: darkTheme under :root (layer 1) and lightTheme under html[data-theme='light'] (layer 2).
const { declarations } = await import(pathToFileURL(path.join(dist, "css.js")).href);
const { darkTheme, lightTheme } = await import(pathToFileURL(path.join(dist, "presets", "subzerodev.js")).href);
writeFileSync(
  path.join(dist, "presets", "subzerodev.css"),
  `:root{${declarations(darkTheme)}}\nhtml[data-theme='light']{${declarations(lightTheme)}}\n`,
);
