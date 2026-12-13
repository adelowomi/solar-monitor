import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const SIGNAL_RED = "#ff5a3c";
const AA_NORMAL_TEXT = 4.5;
const SRGB_CUTOFF = 0.03928;

function luminance(hex: string): number {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= SRGB_CUTOFF ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrastRatio(first: string, second: string): number {
  const [lighter = 0, darker = 0] = [luminance(first), luminance(second)].sort((left, right) => right - left);
  return (lighter + 0.05) / (darker + 0.05);
}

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

  it("separates the Signal chart series by ink strength", () => {
    const block = blockFor('[data-theme="signal"]');
    const strengths = ["solar", "battery", "grid"].map(
      (series) => new RegExp(`--page-chart-${series}:\\s*color-mix\\(in srgb, var\\(--page-ink\\) (\\d+)%`).exec(block)?.[1],
    );
    expect(strengths).toEqual(["75", "40", "18"]);
  });

  it("keeps muted text at AA contrast on the bare red background", () => {
    // battery_shed and fault share one rule, so the fault selector reaches that block.
    const selector = '[data-theme="signal"][data-house-state="fault"]';
    const muted = /--page-muted:\s*(#[0-9a-f]{6});/i.exec(blockFor(selector))?.[1];
    expect(muted, `${selector} sets a solid muted colour`).toBeDefined();
    expect(contrastRatio(muted ?? "", SIGNAL_RED)).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
  });

  it("keeps danger and error text at AA on the red state's card and cell", () => {
    // Card: 55% white over the red. Cell: 6% black over that card (rgba(0,0,0,.06)).
    const card = "#ffb5a7";
    const cell = "#f0aa9d";
    const block = blockFor('[data-theme="signal"][data-house-state="fault"]');
    for (const token of ["--page-danger-ink", "--page-bad"]) {
      const ink = new RegExp(`${token}:\\s*(#[0-9a-f]{6});`, "i").exec(block)?.[1];
      expect(ink, `red state sets a solid ${token}`).toBeDefined();
      expect(contrastRatio(ink ?? "", card), `${token} on card`).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
      expect(contrastRatio(ink ?? "", cell), `${token} on cell`).toBeGreaterThanOrEqual(AA_NORMAL_TEXT);
    }
  });
});
