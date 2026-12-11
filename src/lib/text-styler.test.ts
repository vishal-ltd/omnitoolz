import { describe, expect, it } from "vitest";
import { fromRoman, smartQuotes, styledVariants, toRoman, toSlug } from "./text-styler";

describe("toSlug", () => {
  it("lowercases and strips accents", () => {
    expect(toSlug("Crème Brûlée")).toBe("creme-brulee");
    expect(toSlug("Über Café")).toBe("uber-cafe");
  });

  it("collapses spaces and punctuation into single dashes", () => {
    expect(toSlug("Hello,   World! -- Again")).toBe("hello-world-again");
    expect(toSlug("  leading and trailing  ")).toBe("leading-and-trailing");
  });

  it("returns an empty string for empty input", () => {
    expect(toSlug("")).toBe("");
    expect(toSlug("   ")).toBe("");
    expect(toSlug("!!!")).toBe("");
  });
});

describe("Roman numerals", () => {
  it.each([
    [1, "I"],
    [4, "IV"],
    [9, "IX"],
    [14, "XIV"],
    [40, "XL"],
    [1990, "MCMXC"],
    [2026, "MMXXVI"],
    [3999, "MMMCMXCIX"],
  ])("round trips %i ↔ %s", (value, numeral) => {
    expect(toRoman(value)).toBe(numeral);
    expect(fromRoman(numeral)).toBe(value);
  });

  it("throws outside 1..3999", () => {
    expect(() => toRoman(0)).toThrow();
    expect(() => toRoman(4000)).toThrow();
    expect(() => toRoman(1.5)).toThrow();
    expect(() => toRoman(Number.NaN)).toThrow();
  });

  it("returns null for invalid numerals", () => {
    expect(fromRoman("IIII")).toBeNull();
    expect(fromRoman("ABC")).toBeNull();
    expect(fromRoman("")).toBeNull();
    expect(fromRoman("MMMM")).toBeNull();
    expect(fromRoman("IIX")).toBeNull();
  });
});

describe("smartQuotes", () => {
  it("curls opening and closing double quotes", () => {
    expect(smartQuotes('He said "hello" loudly.')).toBe("He said “hello” loudly.");
  });

  it("curls opening and closing single quotes", () => {
    expect(smartQuotes("She said 'hi' twice.")).toBe("She said ‘hi’ twice.");
  });

  it("keeps apostrophes in contractions and possessives", () => {
    expect(smartQuotes("It's fine, isn't it? Don't stop.")).toBe("It’s fine, isn’t it? Don’t stop.");
    expect(smartQuotes("the dogs' bowls")).toBe("the dogs’ bowls");
  });

  it("uses an apostrophe before a decade", () => {
    expect(smartQuotes("'90s music")).toBe("’90s music");
  });
});

describe("styledVariants", () => {
  it("lists every style with a label", () => {
    expect(styledVariants("Ab1").map((variant) => variant.label)).toEqual([
      "Bold",
      "Italic",
      "Bold italic",
      "Monospace",
      "Small caps",
      "Bubble",
      "Upside down",
      "Strikethrough",
      "Fullwidth",
      "Sans-serif bold",
    ]);
  });

  it("maps bold letters and digits", () => {
    const bold = styledVariants("Ab1").find((variant) => variant.id === "bold");
    expect(bold?.value).toBe("𝐀𝐛𝟏");
  });

  it("leaves unsupported characters unchanged", () => {
    const bold = styledVariants("a😀é").find((variant) => variant.id === "bold");
    expect(bold?.value).toBe("𝐚😀é");
  });

  it("reverses the text for upside down", () => {
    const flipped = styledVariants("abc").find((variant) => variant.id === "upside-down");
    expect(flipped?.value).toBe("ɔqɐ");
  });

  it("maps small caps and bubble text", () => {
    const smallCaps = styledVariants("ab").find((variant) => variant.id === "small-caps");
    const bubble = styledVariants("Ab1").find((variant) => variant.id === "bubble");
    expect(smallCaps?.value).toBe("ᴀʙ");
    expect(bubble?.value).toBe("Ⓐⓑ①");
  });
});
