/**
 * True-redaction matching core: pure, DOM-free, unit-testable.
 *
 * pdf.js text runs arrive per page as boxes in one coordinate space (the
 * caller normalizes them to canvas pixels). Runs are merged into lines, search
 * terms are located in the line text, and every hit becomes a rectangle that
 * the caller paints out. Overlapping hits are merged so one black box covers
 * shared words instead of stacking translucent edges.
 */

/** One pdf.js text run, already mapped to the target coordinate space. */
export interface RedactTextItem {
  text: string;
  /** Left edge of the run. */
  x: number;
  /** Top edge of the run. */
  y: number;
  width: number;
  height: number;
}

/** A located term, as an axis-aligned box ready to be painted. */
export interface RedactMatch {
  pageIndex: number;
  x: number;
  y: number;
  width: number;
  height: number;
  /** The search term that produced this box (first term wins on merge). */
  term: string;
}

export interface MatchOptions {
  caseSensitive: boolean;
  /** 0-based page the items belong to, echoed on every match. Defaults to 0. */
  pageIndex?: number;
}

interface CharBox {
  x: number;
  width: number;
  y: number;
  height: number;
}

interface Line {
  text: string;
  /** One box per character of `text`, in the same order. */
  chars: CharBox[];
  y: number;
  height: number;
}

/** A gap wider than this fraction of the line height reads as a word space. */
const SPACE_GAP_RATIO = 0.18;
/** A gap wider than this fraction of the line height is a column break. */
const LINE_BREAK_GAP_RATIO = 2.5;
/** Baselines within this fraction of the run height share a line. */
const LINE_TOLERANCE_RATIO = 0.6;

/**
 * Merge text runs into visual lines: cluster by baseline, order by x, insert a
 * space where the gap says one belongs, and keep a per-character map so a
 * match can be turned back into a precise box. Big horizontal gaps (columns,
 * table cells) start a new line instead of gluing unrelated text together.
 */
function toLines(items: RedactTextItem[]): Line[] {
  const usable = items.filter(
    (item) => item.text.length > 0 && item.width > 0 && item.height > 0,
  );
  const sorted = usable.slice().sort((a, b) => a.y - b.y || a.x - b.x);

  const clusters: RedactTextItem[][] = [];
  for (const item of sorted) {
    const cluster = clusters[clusters.length - 1];
    const reference = cluster?.[0];
    if (
      cluster &&
      Math.abs(item.y - (reference?.y ?? item.y)) <=
        Math.max(1, (reference?.height ?? item.height) * LINE_TOLERANCE_RATIO)
    ) {
      cluster.push(item);
    } else {
      clusters.push([item]);
    }
  }

  const lines: Line[] = [];
  for (const cluster of clusters) {
    cluster.sort((a, b) => a.x - b.x);
    let line: Line | null = null;
    let lastEnd = 0;
    for (const item of cluster) {
      const height = Math.max(item.height, 1);
      const gap = item.x - lastEnd;
      if (line && gap > height * LINE_BREAK_GAP_RATIO) {
        lines.push(line);
        line = null;
      }
      if (!line) {
        line = { text: "", chars: [], y: item.y, height: item.height };
      } else if (gap > Math.max(1, height * SPACE_GAP_RATIO)) {
        line.text += " ";
        line.chars.push({ x: lastEnd, width: gap, y: line.y, height: line.height });
      }

      const charWidth = item.width / item.text.length;
      for (let index = 0; index < item.text.length; index++) {
        line.text += item.text[index];
        line.chars.push({
          x: item.x + index * charWidth,
          width: charWidth,
          y: item.y,
          height: item.height,
        });
      }
      line.height = Math.max(line.height, item.height);
      lastEnd = item.x + item.width;
    }
    if (line) lines.push(line);
  }
  return lines;
}

/** Union of the character boxes covering `[start, end)` of a line. */
function matchBox(line: Line, start: number, end: number): Omit<RedactMatch, "pageIndex" | "term"> | null {
  let left = Number.POSITIVE_INFINITY;
  let right = Number.NEGATIVE_INFINITY;
  let top = Number.POSITIVE_INFINITY;
  let bottom = Number.NEGATIVE_INFINITY;
  for (let index = Math.max(0, start); index < Math.min(end, line.chars.length); index++) {
    const char = line.chars[index];
    left = Math.min(left, char.x);
    right = Math.max(right, char.x + char.width);
    top = Math.min(top, char.y);
    bottom = Math.max(bottom, char.y + char.height);
  }
  if (!Number.isFinite(left) || !Number.isFinite(top) || right <= left || bottom <= top) {
    return null;
  }
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/**
 * Find every occurrence of every term in the page's text items. Matching runs
 * on merged line text, so a word split across several pdf.js runs still hits.
 * Returns one box per occurrence (possibly overlapping); feed the result to
 * `mergeRects` before painting.
 */
export function findMatches(
  items: RedactTextItem[],
  terms: string[],
  options: MatchOptions,
): RedactMatch[] {
  const needles = terms.map((term) => term.trim()).filter((term) => term.length > 0);
  if (needles.length === 0) return [];
  const pageIndex = options.pageIndex ?? 0;

  const matches: RedactMatch[] = [];
  const seen = new Set<string>();
  const lines = toLines(items);

  lines.forEach((line, lineIndex) => {
    const haystack = options.caseSensitive ? line.text : line.text.toLowerCase();
    for (const term of needles) {
      const needle = options.caseSensitive ? term : term.toLowerCase();
      let from = 0;
      while (from <= haystack.length - needle.length) {
        const at = haystack.indexOf(needle, from);
        if (at === -1) break;
        const end = at + needle.length;
        const key = `${lineIndex}:${at}:${end}`;
        if (!seen.has(key)) {
          seen.add(key);
          const box = matchBox(line, at, end);
          if (box) matches.push({ pageIndex, ...box, term });
        }
        from = at + Math.max(1, needle.length);
      }
    }
  });

  return matches;
}

function overlaps(a: RedactMatch, b: RedactMatch, tolerance: number): boolean {
  return (
    a.x <= b.x + b.width + tolerance &&
    b.x <= a.x + a.width + tolerance &&
    a.y <= b.y + b.height + tolerance &&
    b.y <= a.y + a.height + tolerance
  );
}

function union(a: RedactMatch, b: RedactMatch): RedactMatch {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  const right = Math.max(a.x + a.width, b.x + b.width);
  const bottom = Math.max(a.y + a.height, b.y + b.height);
  return { pageIndex: a.pageIndex, x, y, width: right - x, height: bottom - y, term: a.term };
}

/**
 * Collapse overlapping (or nearly touching) boxes on the same page into their
 * bounding union. `tolerance` is in the same units as the boxes, so a hairline
 * gap between adjacent words still becomes one solid block.
 */
export function mergeRects(rects: RedactMatch[], tolerance = 0.5): RedactMatch[] {
  const merged: RedactMatch[] = [];
  for (const rect of rects) {
    let current = { ...rect };
    let absorbed = true;
    while (absorbed) {
      absorbed = false;
      for (let index = merged.length - 1; index >= 0; index--) {
        const other = merged[index];
        if (other.pageIndex !== current.pageIndex || !overlaps(other, current, tolerance)) continue;
        current = union(other, current);
        merged.splice(index, 1);
        absorbed = true;
      }
    }
    merged.push(current);
  }
  return merged;
}
