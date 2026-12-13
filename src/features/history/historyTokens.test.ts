import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const HISTORY_DIR = __dirname;

function listFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    return statSync(path).isDirectory() ? listFiles(path) : [path];
  });
}

describe("History styling", () => {
  const sources = listFiles(HISTORY_DIR).filter(
    (path) => path.endsWith(".module.css") || path.endsWith("chartStyle.ts") || /sections\/[^/]+\.tsx$/.test(path),
  );

  it("finds the History style sources", () => {
    expect(sources.length).toBeGreaterThan(10);
  });

  it.each(sources)("%s uses page tokens, not control-room ones", (path) => {
    const text = readFileSync(path, "utf8");
    expect(text).not.toContain("--control-");
    expect(text).not.toContain("--shell-control");
    expect(text).not.toMatch(/var\(--font-/);
  });
});
