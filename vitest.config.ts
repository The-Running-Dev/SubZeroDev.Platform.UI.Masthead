import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const root = path.dirname(fileURLToPath(import.meta.url));
const matrix = process.env["REACT_MATRIX"];
const modules = matrix ? path.join(root, ".react-matrix", matrix, "node_modules") : undefined;

// With REACT_MATRIX set, `react` and `react-dom` (and their subpaths) resolve to that installed pair.
// react-dom finds its own `react` beside it, so each run sees one consistent pair.
export default defineConfig({
  resolve: {
    alias: modules
      ? [
          { find: /^react-dom(\/.*)?$/, replacement: `${modules}/react-dom$1` },
          { find: /^react(\/.*)?$/, replacement: `${modules}/react$1` },
        ]
      : [],
  },
  // test/browser needs Chromium (and builds a Docusaurus site); `npm run test:browser` sets MH_BROWSER.
  test: {
    include: ["test/**/*.test.{ts,tsx}"],
    // A browser test drives several whole pages; on a CI runner that can pass the 5 s default.
    testTimeout: process.env["MH_BROWSER"] ? 30_000 : 5_000,
    exclude: process.env["MH_BROWSER"] ? [] : ["test/browser/**", "node_modules/**"],
  },
});
