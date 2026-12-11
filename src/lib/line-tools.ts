/** Line-oriented text operations (pure, unit-testable). */

export type LineAction = "none" | "sort-asc" | "sort-desc" | "sort-length" | "shuffle" | "reverse";

export interface LineOptions {
  action: LineAction;
  unique: boolean;
  removeEmpty: boolean;
  trim: boolean;
  numberLines: boolean;
}

export const LINE_DEFAULTS: LineOptions = {
  action: "none",
  unique: false,
  removeEmpty: false,
  trim: false,
  numberLines: false,
};

/**
 * `random` is injectable so the shuffle can be tested deterministically.
 * Order of operations: trim → drop empties → dedupe → sort/shuffle → number.
 */
export function processLines(
  input: string,
  options: LineOptions = LINE_DEFAULTS,
  random: () => number = Math.random,
): string {
  let lines = input.split(/\r?\n/);
  if (options.trim) lines = lines.map((line) => line.trim());
  if (options.removeEmpty) lines = lines.filter((line) => line !== "");
  if (options.unique) lines = [...new Set(lines)];

  switch (options.action) {
    case "sort-asc":
      lines.sort((a, b) => a.localeCompare(b));
      break;
    case "sort-desc":
      lines.sort((a, b) => b.localeCompare(a));
      break;
    case "sort-length":
      lines.sort((a, b) => a.length - b.length || a.localeCompare(b));
      break;
    case "shuffle": {
      // Fisher–Yates; deterministic when `random` is.
      for (let i = lines.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [lines[i], lines[j]] = [lines[j], lines[i]];
      }
      break;
    }
    case "reverse":
      lines.reverse();
      break;
    case "none":
      break;
  }

  if (options.numberLines) lines = lines.map((line, index) => `${index + 1}. ${line}`);
  return lines.join("\n");
}
