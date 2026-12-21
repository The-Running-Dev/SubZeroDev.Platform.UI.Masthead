import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ID = /\bS\d+\.\d+\b/g;

/** Criteria no test in this repository can run, each with where it is checked instead. */
const elsewhere: Record<string, string> = {
  "S1.5": "CI: .github/workflows/package.yml runs typecheck, test and test:browser on every pull request",
  "S7.4": "the Journal's own adoption slice",
  "S7.5": "the Portfolio's own adoption slice",
  "S7.6": "SubZeroDev.com's S23",
};

const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(path.join(dir, e.name)) : /\.test\.tsx?$/.test(e.name) ? [path.join(dir, e.name)] : [],
  );

describe("every acceptance criterion in design/30-slices.md is named by a test or accounted for", () => {
  const spec = readFileSync(path.join(root, "design", "30-slices.md"), "utf8");
  const ids = [...new Set([...spec.matchAll(/^- (S\d+\.\d+)\b/gm)].map((m) => m[1]!))];
  const tested = new Set(files(path.join(root, "test")).filter((f) => !f.endsWith("traceability.test.ts")).flatMap((f) => readFileSync(f, "utf8").match(ID) ?? []));

  it("finds the criteria", () => expect(ids.length).toBeGreaterThan(45));
  it.each(ids)("%s", (id) => {
    expect(tested.has(id) || id in elsewhere, `${id} has no test and is not listed as checked elsewhere`).toBe(true);
  });
  it("lists nothing as elsewhere that a test already names", () => {
    expect(Object.keys(elsewhere).filter((id) => tested.has(id) && id !== "S1.5")).toEqual([]);
  });
});
