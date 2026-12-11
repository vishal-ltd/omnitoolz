/** Pure text-layout helpers for the Social Image Maker (no DOM). */

// The preset list lives with the other social helpers so both social tools
// (and their tests) share one source of truth. Re-exported for existing users.
export { SOCIAL_PRESETS, type SocialPreset } from "@/lib/social";

/**
 * Split a word that is wider than maxWidth into chunks that fit. Works on code
 * points so emoji surrogate pairs are never torn in half. A single character
 * wider than maxWidth is kept whole — one overflowing glyph beats an infinite
 * loop.
 */
function breakLongWord(
  word: string,
  maxWidth: number,
  measure: (candidate: string) => number,
): string[] {
  if (measure(word) <= maxWidth) return [word];
  const chars = Array.from(word);
  const chunks: string[] = [];
  let start = 0;
  while (start < chars.length) {
    let end = chars.length;
    while (end > start + 1 && measure(chars.slice(start, end).join("")) > maxWidth) end--;
    chunks.push(chars.slice(start, end).join(""));
    start = end;
  }
  return chunks;
}

/**
 * Greedy word wrap honouring explicit newlines (blank lines are preserved) and
 * hard-breaking words longer than the line. `measure` is the caller's text
 * width function, so this stays free of canvas/DOM concerns.
 */
export function wrapText(
  text: string,
  maxWidth: number,
  measure: (candidate: string) => number,
): string[] {
  // No text, no lines. Everything else keeps its explicit line structure.
  if (text.length === 0) return [];
  const lines: string[] = [];
  for (const paragraph of text.split(/\r?\n/)) {
    const words = paragraph.split(/\s+/).filter((word) => word.length > 0);
    if (words.length === 0) {
      lines.push("");
      continue;
    }
    let current = "";
    for (const word of words) {
      for (const chunk of breakLongWord(word, maxWidth, measure)) {
        const candidate = current ? `${current} ${chunk}` : chunk;
        if (current && measure(candidate) > maxWidth) {
          lines.push(current);
          current = chunk;
        } else {
          current = candidate;
        }
      }
    }
    lines.push(current);
  }
  return lines;
}

/**
 * Largest whole font size in [minSize, startSize] whose measured block fits
 * both limits. When even minSize doesn't fit it still returns minSize: the
 * caller asked for a floor, so we never go below it.
 */
export function fitFontSize(
  text: string,
  maxWidth: number,
  maxHeight: number,
  measureAt: (size: number) => { width: number; height: number },
  startSize: number,
  minSize: number,
): number {
  const floor = Math.max(1, Math.round(minSize));
  const ceiling = Math.max(floor, Math.round(startSize));
  // Nothing to fit (e.g. an empty caption): keep the requested size.
  if (text.trim().length === 0) return ceiling;

  const fits = (size: number) => {
    const { width, height } = measureAt(size);
    return width <= maxWidth && height <= maxHeight;
  };

  if (fits(ceiling)) return ceiling;
  let low = floor;
  let high = ceiling - 1;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (fits(mid)) low = mid;
    else high = mid - 1;
  }
  return low;
}
