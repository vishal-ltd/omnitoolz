import { describe, expect, it } from "vitest";
import { gridDimensions, scaleToFit, splitCells, stitchDimensions } from "./layout-core";

describe("stitchDimensions", () => {
  it("returns the image size for a single image regardless of direction and gap", () => {
    const size = { width: 120, height: 80 };
    expect(stitchDimensions([size], "vertical", 16)).toEqual(size);
    expect(stitchDimensions([size], "horizontal", 16)).toEqual(size);
  });

  it("stacks vertically: widest width, summed heights plus gaps", () => {
    const sizes = [
      { width: 100, height: 50 },
      { width: 120, height: 30 },
      { width: 80, height: 40 },
    ];
    expect(stitchDimensions(sizes, "vertical", 10)).toEqual({ width: 120, height: 140 });
  });

  it("lays out horizontally: summed widths plus gaps, tallest height", () => {
    const sizes = [
      { width: 100, height: 50 },
      { width: 120, height: 30 },
      { width: 80, height: 40 },
    ];
    expect(stitchDimensions(sizes, "horizontal", 10)).toEqual({ width: 320, height: 50 });
  });

  it("has no gap for a single image or a zero gap", () => {
    const sizes = [
      { width: 10, height: 10 },
      { width: 10, height: 10 },
    ];
    expect(stitchDimensions(sizes, "vertical", 0)).toEqual({ width: 10, height: 20 });
  });

  it("rounds fractional gaps and ignores negative ones", () => {
    const sizes = [
      { width: 10, height: 10 },
      { width: 10, height: 10 },
      { width: 10, height: 10 },
    ];
    expect(stitchDimensions(sizes, "vertical", 2.6)).toEqual({ width: 10, height: 36 });
    expect(stitchDimensions(sizes, "vertical", -8)).toEqual({ width: 10, height: 30 });
  });

  it("is empty when there are no images", () => {
    expect(stitchDimensions([], "vertical", 10)).toEqual({ width: 0, height: 0 });
    expect(stitchDimensions([], "horizontal", 10)).toEqual({ width: 0, height: 0 });
  });
});

describe("gridDimensions", () => {
  it("matches the single image even when many columns are requested", () => {
    expect(gridDimensions([{ width: 90, height: 40 }], 8, 12)).toEqual({ width: 90, height: 40 });
  });

  it("sizes rows by the tallest image and columns by the widest", () => {
    const sizes = [
      { width: 100, height: 50 }, // row 0, column 0
      { width: 80, height: 70 }, // row 0, column 1
      { width: 60, height: 20 }, // row 1, column 0
      { width: 120, height: 30 }, // row 1, column 1
    ];
    // Columns: max(100, 60) = 100 and max(80, 120) = 120.
    // Rows: max(50, 70) = 70 and max(20, 30) = 30.
    expect(gridDimensions(sizes, 2, 5)).toEqual({ width: 225, height: 105 });
  });

  it("clamps columns to at least one and at most the image count", () => {
    const sizes = [
      { width: 10, height: 10 },
      { width: 20, height: 20 },
    ];
    expect(gridDimensions(sizes, 0, 0)).toEqual({ width: 20, height: 30 });
    expect(gridDimensions(sizes, 99, 0)).toEqual({ width: 30, height: 20 });
  });

  it("adds gaps between every occupied row and column only", () => {
    const sizes = [
      { width: 10, height: 10 },
      { width: 10, height: 10 },
      { width: 10, height: 10 },
    ];
    // Two columns, two rows; the last row holds one image.
    expect(gridDimensions(sizes, 2, 4)).toEqual({ width: 24, height: 24 });
  });

  it("is empty when there are no images", () => {
    expect(gridDimensions([], 3, 8)).toEqual({ width: 0, height: 0 });
  });
});

describe("splitCells", () => {
  it("returns rows × columns cells in row-major order", () => {
    const cells = splitCells(10, 8, 2, 5);
    expect(cells).toHaveLength(10);
    expect(cells[0]).toEqual({ x: 0, y: 0, width: 2, height: 4 });
    expect(cells[4]).toEqual({ x: 8, y: 0, width: 2, height: 4 });
    expect(cells[9]).toEqual({ x: 8, y: 4, width: 2, height: 4 });
  });

  it("covers every pixel exactly once with integer boundaries", () => {
    const width = 101;
    const height = 37;
    const rows = 7;
    const columns = 9;
    const cells = splitCells(width, height, rows, columns);
    expect(cells).toHaveLength(rows * columns);
    // Disjoint cells whose areas sum to the canvas area cover every pixel.
    expect(cells.reduce((sum, cell) => sum + cell.width * cell.height, 0)).toBe(width * height);
    for (const cell of cells) {
      expect(cell.x).toBeGreaterThanOrEqual(0);
      expect(cell.y).toBeGreaterThanOrEqual(0);
      expect(cell.width).toBeGreaterThanOrEqual(0);
      expect(cell.height).toBeGreaterThanOrEqual(0);
      expect(cell.x + cell.width).toBeLessThanOrEqual(width);
      expect(cell.y + cell.height).toBeLessThanOrEqual(height);
    }
    // The last column and last row reach the far edges.
    expect(cells[columns - 1].x + cells[columns - 1].width).toBe(width);
    const last = cells[cells.length - 1];
    expect(last.x + last.width).toBe(width);
    expect(last.y + last.height).toBe(height);
  });

  it("keeps a 1×1 image to a single pixel even with a large grid", () => {
    const cells = splitCells(1, 1, 8, 8);
    expect(cells).toHaveLength(64);
    expect(cells.reduce((sum, cell) => sum + cell.width * cell.height, 0)).toBe(1);
  });

  it("handles a single cell", () => {
    expect(splitCells(7, 5, 1, 1)).toEqual([{ x: 0, y: 0, width: 7, height: 5 }]);
  });

  it("treats invalid row/column counts as one", () => {
    expect(splitCells(4, 4, 0, 0)).toEqual([{ x: 0, y: 0, width: 4, height: 4 }]);
  });

  it("returns nothing for an empty image", () => {
    expect(splitCells(0, 10, 2, 2)).toEqual([]);
    expect(splitCells(10, 0, 2, 2)).toEqual([]);
  });
});

describe("scaleToFit", () => {
  it("downscales to the limiting edge", () => {
    expect(scaleToFit(1000, 500, 640, 640)).toEqual({ width: 640, height: 320, scale: 0.64 });
    expect(scaleToFit(500, 1000, 640, 640)).toEqual({ width: 320, height: 640, scale: 0.64 });
    expect(scaleToFit(1000, 500, 300, 640)).toEqual({ width: 300, height: 150, scale: 0.3 });
  });

  it("never upscales", () => {
    expect(scaleToFit(100, 50, 640, 640)).toEqual({ width: 100, height: 50, scale: 1 });
  });

  it("rounds dimensions to whole pixels but keeps at least one pixel", () => {
    const fit = scaleToFit(999, 3, 100, 100);
    expect(fit.width).toBe(100);
    expect(fit.height).toBe(1);
    expect(fit.scale).toBeCloseTo(100 / 999);
  });

  it("returns an empty fit for non-positive sizes", () => {
    expect(scaleToFit(0, 10, 640, 640)).toEqual({ width: 0, height: 0, scale: 0 });
    expect(scaleToFit(10, 10, 0, 640)).toEqual({ width: 0, height: 0, scale: 0 });
  });
});
