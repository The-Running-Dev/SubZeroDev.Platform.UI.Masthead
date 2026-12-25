// Runs the suite against the root React (19.2.0), then the React tests against the other pairs the
// contract names (S5.1, S5.5); see react-matrix.mjs.
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { extra, installMatrix } from "./react-matrix.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const run = (cmd, args, options) => execFileSync(cmd, args, { stdio: "inherit", ...options });

installMatrix(root);
const vitest = [path.join(root, "node_modules", "vitest", "vitest.mjs"), "run"];
run(process.execPath, vitest, { cwd: root });
for (const version of extra) {
  console.log(`\nReact ${version}`);
  run(process.execPath, [...vitest, "test/react"], { cwd: root, env: { ...process.env, REACT_MATRIX: version } });
}
