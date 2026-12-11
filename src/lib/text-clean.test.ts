import { describe, expect, it } from "vitest";
import { cleanText, CLEAN_DEFAULTS, type CleanOptions } from "./text-clean";

const only = (overrides: Partial<CleanOptions>): CleanOptions => ({
  trimLines: false,
  collapseSpaces: false,
  removeBlankLines: false,
  joinLines: false,
  normalizePunctuation: false,
  stripInvisible: false,
  tabsToSpaces: false,
  ...overrides,
});

describe("cleanText", () => {
  it("collapses runs of spaces", () => {
    expect(cleanText("a   b  c", only({ collapseSpaces: true }))).toBe("a b c");
  });

  it("trims every line but keeps the line structure", () => {
    expect(cleanText("  a  \n   b ", only({ trimLines: true }))).toBe("a\nb");
  });

  it("removes blank lines", () => {
    expect(cleanText("a\n\n\nb\n  \nc", only({ removeBlankLines: true }))).toBe("a\nb\nc");
  });

  it("joins lines into one paragraph", () => {
    expect(cleanText("one\n  two\r\nthree", only({ joinLines: true }))).toBe("one two three");
  });

  it("normalizes smart punctuation and non-breaking spaces", () => {
    expect(cleanText("“Hi” – it’s…\u00A0fine", only({ normalizePunctuation: true }))).toBe(
      '"Hi" - it\'s... fine',
    );
  });

  it("strips zero-width characters", () => {
    expect(cleanText("a\u200Bb\uFEFFc\u00ADd", only({ stripInvisible: true }))).toBe("abcd");
  });

  it("expands tabs", () => {
    expect(cleanText("a\tb", only({ tabsToSpaces: true }))).toBe("a  b");
  });

  it("applies the defaults as a sensible combo", () => {
    expect(cleanText("  hello   world \n\n  again  ")).toBe("hello world\nagain");
    expect(CLEAN_DEFAULTS.joinLines).toBe(false);
  });

  it("returns an empty string for whitespace-only input", () => {
    expect(cleanText("   \n\t  ")).toBe("");
  });
});
