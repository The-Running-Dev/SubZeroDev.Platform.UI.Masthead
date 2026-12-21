// Runs the suite against the root React (19.2.0), then the React tests against the other pairs the
// contract names (S5.1, S5.5): 18.2.0, and 19.1.1 (the Journal's resolved pair).
// The extra pairs are installed under .react-matrix/<version>/ (git-ignored) and aliased in by vitest.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const win = process.platform === "win32";
const run = (cmd, args, options) => execFileSync(cmd, args, { stdio: "inherit", shell: win, ...options });
const extra = ["18.2.0", "19.1.1"];

for (const version of extra) {
  const dir = path.join(root, ".react-matrix", version);
  if (existsSync(path.join(dir, "node_modules", "react-dom"))) continue;
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: `react-${version}`, private: true }));
  run(win ? "npm.cmd" : "npm", ["install", "--no-audit", "--no-fund", `react@${version}`, `react-dom@${version}`], { cwd: dir });
}

const vitest = [path.join(root, "node_modules", "vitest", "vitest.mjs"), "run"];
run(process.execPath, vitest, { cwd: root, shell: false });
for (const version of extra) {
  console.log(`\nReact ${version}`);
  run(process.execPath, [...vitest, "test/react"], { cwd: root, shell: false, env: { ...process.env, REACT_MATRIX: version } });
}
