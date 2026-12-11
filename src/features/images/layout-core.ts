/** Pure geometry for the Image Layout tool (no DOM, fully testable). */

export interface LayoutSize {
  width: number;
  height: number;
}

export interface LayoutRect extends LayoutSize {
  x: number;
  y: number;
}

/** Gaps are pixel counts: negative gaps would overlap images, fractions don't render. */
function normalizeGap(gap: number): number {
  return Number.isFinite(gap) ? Math.max(0, Math.round(gap)) : 0;
}

/**
 * Total canvas size for stacking images in one direction.
 * Vertical: widest image × (sum of heights + gaps).
 * Horizontal: (sum of widths + gaps) × tallest image.
 */
export function stitchDimensions(
  sizes: Array<LayoutSize>,
  direction: "vertical" | "horizontal",
  gap: number,
): { width: number; height: number } {
  if (sizes.length === 0) return { width: 0, height: 0 };
  const spacing = normalizeGap(gap) * (sizes.length - 1);
  if (direction === "vertical") {
    return {
      width: Math.max(...sizes.map((size) => size.width)),
      height: sizes.reduce((sum, size) => sum + size.height, 0) + spacing,
    };
  }
  return {
    width: sizes.reduce((sum, size) => sum + size.width, 0) + spacing,
    height: Math.max(...sizes.map((size) => size.height)),
  };
}

/**
 * Total canvas size for a contact sheet. Each row is as tall as its tallest
 * image and each column as wide as its widest image, so every image can be
 * centered in its cell without cropping.
 */
export function gridDimensions(
  sizes: Array<LayoutSize>,
  columns: number,
  gap: number,
): { width: number; height: number } {
  if (sizes.length === 0) return { width: 0, height: 0 };
  // Never create empty columns: a 3-image sheet with 8 requested columns is 3 wide.
  const columnCount = Math.max(
    1,
    Math.min(Math.floor(columns) || 1, sizes.length),
  );
  const spacing = normalizeGap(gap);
  const columnWidths = new Array<number>(columnCount).fill(0);
  const rowHeights: number[] = [];
  sizes.forEach((size, index) => {
    const column = index % columnCount;
    const row = Math.floor(index / columnCount);
    columnWidths[column] = Math.max(columnWidths[column], size.width);
    rowHeights[row] = Math.max(rowHeights[row] ?? 0, size.height);
  });
  return {
    width:
      columnWidths.reduce((sum, width) => sum + width, 0) +
      spacing * (columnCount - 1),
    height:
      rowHeights.reduce((sum, height) => sum + height, 0) +
      spacing * (rowHeights.length - 1),
  };
}

/**
 * Partition a bitmap into a rows × columns grid, row-major. Boundaries are
 * integer positions, so adjacent cells share an edge and every pixel belongs
 * to exactly one cell. When the grid is finer than the image, some cells are
 * zero-sized (nothing to draw there).
 */
export function splitCells(
  width: number,
  height: number,
  rows: number,
  columns: number,
): Array<LayoutRect> {
  const totalWidth = Math.max(0, Math.floor(width));
  const totalHeight = Math.max(0, Math.floor(height));
  const rowCount = Math.max(1, Math.floor(rows) || 1);
  const columnCount = Math.max(1, Math.floor(columns) || 1);
  if (totalWidth === 0 || totalHeight === 0) return [];

  const cells: Array<LayoutRect> = [];
  for (let row = 0; row < rowCount; row++) {
    const y = Math.floor((row * totalHeight) / rowCount);
    const bottom = Math.floor(((row + 1) * totalHeight) / rowCount);
    for (let column = 0; column < columnCount; column++) {
      const x = Math.floor((column * totalWidth) / columnCount);
      const right = Math.floor(((column + 1) * totalWidth) / columnCount);
      cells.push({ x, y, width: right - x, height: bottom - y });
    }
  }
  return cells;
}

/**
 * Fit a size inside a bounding box without ever upscaling. The returned scale
 * is the exact ratio used; the dimensions are rounded to whole pixels with a
 * floor of 1 so a valid image never collapses to nothing.
 */
export function scaleToFit(
  width: number,
  height: number,
  maxWidth: number,
  maxHeight: number,
): { width: number; height: number; scale: number } {
  if (width <= 0 || height <= 0 || maxWidth <= 0 || maxHeight <= 0) {
    return { width: 0, height: 0, scale: 0 };
  }
  const scale = Math.min(maxWidth / width, maxHeight / height, 1);
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
    scale,
  };
}
