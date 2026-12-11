import { describe, expect, it } from "vitest";
import {
  applyFilter,
  DEFAULT_FILTER_SETTINGS,
  hexToRgb,
  type FilterSettings,
  type PixelBuffer,
} from "./filter-core";

function makeBuffer(pixels: number[][], width = pixels.length, height = 1): PixelBuffer {
  const data = new Uint8ClampedArray(width * height * 4);
  pixels.forEach((rgba, index) => data.set(rgba, index * 4));
  return { data, width, height };
}

function settings(overrides: Partial<FilterSettings>): FilterSettings {
  return { ...DEFAULT_FILTER_SETTINGS, ...overrides };
}

function rgba(buffer: PixelBuffer, index: number): number[] {
  return Array.from(buffer.data.slice(index * 4, index * 4 + 4));
}

describe("hexToRgb", () => {
  it("parses short and full hex colors", () => {
    expect(hexToRgb("#fff")).toEqual([255, 255, 255]);
    expect(hexToRgb("#6d5ef0")).toEqual([109, 94, 240]);
    expect(hexToRgb("6d5ef0")).toEqual([109, 94, 240]);
  });

  it("falls back to black for invalid input", () => {
    expect(hexToRgb("nope")).toEqual([0, 0, 0]);
  });
});

describe("applyFilter", () => {
  it("turns color into luminance grayscale", () => {
    const buffer = makeBuffer([[255, 0, 0, 255]]);
    applyFilter(buffer, settings({ id: "grayscale" }));
    // 0.299 * 255 = 76.245, rounded by the clamped array
    expect(rgba(buffer, 0)).toEqual([76, 76, 76, 255]);
  });

  it("inverts channels but keeps alpha", () => {
    const buffer = makeBuffer([[10, 20, 30, 128]]);
    applyFilter(buffer, settings({ id: "invert" }));
    expect(rgba(buffer, 0)).toEqual([245, 235, 225, 128]);
  });

  it("thresholds at the chosen level", () => {
    const buffer = makeBuffer([
      [0, 0, 0, 255],
      [255, 255, 255, 255],
    ]);
    applyFilter(buffer, settings({ id: "threshold", level: 128 }));
    expect(rgba(buffer, 0)[0]).toBe(0);
    expect(rgba(buffer, 1)[0]).toBe(255);
  });

  it("posterizes to the requested number of levels", () => {
    const buffer = makeBuffer([
      [100, 100, 100, 255],
      [200, 200, 200, 255],
    ]);
    applyFilter(buffer, settings({ id: "posterize", levels: 2 }));
    expect(rgba(buffer, 0)[0]).toBe(0);
    expect(rgba(buffer, 1)[0]).toBe(255);
  });

  it("maps duotone endpoints between the two colors", () => {
    const buffer = makeBuffer([
      [0, 0, 0, 255],
      [255, 255, 255, 255],
    ]);
    applyFilter(buffer, settings({ id: "duotone", dark: "#000000", light: "#ffffff" }));
    expect(rgba(buffer, 0).slice(0, 3)).toEqual([0, 0, 0]);
    expect(rgba(buffer, 1).slice(0, 3)).toEqual([255, 255, 255]);
  });

  it("leaves colors untouched at 0° hue and round-trips at 360°", () => {
    const source = [[120, 80, 200, 255]];
    const zero = makeBuffer(source);
    applyFilter(zero, settings({ id: "hue", hue: 0 }));
    expect(rgba(zero, 0).slice(0, 3)).toEqual([120, 80, 200]);

    const full = makeBuffer(source);
    applyFilter(full, settings({ id: "hue", hue: 360 }));
    const [r, g, b] = rgba(full, 0);
    expect(r).toBeCloseTo(120, 0);
    expect(g).toBeCloseTo(80, 0);
    expect(b).toBeCloseTo(200, 0);
  });

  it("blurs a single bright pixel outward without resizing", () => {
    const buffer = makeBuffer(
      [
        [255, 255, 255, 255],
        [0, 0, 0, 255],
        [0, 0, 0, 255],
      ],
      3,
      1,
    );
    applyFilter(buffer, settings({ id: "blur", radius: 1 }));
    expect(buffer.width).toBe(3);
    expect(buffer.height).toBe(1);
    const center = rgba(buffer, 1)[0];
    expect(center).toBeGreaterThan(0);
    expect(center).toBeLessThan(255);
    expect(rgba(buffer, 0)[3]).toBe(255);
  });

  it("averages each pixelate block", () => {
    const buffer = makeBuffer(
      [
        [0, 0, 0, 255],
        [0, 0, 0, 255],
        [255, 255, 255, 255],
        [255, 255, 255, 255],
      ],
      2,
      2,
    );
    applyFilter(buffer, settings({ id: "pixelate", radius: 2 }));
    for (let index = 0; index < 4; index++) {
      expect(rgba(buffer, index)[0]).toBe(128);
    }
  });

  it("renders halftone as pure black and white dots", () => {
    const buffer = makeBuffer(
      Array.from({ length: 16 }, () => [90, 90, 90, 255]),
      4,
      4,
    );
    applyFilter(buffer, settings({ id: "halftone", radius: 4 }));
    for (let index = 0; index < 16; index++) {
      expect([0, 255]).toContain(rgba(buffer, index)[0]);
    }
  });

  it("produces deterministic grain", () => {
    const source = Array.from({ length: 8 }, () => [100, 100, 100, 255]);
    const first = makeBuffer(source);
    const second = makeBuffer(source);
    applyFilter(first, settings({ id: "grain", strength: 0.5 }));
    applyFilter(second, settings({ id: "grain", strength: 0.5 }));
    expect(Array.from(first.data)).toEqual(Array.from(second.data));
  });
});
