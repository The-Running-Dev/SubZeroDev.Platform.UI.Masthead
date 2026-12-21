// Runs the browser tests (S6.4): installs Chromium for Playwright if it is missing, then runs
// test/browser. They build a Docusaurus site three times, so they are not part of `npm test`.
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const node = process.execPath;
const run = (args, env) => execFileSync(node, args, { cwd: root, stdio: "inherit", env: { ...process.env, ...env } });

run([path.join(root, "node_modules", "playwright", "cli.js"), "install", "chromium"]);
run([path.join(root, "node_modules", "vitest", "vitest.mjs"), "run", "test/browser"], { MH_BROWSER: "1" });
