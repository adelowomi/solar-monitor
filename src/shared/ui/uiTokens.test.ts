import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// No exemptions: SegmentedControl only reads view-neutral --segmented-* and --shell-control-* tokens.
const sources = readdirSync(__dirname)
  .filter((name) => name.endsWith(".module.css"))
  .map((name) => join(__dirname, name));

describe("shared UI styling", () => {
  it("finds the shared style sources", () => {
    expect(sources.length).toBeGreaterThan(1);
  });

  it.each(sources)("%s follows the chosen view, not the control room", (path) => {
    const text = readFileSync(path, "utf8");
    expect(text).not.toContain("--control-");
    expect(text).not.toContain("--font-mono");
  });
});
