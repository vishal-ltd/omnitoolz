import { describe, expect, it } from "vitest";
import { LINE_DEFAULTS, processLines, type LineOptions } from "./line-tools";

const withOptions = (overrides: Partial<LineOptions>): LineOptions => ({
  ...LINE_DEFAULTS,
  ...overrides,
});

describe("processLines", () => {
  it("sorts ascending and descending", () => {
    expect(processLines("banana\napple\ncherry", withOptions({ action: "sort-asc" }))).toBe(
      "apple\nbanana\ncherry",
    );
    expect(processLines("banana\napple\ncherry", withOptions({ action: "sort-desc" }))).toBe(
      "cherry\nbanana\napple",
    );
  });

  it("sorts by length, breaking ties alphabetically", () => {
    expect(processLines("ccc\na\nbb\nb", withOptions({ action: "sort-length" }))).toBe(
      "a\nb\nbb\nccc",
    );
  });

  it("reverses lines", () => {
    expect(processLines("one\ntwo\nthree", withOptions({ action: "reverse" }))).toBe(
      "three\ntwo\none",
    );
  });

  it("dedupes while keeping the first occurrence", () => {
    expect(processLines("b\na\nb\nc\na", withOptions({ unique: true }))).toBe("b\na\nc");
  });

  it("drops empty lines and trims", () => {
    expect(
      processLines("  a  \n\n b \n", withOptions({ trim: true, removeEmpty: true })),
    ).toBe("a\nb");
  });

  it("numbers lines after every other operation", () => {
    expect(processLines("b\na", withOptions({ action: "sort-asc", numberLines: true }))).toBe(
      "1. a\n2. b",
    );
  });

  it("shuffles deterministically with an injected random source", () => {
    expect(
      processLines("a\nb\nc", withOptions({ action: "shuffle" }), () => 0),
    ).toBe("b\nc\na");
  });

  it("leaves input untouched with default options", () => {
    expect(processLines("keep  \n as-is ")).toBe("keep  \n as-is ");
  });
});
