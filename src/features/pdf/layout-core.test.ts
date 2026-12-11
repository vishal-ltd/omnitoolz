import { describe, expect, it } from "vitest";
import {
  N_UP_CHOICES,
  SHEET_SIZES,
  bookletSides,
  fitRect,
  interleaveOrder,
  nUpCells,
  nUpGrid,
  nUpSheetCount,
  repeatEachPage,
  resizeTarget,
  reverseOrder,
  rotatedPlacement,
  sheetSize,
  type SheetSizeId,
} from "./layout-core";

describe("nUpGrid", () => {
  it("maps every pages-per-sheet count to its grid", () => {
    expect(nUpGrid(2)).toEqual({ cols: 2, rows: 1 });
    expect(nUpGrid(4)).toEqual({ cols: 2, rows: 2 });
    expect(nUpGrid(6)).toEqual({ cols: 3, rows: 2 });
    expect(nUpGrid(9)).toEqual({ cols: 3, rows: 3 });
    expect(nUpGrid(16)).toEqual({ cols: 4, rows: 4 });
  });

  it("has a positive grid holding exactly as many slots as the choice", () => {
    for (const count of N_UP_CHOICES) {
      const grid = nUpGrid(count);
      expect(grid.cols).toBeGreaterThan(0);
      expect(grid.rows).toBeGreaterThan(0);
      expect(grid.cols * grid.rows).toBe(count);
    }
  });
});

describe("nUpSheetCount", () => {
  it("rounds a partial sheet up", () => {
    expect(nUpSheetCount(1, 4)).toBe(1);
    expect(nUpSheetCount(4, 4)).toBe(1);
    expect(nUpSheetCount(5, 4)).toBe(2);
    expect(nUpSheetCount(8, 4)).toBe(2);
    expect(nUpSheetCount(9, 4)).toBe(3);
    expect(nUpSheetCount(10, 2)).toBe(5);
    expect(nUpSheetCount(7, 6)).toBe(2);
  });

  it("keeps one sheet for an empty document", () => {
    expect(nUpSheetCount(0, 2)).toBe(1);
    expect(nUpSheetCount(0, 16)).toBe(1);
  });
});

describe("nUpCells", () => {
  const sheet = { width: 600, height: 800 };
  const grid = { cols: 2, rows: 2 };
  const margin = 20;
  const gap = 10;
  const cells = nUpCells(sheet, grid, margin, gap);

  it("returns one cell per grid slot", () => {
    expect(cells).toHaveLength(4);
    expect(nUpCells(sheet, { cols: 3, rows: 2 }, 0, 0)).toHaveLength(6);
    expect(nUpCells(sheet, { cols: 4, rows: 4 }, 0, 0)).toHaveLength(16);
  });

  it("fills row-major starting at the top-left", () => {
    expect(cells[0].x).toBeCloseTo(margin, 6);
    expect(cells[0].y + cells[0].height).toBeCloseTo(sheet.height - margin, 6);
    // second slot is to the right on the same row
    expect(cells[1].x).toBeGreaterThan(cells[0].x);
    expect(cells[1].y).toBeCloseTo(cells[0].y, 6);
    // third wraps to the next row, back at the left edge
    expect(cells[2].x).toBeCloseTo(margin, 6);
    expect(cells[2].y).toBeLessThan(cells[0].y);
    // fourth closes the second row
    expect(cells[3].x).toBeGreaterThan(cells[2].x);
    expect(cells[3].y).toBeCloseTo(cells[2].y, 6);
  });

  it("respects margins and gaps on every edge", () => {
    const first = cells[0];
    const second = cells[1];
    const belowFirst = cells[2];
    expect(first.x).toBeCloseTo(margin, 6);
    expect(second.x + second.width).toBeCloseTo(sheet.width - margin, 6);
    expect(first.y + first.height).toBeCloseTo(sheet.height - margin, 6);
    expect(belowFirst.y).toBeCloseTo(margin, 6);
    // horizontal gap between columns
    expect(second.x - (first.x + first.width)).toBeCloseTo(gap, 6);
    // vertical gap between rows
    expect(first.y - (belowFirst.y + belowFirst.height)).toBeCloseTo(gap, 6);
  });

  it("keeps every cell inside the sheet", () => {
    for (const cell of cells) {
      expect(cell.width).toBeGreaterThan(0);
      expect(cell.height).toBeGreaterThan(0);
      expect(cell.x).toBeGreaterThanOrEqual(margin - 1e-9);
      expect(cell.y).toBeGreaterThanOrEqual(margin - 1e-9);
      expect(cell.x + cell.width).toBeLessThanOrEqual(sheet.width - margin + 1e-9);
      expect(cell.y + cell.height).toBeLessThanOrEqual(sheet.height - margin + 1e-9);
    }
  });

  it("gives all cells the same size", () => {
    for (const cell of cells) {
      expect(cell.width).toBeCloseTo(cells[0].width, 6);
      expect(cell.height).toBeCloseTo(cells[0].height, 6);
    }
  });
});

describe("fitRect", () => {
  it("preserves the aspect ratio and centers inside the box", () => {
    const fitted = fitRect({ width: 200, height: 100 }, { x: 0, y: 0, width: 400, height: 400 });
    expect(fitted.width).toBeCloseTo(400, 6);
    expect(fitted.height).toBeCloseTo(200, 6);
    expect(fitted.x).toBeCloseTo(0, 6);
    expect(fitted.y).toBeCloseTo(100, 6);
  });

  it("fits tall sources by height", () => {
    const fitted = fitRect({ width: 100, height: 400 }, { x: 10, y: 20, width: 300, height: 200 });
    expect(fitted.width).toBeCloseTo(50, 6);
    expect(fitted.height).toBeCloseTo(200, 6);
    expect(fitted.x).toBeCloseTo(10 + (300 - 50) / 2, 6);
    expect(fitted.y).toBeCloseTo(20, 6);
  });

  it("upscales small pages to fill the box", () => {
    const fitted = fitRect({ width: 10, height: 20 }, { x: 5, y: 5, width: 100, height: 100 });
    expect(fitted.width).toBeCloseTo(50, 6);
    expect(fitted.height).toBeCloseTo(100, 6);
    expect(fitted.x).toBeCloseTo(5 + (100 - 50) / 2, 6);
    expect(fitted.y).toBeCloseTo(5, 6);
  });

  it("keeps a matching aspect ratio exactly in the box", () => {
    const fitted = fitRect({ width: 50, height: 100 }, { x: 7, y: 9, width: 50, height: 100 });
    expect(fitted.x).toBeCloseTo(7, 6);
    expect(fitted.y).toBeCloseTo(9, 6);
    expect(fitted.width).toBeCloseTo(50, 6);
    expect(fitted.height).toBeCloseTo(100, 6);
  });

  it("never exceeds the target box", () => {
    const boxes = [
      { x: 0, y: 0, width: 120, height: 80 },
      { x: 15, y: 25, width: 80, height: 120 },
      { x: 3, y: 4, width: 100, height: 100 },
    ];
    const sources = [
      { width: 612, height: 792 },
      { width: 1920, height: 1080 },
      { width: 1, height: 1 },
    ];
    for (const box of boxes) {
      for (const src of sources) {
        const fitted = fitRect(src, box);
        expect(fitted.width).toBeLessThanOrEqual(box.width + 1e-9);
        expect(fitted.height).toBeLessThanOrEqual(box.height + 1e-9);
        expect(fitted.x).toBeGreaterThanOrEqual(box.x - 1e-9);
        expect(fitted.y).toBeGreaterThanOrEqual(box.y - 1e-9);
        expect(fitted.x + fitted.width).toBeLessThanOrEqual(box.x + box.width + 1e-9);
        expect(fitted.y + fitted.height).toBeLessThanOrEqual(box.y + box.height + 1e-9);
      }
    }
  });
});

describe("bookletSides", () => {
  it("pads short documents to a multiple of four with -1 blanks", () => {
    expect(bookletSides(1)).toEqual([[-1, 0], [-1, -1]]);
    expect(bookletSides(2)).toEqual([[-1, 0], [1, -1]]);
    expect(bookletSides(3)).toEqual([[-1, 0], [1, 2]]);
    expect(bookletSides(4)).toEqual([[3, 0], [1, 2]]);
  });

  it("returns two sides per printed sheet", () => {
    for (let pageCount = 1; pageCount <= 8; pageCount++) {
      const sides = bookletSides(pageCount);
      expect(sides).toHaveLength(Math.ceil(Math.max(4, pageCount) / 4) * 2);
      for (const side of sides) expect(side).toHaveLength(2);
    }
  });

  it("places every real page exactly once across the sides", () => {
    for (let pageCount = 1; pageCount <= 8; pageCount++) {
      const real = bookletSides(pageCount)
        .flat()
        .filter((index) => index >= 0)
        .sort((a, b) => a - b);
      expect(real).toEqual(Array.from({ length: pageCount }, (_, index) => index));
    }
  });

  it("puts the cover on the right of the first side and the back cover on its left", () => {
    expect(bookletSides(8)).toEqual([
      [7, 0],
      [1, 6],
      [5, 2],
      [3, 4],
    ]);
  });

  it("adds no blanks when the page count is already a multiple of four", () => {
    expect(bookletSides(4).flat().every((index) => index >= 0)).toBe(true);
    expect(bookletSides(8).flat().every((index) => index >= 0)).toBe(true);
  });
});

describe("interleaveOrder", () => {
  it("alternates equal-length documents", () => {
    expect(interleaveOrder(2, 2)).toEqual([
      { doc: 0, page: 0 },
      { doc: 1, page: 0 },
      { doc: 0, page: 1 },
      { doc: 1, page: 1 },
    ]);
  });

  it("keeps the tail of the longer document", () => {
    expect(interleaveOrder(3, 1)).toEqual([
      { doc: 0, page: 0 },
      { doc: 1, page: 0 },
      { doc: 0, page: 1 },
      { doc: 0, page: 2 },
    ]);
    expect(interleaveOrder(1, 3)).toEqual([
      { doc: 0, page: 0 },
      { doc: 1, page: 0 },
      { doc: 1, page: 1 },
      { doc: 1, page: 2 },
    ]);
  });

  it("handles an empty side", () => {
    expect(interleaveOrder(2, 0)).toEqual([
      { doc: 0, page: 0 },
      { doc: 0, page: 1 },
    ]);
    expect(interleaveOrder(0, 2)).toEqual([
      { doc: 1, page: 0 },
      { doc: 1, page: 1 },
    ]);
    expect(interleaveOrder(0, 0)).toEqual([]);
  });
});

describe("reverseOrder", () => {
  it("flips the page order", () => {
    expect(reverseOrder(4)).toEqual([3, 2, 1, 0]);
    expect(reverseOrder(1)).toEqual([0]);
    expect(reverseOrder(0)).toEqual([]);
  });
});

describe("repeatEachPage", () => {
  it("repeats every page the requested number of times", () => {
    expect(repeatEachPage(3, 2)).toEqual([0, 0, 1, 1, 2, 2]);
    expect(repeatEachPage(2, 3)).toEqual([0, 0, 0, 1, 1, 1]);
    expect(repeatEachPage(3, 1)).toEqual([0, 1, 2]);
  });

  it("handles an empty document", () => {
    expect(repeatEachPage(0, 5)).toEqual([]);
  });
});

describe("sheetSize", () => {
  it("swaps width and height for landscape sheets", () => {
    const portrait = sheetSize("a4", false);
    const landscape = sheetSize("a4", true);
    expect(portrait).toEqual({ width: SHEET_SIZES.a4.width, height: SHEET_SIZES.a4.height });
    expect(landscape.width).toBeCloseTo(portrait.height, 6);
    expect(landscape.height).toBeCloseTo(portrait.width, 6);
  });

  it("knows every sheet id", () => {
    for (const id of Object.keys(SHEET_SIZES) as SheetSizeId[]) {
      const portrait = sheetSize(id, false);
      const landscape = sheetSize(id, true);
      expect(portrait.width).toBeGreaterThan(0);
      expect(portrait.height).toBeGreaterThan(0);
      expect(landscape.width).toBeCloseTo(portrait.height, 6);
      expect(landscape.height).toBeCloseTo(portrait.width, 6);
    }
  });
});

describe("resizeTarget", () => {
  const portrait = { width: 100, height: 200 };
  const landscape = { width: 200, height: 100 };

  it("auto follows the source orientation", () => {
    // matching orientations keep the target as-is
    expect(resizeTarget(portrait, portrait, "auto")).toEqual(portrait);
    expect(resizeTarget(landscape, landscape, "auto")).toEqual(landscape);
    // mismatched orientations swap the target
    expect(resizeTarget(portrait, landscape, "auto")).toEqual({ width: 100, height: 200 });
    expect(resizeTarget(landscape, portrait, "auto")).toEqual({ width: 200, height: 100 });
  });

  it("portrait always produces a tall box", () => {
    expect(resizeTarget(landscape, landscape, "portrait")).toEqual({ width: 100, height: 200 });
    expect(resizeTarget(portrait, portrait, "portrait")).toEqual(portrait);
  });

  it("landscape always produces a wide box", () => {
    expect(resizeTarget(portrait, portrait, "landscape")).toEqual({ width: 200, height: 100 });
    expect(resizeTarget(landscape, landscape, "landscape")).toEqual(landscape);
  });
});

describe("rotatedPlacement", () => {
  const box = { x: 10, y: 20, width: 100, height: 100 };
  const source = { width: 200, height: 100 }; // wide page

  it("centers an unrotated page inside the box", () => {
    const placement = rotatedPlacement(box, source, 0);
    expect(placement).toEqual({ x: 10, y: 45, width: 100, height: 50, rotate: 0 });
  });

  it("swaps the fitted size for quarter turns", () => {
    const placement = rotatedPlacement(box, source, 90);
    // displayed size is 100 x 200, fitted to 50 x 100
    expect(placement.rotate).toBe(90);
    expect(placement.width).toBeCloseTo(100, 6);
    expect(placement.height).toBeCloseTo(50, 6);
    // the origin moves right by the fitted width so the rotated page stays put
    const fitted = fitRect({ width: source.height, height: source.width }, box);
    expect(placement.x).toBeCloseTo(fitted.x + fitted.width, 6);
    expect(placement.y).toBeCloseTo(fitted.y, 6);
  });

  it("normalizes negative and non-quarter rotations", () => {
    expect(rotatedPlacement(box, source, -90).rotate).toBe(270);
    expect(rotatedPlacement(box, source, 364).rotate).toBe(0);
  });

  it("keeps the rotated result inside the box for every rotation", () => {
    for (const rotation of [0, 90, 180, 270]) {
      const placement = rotatedPlacement(box, source, rotation);
      const displayed =
        rotation % 180 === 90
          ? { width: source.height, height: source.width }
          : source;
      const expected = fitRect(displayed, box);
      const actual =
        rotation === 90
          ? { x: placement.x - placement.height, y: placement.y, width: placement.height, height: placement.width }
          : rotation === 180
            ? { x: placement.x - placement.width, y: placement.y - placement.height, width: placement.width, height: placement.height }
            : rotation === 270
              ? { x: placement.x, y: placement.y - placement.width, width: placement.height, height: placement.width }
              : { x: placement.x, y: placement.y, width: placement.width, height: placement.height };
      expect(actual.x).toBeCloseTo(expected.x, 6);
      expect(actual.y).toBeCloseTo(expected.y, 6);
      expect(actual.width).toBeCloseTo(expected.width, 6);
      expect(actual.height).toBeCloseTo(expected.height, 6);
    }
  });

  it("stretch fills the box exactly", () => {
    const placement = rotatedPlacement(box, source, 90, true);
    expect(placement.rotate).toBe(90);
    expect(placement.width).toBeCloseTo(box.height, 6);
    expect(placement.height).toBeCloseTo(box.width, 6);
    expect(placement.x).toBeCloseTo(box.x + box.width, 6);
    expect(placement.y).toBeCloseTo(box.y, 6);
  });
});
