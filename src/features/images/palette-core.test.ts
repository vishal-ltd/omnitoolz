import { describe, expect, it } from "vitest";
import { averageColor, extractPalette, hasTransparency } from "./palette-core";

function pixels(entries: number[][]): Uint8ClampedArray {
  return Uint8ClampedArray.from(entries.flat());
}

describe("averageColor", () => {
  it("averages visible pixels", () => {
    const data = pixels([
      [255, 0, 0, 255],
      [0, 0, 255, 255],
    ]);
    expect(averageColor(data).hex).toBe("#800080");
  });

  it("ignores transparent pixels and handles empty input", () => {
    const data = pixels([
      [255, 255, 255, 0],
      [0, 0, 0, 255],
    ]);
    expect(averageColor(data).hex).toBe("#000000");
    expect(averageColor(pixels([[1, 2, 3, 0]]))).toEqual({ hex: "#000000", rgb: [0, 0, 0] });
  });
});

describe("hasTransparency", () => {
  it("detects any alpha below 255", () => {
    expect(hasTransparency(pixels([[0, 0, 0, 255]]))).toBe(false);
    expect(hasTransparency(pixels([[0, 0, 0, 254]]))).toBe(true);
  });
});

describe("extractPalette", () => {
  it("orders colors by frequency and reports shares", () => {
    const data = pixels([
      [255, 0, 0, 255],
      [255, 0, 0, 255],
      [0, 0, 255, 255],
      [0, 0, 0, 0],
    ]);
    const palette = extractPalette(data, 8);
    expect(palette).toHaveLength(2);
    expect(palette[0].hex).toBe("#ff0000");
    expect(palette[0].share).toBeCloseTo(2 / 3, 6);
    expect(palette[1].hex).toBe("#0000ff");
  });

  it("caps the number of colors and handles an empty image", () => {
    const data = pixels(Array.from({ length: 10 }, (_, index) => [index * 20, 0, 0, 255]));
    expect(extractPalette(data, 3)).toHaveLength(3);
    expect(extractPalette(pixels([[0, 0, 0, 0]]))).toEqual([]);
  });
});
