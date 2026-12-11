import { describe, expect, it } from "vitest";
import { computeCodeImageLayout, wrapCodeLines, type CodeImageOptions } from "./code-image";

const BASE: CodeImageOptions = {
  fontSize: 14,
  padding: 16,
  lineNumbers: false,
  windowChrome: false,
};

describe("wrapCodeLines", () => {
  it("keeps short lines and existing line breaks", () => {
    expect(wrapCodeLines("const a = 1;\nconst b = 2;", 40)).toEqual([
      "const a = 1;",
      "const b = 2;",
    ]);
  });

  it("hard-wraps long lines by character count", () => {
    expect(wrapCodeLines("abcdefghij", 4)).toEqual(["abcd", "efgh", "ij"]);
    expect(wrapCodeLines("abcdefgh", 4)).toEqual(["abcd", "efgh"]);
  });

  it("wraps every line independently", () => {
    expect(wrapCodeLines("short\n123456789", 5)).toEqual(["short", "12345", "6789"]);
  });

  it("normalizes CRLF and expands tabs to two spaces", () => {
    expect(wrapCodeLines("a\r\n\tb", 10)).toEqual(["a", "  b"]);
    expect(wrapCodeLines("\tx", 10)).toEqual(["  x"]);
  });

  it("clamps the limit to at least one character", () => {
    expect(wrapCodeLines("abc", 0)).toEqual(["a", "b", "c"]);
    expect(wrapCodeLines("abc", -4)).toEqual(["a", "b", "c"]);
  });

  it("returns one empty line for empty input and keeps a trailing newline", () => {
    expect(wrapCodeLines("", 10)).toEqual([""]);
    expect(wrapCodeLines("a\n", 10)).toEqual(["a", ""]);
  });
});

describe("computeCodeImageLayout", () => {
  const code = "export const answer = 42;\nconsole.log(answer);";

  it("uses the wrapped lines and whole-pixel dimensions", () => {
    const layout = computeCodeImageLayout(code, BASE, 20);
    expect(layout.lines).toEqual(wrapCodeLines(code, 20));
    expect(Number.isInteger(layout.width)).toBe(true);
    expect(Number.isInteger(layout.height)).toBe(true);
    expect(layout.width).toBeGreaterThan(0);
    expect(layout.height).toBeGreaterThan(0);
  });

  it("grows by exactly twice the padding delta", () => {
    const small = computeCodeImageLayout(code, { ...BASE, padding: 16 });
    const large = computeCodeImageLayout(code, { ...BASE, padding: 24 });
    expect(large.width - small.width).toBe(16);
    expect(large.height - small.height).toBe(16);
  });

  it("adds a gutter and shifts the code column for line numbers", () => {
    const plain = computeCodeImageLayout(code, BASE);
    const numbered = computeCodeImageLayout(code, { ...BASE, lineNumbers: true });
    expect(numbered.gutterWidth).toBeGreaterThan(0);
    expect(numbered.width - plain.width).toBe(numbered.gutterWidth);
    expect(numbered.codeX - plain.codeX).toBe(numbered.gutterWidth);
    expect(numbered.height).toBe(plain.height);
  });

  it("widens the gutter as line numbers gain digits", () => {
    const nine = computeCodeImageLayout(Array.from({ length: 9 }, () => "x").join("\n"), {
      ...BASE,
      lineNumbers: true,
    });
    const many = computeCodeImageLayout(Array.from({ length: 120 }, () => "x").join("\n"), {
      ...BASE,
      lineNumbers: true,
    });
    expect(many.gutterWidth).toBeGreaterThan(nine.gutterWidth);
  });

  it("adds a title bar for window chrome and pushes the code down", () => {
    const plain = computeCodeImageLayout(code, BASE);
    const chrome = computeCodeImageLayout(code, { ...BASE, windowChrome: true });
    expect(chrome.chromeHeight).toBeGreaterThan(0);
    expect(chrome.height - plain.height).toBe(chrome.chromeHeight);
    expect(chrome.codeY - plain.codeY).toBe(chrome.chromeHeight);
    expect(chrome.width).toBe(plain.width);
  });

  it("scales metrics and canvas with the font size", () => {
    const small = computeCodeImageLayout(code, { ...BASE, fontSize: 10 });
    const large = computeCodeImageLayout(code, { ...BASE, fontSize: 24 });
    expect(large.charWidth).toBeGreaterThan(small.charWidth);
    expect(large.lineHeight).toBeGreaterThan(small.lineHeight);
    expect(large.width).toBeGreaterThan(small.width);
    expect(large.height).toBeGreaterThan(small.height);
  });

  it("gets taller when long lines wrap into more lines", () => {
    const short = computeCodeImageLayout("x", BASE, 20);
    const long = computeCodeImageLayout("x".repeat(60), BASE, 20);
    expect(long.lines).toHaveLength(3);
    expect(long.height).toBeGreaterThan(short.height);
  });

  it("clamps out-of-range options", () => {
    const tiny = computeCodeImageLayout(code, { ...BASE, fontSize: 1, padding: -5 });
    expect(tiny.fontSize).toBe(8);
    expect(tiny.padding).toBe(0);
    const huge = computeCodeImageLayout(code, { ...BASE, fontSize: 999, padding: 999 });
    expect(huge.fontSize).toBe(48);
    expect(huge.padding).toBe(96);
  });
});
