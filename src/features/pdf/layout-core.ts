/**
 * Pure page-order and geometry math for the PDF Layout Toolkit.
 * Everything here is dependency-free so it can be unit tested without pdf-lib.
 */

export interface Size {
  width: number;
  height: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const SHEET_SIZES = {
  a3: { label: "A3", width: 841.89, height: 1190.55 },
  a4: { label: "A4", width: 595.28, height: 841.89 },
  a5: { label: "A5", width: 419.53, height: 595.28 },
  letter: { label: "Letter", width: 612, height: 792 },
  legal: { label: "Legal", width: 612, height: 1008 },
} as const;

export type SheetSizeId = keyof typeof SHEET_SIZES;

export function sheetSize(id: SheetSizeId, landscape: boolean): Size {
  const size = SHEET_SIZES[id];
  return landscape ? { width: size.height, height: size.width } : { width: size.width, height: size.height };
}

export const N_UP_CHOICES = [2, 4, 6, 9, 16] as const;
export type NUpCount = (typeof N_UP_CHOICES)[number];

/** Grid for a given pages-per-sheet count. */
export function nUpGrid(count: NUpCount): { cols: number; rows: number } {
  switch (count) {
    case 2:
      return { cols: 2, rows: 1 };
    case 4:
      return { cols: 2, rows: 2 };
    case 6:
      return { cols: 3, rows: 2 };
    case 9:
      return { cols: 3, rows: 3 };
    case 16:
      return { cols: 4, rows: 4 };
  }
}

export function nUpSheetCount(pageCount: number, perSheet: number): number {
  return Math.max(1, Math.ceil(pageCount / perSheet));
}

/**
 * Cell rectangles in PDF coordinates (origin bottom-left), filled row-major
 * starting from the top-left cell so pages read like a page of text.
 */
export function nUpCells(sheet: Size, grid: { cols: number; rows: number }, margin: number, gap: number): Rect[] {
  const usableWidth = sheet.width - margin * 2 - gap * (grid.cols - 1);
  const usableHeight = sheet.height - margin * 2 - gap * (grid.rows - 1);
  const cellWidth = usableWidth / grid.cols;
  const cellHeight = usableHeight / grid.rows;
  const cells: Rect[] = [];
  for (let row = 0; row < grid.rows; row++) {
    for (let col = 0; col < grid.cols; col++) {
      cells.push({
        x: margin + col * (cellWidth + gap),
        y: sheet.height - margin - (row + 1) * cellHeight - row * gap,
        width: cellWidth,
        height: cellHeight,
      });
    }
  }
  return cells;
}

/** Fit a source box inside a target box, preserving aspect ratio and centering. */
export function fitRect(src: Size, box: Rect): Rect {
  const scale = Math.min(box.width / src.width, box.height / src.height);
  const width = src.width * scale;
  const height = src.height * scale;
  return {
    x: box.x + (box.width - width) / 2,
    y: box.y + (box.height - height) / 2,
    width,
    height,
  };
}

/** What to hand pdf-lib's drawPage: pre-rotation size plus a rotation in degrees. */
export interface Placement {
  x: number;
  y: number;
  width: number;
  height: number;
  rotate: number;
}

/**
 * Places a page that carries a /Rotate value inside a box. The content stream
 * itself is not rotated by pdf-lib, so we fit the *displayed* (rotation-aware)
 * size and then rotate around the placement origin, shifting the origin so the
 * rotated result stays centered. `stretch` fills the box instead of fitting.
 */
export function rotatedPlacement(box: Rect, source: Size, rotation: number, stretch = false): Placement {
  const normalized = ((Math.round(rotation / 90) * 90) % 360 + 360) % 360;
  const display: Size =
    normalized % 180 === 90 ? { width: source.height, height: source.width } : source;
  const fitted = stretch
    ? box
    : fitRect(display, box);

  switch (normalized) {
    case 90:
      return { x: fitted.x + fitted.width, y: fitted.y, width: fitted.height, height: fitted.width, rotate: 90 };
    case 180:
      return { x: fitted.x + fitted.width, y: fitted.y + fitted.height, width: fitted.width, height: fitted.height, rotate: 180 };
    case 270:
      return { x: fitted.x, y: fitted.y + fitted.height, width: fitted.height, height: fitted.width, rotate: 270 };
    default:
      return { x: fitted.x, y: fitted.y, width: fitted.width, height: fitted.height, rotate: 0 };
  }
}

/**
 * Saddle-stitch booklet imposition: returns one pair of source page indices
 * per printed side, in print order (sheet 1 front, sheet 1 back, sheet 2
 * front, …). `-1` means a blank filler page, and the document is padded to a
 * multiple of four.
 */
export function bookletSides(pageCount: number): number[][] {
  const padded = Math.max(4, Math.ceil(pageCount / 4) * 4);
  const sides: number[][] = [];
  for (let sheet = 0; sheet < padded / 4; sheet++) {
    const front = [padded - 1 - sheet * 2, sheet * 2];
    const back = [sheet * 2 + 1, padded - 2 - sheet * 2];
    sides.push(front.map((index) => (index < pageCount ? index : -1)));
    sides.push(back.map((index) => (index < pageCount ? index : -1)));
  }
  return sides;
}

export interface InterleaveItem {
  doc: 0 | 1;
  page: number;
}

/** Alternate pages from two documents, keeping any tail of the longer one. */
export function interleaveOrder(firstCount: number, secondCount: number): InterleaveItem[] {
  const items: InterleaveItem[] = [];
  for (let index = 0; index < Math.max(firstCount, secondCount); index++) {
    if (index < firstCount) items.push({ doc: 0, page: index });
    if (index < secondCount) items.push({ doc: 1, page: index });
  }
  return items;
}

export function reverseOrder(pageCount: number): number[] {
  return Array.from({ length: pageCount }, (_, index) => pageCount - 1 - index);
}

export function repeatEachPage(pageCount: number, times: number): number[] {
  const order: number[] = [];
  for (let index = 0; index < pageCount; index++) {
    for (let copy = 0; copy < times; copy++) order.push(index);
  }
  return order;
}

/** Target page box for a resize operation. */
export function resizeTarget(
  source: Size,
  target: Size,
  orientation: "auto" | "portrait" | "landscape",
): Size {
  if (orientation === "auto") {
    const sourceLandscape = source.width > source.height;
    const targetLandscape = target.width > target.height;
    if (sourceLandscape !== targetLandscape) {
      return { width: target.height, height: target.width };
    }
  } else if (orientation === "landscape" && target.width < target.height) {
    return { width: target.height, height: target.width };
  } else if (orientation === "portrait" && target.width > target.height) {
    return { width: target.height, height: target.width };
  }
  return target;
}
