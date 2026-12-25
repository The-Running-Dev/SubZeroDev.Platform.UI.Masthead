// The extra React pairs the contract names beside the root 19.2.0 (S5.5): 18.2.0, and 19.1.1 (the
// Journal's resolved pair). Each is installed under .react-matrix/<version>/ (git-ignored) and
// aliased in by vitest.config.ts when REACT_MATRIX names it.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

export const extra = ["18.2.0", "19.1.1"];

export function installMatrix(root) {
  const win = process.platform === "win32";
  for (const version of extra) {
    const dir = path.join(root, ".react-matrix", version);
    if (existsSync(path.join(dir, "node_modules", "react-dom"))) continue;
    mkdirSync(dir, { recursive: true });
    writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: `react-${version}`, private: true }));
    execFileSync(win ? "npm.cmd" : "npm", ["install", "--no-audit", "--no-fund", `react@${version}`, `react-dom@${version}`], {
      cwd: dir,
      stdio: "inherit",
      shell: win,
    });
  }
}
