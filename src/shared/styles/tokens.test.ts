import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const tokensCss = readFileSync(join(__dirname, "tokens.css"), "utf8");

function blockFor(selector: string): string {
  const start = tokensCss.indexOf(`${selector} {`);
  expect(start, `${selector} block exists`).toBeGreaterThanOrEqual(0);
  return tokensCss.slice(start, tokensCss.indexOf("}", start));
}

describe("page tokens", () => {
  it("keeps Signal pages grey while the house data is stale", () => {
    const stale = blockFor('[data-theme="signal"][data-house-state="stale"]');
    expect(stale).toContain("--page-bg: var(--signal-grey);");
  });

  it("defines the tab and status tokens for both views", () => {
    for (const selector of ['[data-theme="signal"]', '[data-theme="control"]']) {
      const block = blockFor(selector);
      for (const token of ["--page-tab-bg", "--page-tab-active-bg", "--page-good", "--page-bad", "--page-chart-axis"]) {
        expect(block, `${selector} defines ${token}`).toContain(`${token}:`);
      }
    }
  });
});
