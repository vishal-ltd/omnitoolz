import { describe, expect, it } from "vitest";
import { comparePixels, differenceImage } from "./compare-core";

const pixels = (...entries: number[][]): Uint8ClampedArray =>
  Uint8ClampedArray.from(entries.flat());

describe("comparePixels", () => {
  it("reports identical buffers as unchanged", () => {
    const data = pixels([10, 20, 30, 255], [40, 50, 60, 255]);
    const stats = comparePixels(data, Uint8ClampedArray.from(data));
    expect(stats).toEqual({
      pixels: 2,
      changedPixels: 0,
      changedShare: 0,
      meanDelta: 0,
      maxDelta: 0,
    });
  });

  it("counts changed pixels and averages channel deltas", () => {
    const a = pixels([0, 0, 0, 255], [10, 20, 30, 255]);
    const b = pixels([0, 0, 0, 255], [13, 20, 30, 255]);
    const stats = comparePixels(a, b);
    expect(stats.pixels).toBe(2);
    expect(stats.changedPixels).toBe(1);
    expect(stats.changedShare).toBeCloseTo(0.5, 6);
    // One channel moved by 3 over 2 pixels × 4 channels.
    expect(stats.meanDelta).toBeCloseTo(3 / 8, 6);
    expect(stats.maxDelta).toBe(3);
  });

  it("respects the threshold", () => {
    const a = pixels([0, 0, 0, 255]);
    const b = pixels([3, 0, 0, 255]);
    expect(comparePixels(a, b, 3).changedPixels).toBe(0);
    expect(comparePixels(a, b, 2).changedPixels).toBe(1);
    expect(comparePixels(a, b, -5).changedPixels).toBe(1);
  });

  it("uses the largest channel delta and counts alpha changes", () => {
    const stats = comparePixels(
      pixels([255, 0, 0, 255]),
      pixels([0, 0, 255, 0]),
    );
    expect(stats.maxDelta).toBe(255);
    expect(stats.meanDelta).toBeCloseTo((255 + 0 + 255 + 255) / 4, 6);
    expect(stats.changedPixels).toBe(1);
  });

  it("handles empty and mismatched buffers", () => {
    expect(comparePixels(new Uint8ClampedArray(), new Uint8ClampedArray())).toEqual({
      pixels: 0,
      changedPixels: 0,
      changedShare: 0,
      meanDelta: 0,
      maxDelta: 0,
    });
    const stats = comparePixels(pixels([1, 2, 3, 255], [9, 9, 9, 255]), pixels([1, 2, 3, 255]));
    expect(stats.pixels).toBe(1);
    expect(stats.changedPixels).toBe(0);
    // A trailing partial pixel is ignored, never half-compared.
    expect(comparePixels(new Uint8ClampedArray([1, 2]), new Uint8ClampedArray([1, 2])).pixels).toBe(0);
  });
});

describe("differenceImage", () => {
  it("returns the absolute channel delta as an opaque image", () => {
    const diff = differenceImage(pixels([10, 20, 30, 255]), pixels([12, 16, 30, 0]));
    expect(Array.from(diff)).toEqual([2, 4, 0, 255]);
  });

  it("amplifies and clamps to the byte range", () => {
    const diff = differenceImage(pixels([10, 20, 30, 255]), pixels([12, 16, 30, 255]), 2);
    expect(Array.from(diff)).toEqual([4, 8, 0, 255]);
    const saturated = differenceImage(pixels([0, 0, 0, 255]), pixels([200, 200, 200, 255]), 4);
    expect(Array.from(saturated)).toEqual([255, 255, 255, 255]);
  });

  it("keeps only whole compared pixels and treats a bad amplify as 1", () => {
    const diff = differenceImage(pixels([5, 5, 5, 255], [9, 9, 9, 255]), pixels([7, 7, 7, 255]));
    expect(diff.length).toBe(4);
    expect(Array.from(diff)).toEqual([2, 2, 2, 255]);
    expect(Array.from(differenceImage(pixels([1, 1, 1, 255]), pixels([2, 2, 2, 255]), Number.NaN)))
      .toEqual([1, 1, 1, 255]);
  });
});
