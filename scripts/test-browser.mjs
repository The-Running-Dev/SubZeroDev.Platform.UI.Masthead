// Runs the browser tests (S6.4): installs Chromium for Playwright if it is missing, then runs
// test/browser. They need a browser and build a Docusaurus site three times, so they are not part of
// `npm test`. The hydration test (S5.4) then runs again against the other React pairs (S5.5).
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { extra, installMatrix } from "./react-matrix.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const node = process.execPath;
const run = (args, env) => execFileSync(node, args, { cwd: root, stdio: "inherit", env: { ...process.env, ...env } });

run([path.join(root, "node_modules", "playwright", "cli.js"), "install", "chromium"]);
const vitest = [path.join(root, "node_modules", "vitest", "vitest.mjs"), "run"];
run([...vitest, "test/browser"], { MH_BROWSER: "1" });
installMatrix(root);
for (const version of extra) {
  console.log(`\nReact ${version}`);
  run([...vitest, "test/browser/hydration.test.ts"], { MH_BROWSER: "1", REACT_MATRIX: version });
}
