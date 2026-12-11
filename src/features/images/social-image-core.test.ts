import { describe, expect, it } from "vitest";
import { fitFontSize, SOCIAL_PRESETS, wrapText } from "./social-image-core";

/** Every character is 10px wide, so maxWidth 30 means three characters. */
const charWidth = (candidate: string) => candidate.length * 10;

describe("SOCIAL_PRESETS", () => {
  it("has unique ids", () => {
    const ids = SOCIAL_PRESETS.map((preset) => preset.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("uses positive dimensions", () => {
    for (const preset of SOCIAL_PRESETS) {
      expect(preset.width).toBeGreaterThan(0);
      expect(preset.height).toBeGreaterThan(0);
    }
  });

  it("includes the square Instagram post size", () => {
    expect(
      SOCIAL_PRESETS.some((preset) => preset.width === 1080 && preset.height === 1080),
    ).toBe(true);
  });
});

describe("wrapText", () => {
  it("wraps on word boundaries", () => {
    expect(wrapText("the quick brown fox", 90, charWidth)).toEqual([
      "the quick",
      "brown fox",
    ]);
  });

  it("preserves explicit newlines, including blank lines", () => {
    expect(wrapText("hello\nworld", 100, charWidth)).toEqual(["hello", "world"]);
    expect(wrapText("a\n\nb", 100, charWidth)).toEqual(["a", "", "b"]);
  });

  it("hard-breaks a word wider than the line", () => {
    expect(wrapText("abcdefghij", 30, charWidth)).toEqual(["abc", "def", "ghi", "j"]);
  });

  it("returns no lines for empty text", () => {
    expect(wrapText("", 100, charWidth)).toEqual([]);
  });
});

describe("fitFontSize", () => {
  const measureFor = (text: string) => (size: number) => ({
    width: text.length * size * 0.6,
    height: size,
  });

  it("returns the start size when the text already fits", () => {
    expect(fitFontSize("hi", 1000, 1000, measureFor("hi"), 40, 10)).toBe(40);
  });

  it("shrinks until the text fits", () => {
    // 5 chars × 0.6 × size ≤ 100 → size ≤ 33; the height cap of 50 is looser.
    expect(fitFontSize("hello", 100, 50, measureFor("hello"), 40, 10)).toBe(33);
  });

  it("never goes below the minimum size", () => {
    expect(fitFontSize("hello", 1, 1, measureFor("hello"), 40, 12)).toBe(12);
  });

  it("keeps the start size for empty text", () => {
    expect(fitFontSize("", 100, 100, () => ({ width: 999, height: 999 }), 40, 10)).toBe(40);
  });
});
