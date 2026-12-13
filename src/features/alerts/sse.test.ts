import { describe, it, expect } from "vitest";
import { SseParser } from "./sse";

describe("SseParser", () => {
  it("parses a complete frame", () => {
    const parser = new SseParser();
    const frames = parser.push("id: 1\nevent: grid_lost\ndata: {\"a\":1}\n\n");
    expect(frames).toHaveLength(1);
    expect(frames[0]).toEqual({ id: "1", event: "grid_lost", data: '{"a":1}' });
  });

  it("buffers a frame split across chunks", () => {
    const parser = new SseParser();
    expect(parser.push("id: 1\nevent: grid")).toHaveLength(0);
    expect(parser.push("_lost\ndata: {}\n\n")).toEqual([
      { id: "1", event: "grid_lost", data: "{}" },
    ]);
  });

  it("returns multiple frames from one chunk", () => {
    const parser = new SseParser();
    const frames = parser.push("data: a\n\ndata: b\n\n");
    expect(frames.map((frame) => frame.data)).toEqual(["a", "b"]);
  });

  it("ignores heartbeat comments", () => {
    const parser = new SseParser();
    expect(parser.push(": hb\n\n")).toHaveLength(0);
  });

  it("tolerates CRLF line endings", () => {
    const parser = new SseParser();
    expect(parser.push("id: 1\r\ndata: x\r\n\r\n")).toEqual([
      { id: "1", event: undefined, data: "x" },
    ]);
  });

  it("joins multi-line data with newlines per the SSE spec", () => {
    const parser = new SseParser();
    expect(parser.push("data: one\ndata: two\n\n")[0]?.data).toBe("one\ntwo");
  });

  it("handles a CRLF terminator split across chunks", () => {
    const parser = new SseParser();
    expect(parser.push("data: x\r")).toHaveLength(0);
    expect(parser.push("\n\r\n")).toEqual([{ id: undefined, event: undefined, data: "x" }]);
  });
});
