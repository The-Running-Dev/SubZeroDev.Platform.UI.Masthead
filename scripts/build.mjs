// Build: compile src to dist with tsc, then write the two static .css assets.
// The CSS files are placeholders until S4 (masthead.css) and S6 (presets/subzerodev.css)
// generate them from the theme constants.
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
rmSync(dist, { recursive: true, force: true });

const tsc = path.join(root, "node_modules", "typescript", "bin", "tsc");
execFileSync(process.execPath, [tsc, "-p", "tsconfig.build.json"], { cwd: root, stdio: "inherit" });

mkdirSync(path.join(dist, "presets"), { recursive: true });
writeFileSync(path.join(dist, "masthead.css"), "/* masthead.css: generated in slice S4 */\n");
writeFileSync(path.join(dist, "presets", "subzerodev.css"), "/* presets/subzerodev.css: generated in slice S6 */\n");
