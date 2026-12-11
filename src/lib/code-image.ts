/**
 * Geometry and wrapping for the Code to Image tool. Pure helpers so canvas
 * dimensions and line breaks can be unit-tested without a canvas.
 */

export const CODE_IMAGE_FONT_STACK =
  '"JetBrains Mono", "Fira Code", Consolas, "Courier New", monospace';

/** Default hard-wrap width in characters. */
export const CODE_IMAGE_MAX_CHARS = 80;

const CHAR_WIDTH_RATIO = 0.6; // monospace advance ≈ 0.6em
const LINE_HEIGHT_RATIO = 1.5;
const MIN_FONT_SIZE = 8;
const MAX_FONT_SIZE = 48;
const MAX_PADDING = 96;
const CHROME_HEIGHT_RATIO = 2.2;

export interface CodeImageOptions {
  fontSize: number;
  padding: number;
  lineNumbers: boolean;
  windowChrome: boolean;
}

export interface CodeImageLayout {
  width: number;
  height: number;
  /** Wrapped display lines, tabs expanded. */
  lines: string[];
  fontSize: number;
  padding: number;
  charWidth: number;
  lineHeight: number;
  gutterWidth: number;
  chromeHeight: number;
  /** Where the code text starts (top-left of the first line's cell). */
  codeX: number;
  codeY: number;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

/**
 * Hard-wraps every line at `maxChars` characters (no word breaking - code has
 * no reliable word boundaries). CRLF is normalized, tabs become two spaces so
 * columns stay aligned, and a trailing newline keeps its empty last line.
 */
export function wrapCodeLines(code: string, maxChars: number): string[] {
  const limit = Math.max(1, Math.floor(Number.isFinite(maxChars) ? maxChars : 1));
  const normalized = code.replace(/\r\n?/g, "\n").replace(/\t/g, "  ");
  const lines: string[] = [];
  for (const line of normalized.split("\n")) {
    if (line.length <= limit) {
      lines.push(line);
      continue;
    }
    for (let start = 0; start < line.length; start += limit) {
      lines.push(line.slice(start, start + limit));
    }
  }
  return lines;
}

/** Canvas size and text metrics for a snippet; all values are whole pixels. */
export function computeCodeImageLayout(
  code: string,
  options: CodeImageOptions,
  maxChars: number = CODE_IMAGE_MAX_CHARS,
): CodeImageLayout {
  const fontSize = Math.round(clamp(options.fontSize, MIN_FONT_SIZE, MAX_FONT_SIZE));
  const padding = Math.round(clamp(options.padding, 0, MAX_PADDING));
  const charWidth = fontSize * CHAR_WIDTH_RATIO;
  const lineHeight = Math.round(fontSize * LINE_HEIGHT_RATIO);
  const lines = wrapCodeLines(code, maxChars);
  const digits = String(lines.length).length;
  // Number + breathing room before the code column.
  const gutterWidth = options.lineNumbers ? Math.ceil((digits + 2) * charWidth) : 0;
  const chromeHeight = options.windowChrome ? Math.round(fontSize * CHROME_HEIGHT_RATIO) : 0;
  const longest = lines.reduce((max, line) => Math.max(max, line.length), 0);

  return {
    width: Math.ceil(padding * 2 + gutterWidth + Math.max(1, longest) * charWidth),
    height: Math.ceil(padding * 2 + chromeHeight + lines.length * lineHeight),
    lines,
    fontSize,
    padding,
    charWidth,
    lineHeight,
    gutterWidth,
    chromeHeight,
    codeX: padding + gutterWidth,
    codeY: padding + chromeHeight,
  };
}
