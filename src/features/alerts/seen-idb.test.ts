import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// The service worker cannot import bundled code, so it inlines its own copy of
// the dedupe store. If these constants ever drift, a push and its replayed SSE
// twin would both alarm — the exact thing this store exists to prevent.
describe("seen store duplication", () => {
  const read = (relativePath: string) => readFileSync(resolve(__dirname, relativePath), "utf8");

  it("uses the same database name, version and store in both copies", () => {
    const library = read("./seen-idb.ts");
    const worker = read("../../../public/sw.js");

    const pick = (source: string, pattern: RegExp) => pattern.exec(source)?.[1];
    expect(pick(worker, /DB_NAME = "([^"]+)"/)).toBe(pick(library, /DB_NAME = "([^"]+)"/));
    expect(pick(worker, /STORE = "([^"]+)"/)).toBe(pick(library, /STORE = "([^"]+)"/));
    expect(pick(worker, /indexedDB\.open\([^,]+,\s*(\d+)\)/)).toBe(
      pick(library, /indexedDB\.open\([^,]+,\s*(\d+)\)/)
    );
    expect(pick(worker, /MAX_AGE_MS = ([0-9_ *]+);/)?.replace(/\s/g, "")).toBe(
      pick(library, /MAX_AGE_MS = ([0-9_ *]+);/)?.replace(/\s/g, "")
    );
  });
});
