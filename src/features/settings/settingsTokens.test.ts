import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const SETTINGS_DIR = __dirname;

function listFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    return statSync(path).isDirectory() ? listFiles(path) : [path];
  });
}

describe("Settings styling", () => {
  const sources = listFiles(SETTINGS_DIR).filter(
    (path) => path.endsWith(".module.css") || (path.endsWith(".tsx") && !path.endsWith(".test.tsx")),
  );

  it("finds the Settings style sources", () => {
    expect(sources.length).toBeGreaterThan(15);
  });

  it.each(sources)("%s uses page tokens, not control-room ones", (path) => {
    const text = readFileSync(path, "utf8");
    expect(text).not.toContain("--control-");
    expect(text).not.toContain("--shell-control");
    expect(text).not.toMatch(/var\(--font-/);
  });
});
