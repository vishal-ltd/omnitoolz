import { describe, expect, it } from "vitest";
import { insideEllipse, insideRoundedRect, rotatedSize } from "./transform-core";

describe("rotatedSize", () => {
  it("swaps dimensions for quarter turns", () => {
    expect(rotatedSize(800, 600, 90)).toEqual({ width: 600, height: 800 });
    expect(rotatedSize(800, 600, 270)).toEqual({ width: 600, height: 800 });
    expect(rotatedSize(800, 600, 180)).toEqual({ width: 800, height: 600 });
    expect(rotatedSize(800, 600, 0)).toEqual({ width: 800, height: 600 });
  });
});

describe("insideRoundedRect", () => {
  it("includes the center and excludes the sharp corners", () => {
    expect(insideRoundedRect(50, 50, 100, 100, 20)).toBe(true);
    expect(insideRoundedRect(0, 0, 100, 100, 20)).toBe(false);
    expect(insideRoundedRect(99, 99, 100, 100, 20)).toBe(false);
  });

  it("keeps the corner pixel once the radius is 0", () => {
    expect(insideRoundedRect(0, 0, 100, 100, 0)).toBe(true);
  });

  it("clamps the radius to half the short side", () => {
    // radius 500 on a 100×100 rect behaves like a 50px radius (a circle)
    expect(insideRoundedRect(5, 5, 100, 100, 500)).toBe(false);
    expect(insideRoundedRect(50, 0, 100, 100, 500)).toBe(true);
    expect(insideRoundedRect(50, 50, 100, 100, 500)).toBe(true);
  });

  it("rejects points outside the rectangle", () => {
    expect(insideRoundedRect(-1, 50, 100, 100, 10)).toBe(false);
    expect(insideRoundedRect(50, 100, 100, 100, 10)).toBe(false);
  });
});

describe("insideEllipse", () => {
  it("includes the center and excludes the corners", () => {
    expect(insideEllipse(50, 50, 100, 100)).toBe(true);
    expect(insideEllipse(1, 1, 100, 100)).toBe(false);
  });

  it("respects non-square aspect ratios", () => {
    expect(insideEllipse(99, 50, 200, 100)).toBe(true);
    expect(insideEllipse(150, 50, 200, 100)).toBe(true);
    expect(insideEllipse(150, 5, 200, 100)).toBe(false);
  });
});
