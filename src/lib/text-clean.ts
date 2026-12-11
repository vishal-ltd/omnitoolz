/** Whitespace / punctuation cleanup core (pure, unit-testable). */

export interface CleanOptions {
  trimLines: boolean;
  collapseSpaces: boolean;
  removeBlankLines: boolean;
  joinLines: boolean;
  normalizePunctuation: boolean;
  stripInvisible: boolean;
  tabsToSpaces: boolean;
}

export const CLEAN_DEFAULTS: CleanOptions = {
  trimLines: true,
  collapseSpaces: true,
  removeBlankLines: true,
  joinLines: false,
  normalizePunctuation: false,
  stripInvisible: true,
  tabsToSpaces: true,
};

const INVISIBLE = /[\u200B-\u200D\u2060\uFEFF\u00AD]/g;

export function cleanText(input: string, options: CleanOptions = CLEAN_DEFAULTS): string {
  let text = input;

  if (options.stripInvisible) text = text.replace(INVISIBLE, "");
  if (options.tabsToSpaces) text = text.replace(/\t/g, "  ");
  if (options.normalizePunctuation) {
    text = text
      .replace(/[\u201C\u201D\u201E\u00AB\u00BB]/g, '"')
      .replace(/[\u2018\u2019\u201A]/g, "'")
      .replace(/[\u2013\u2014]/g, "-")
      .replace(/\u2026/g, "...")
      .replace(/\u00A0/g, " ");
  }
  if (options.joinLines) text = text.replace(/[ \t]*\r?\n[ \t]*/g, " ");
  if (options.collapseSpaces) text = text.replace(/[ \f\v]+/g, " ");
  if (options.trimLines) {
    text = text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .join("\n");
  }
  if (options.removeBlankLines) {
    text = text
      .split(/\r?\n/)
      .filter((line) => line.trim() !== "")
      .join("\n");
  }

  return text.trim();
}
