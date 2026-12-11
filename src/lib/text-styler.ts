/**
 * Text Styler core: slugs, Roman numerals, smart quotes and Unicode style
 * variants (pure, unit-testable).
 */

export interface StyledVariant {
  id: string;
  label: string;
  value: string;
}

/* ---------------------------------- Slug ---------------------------------- */

/** Lowercase, accent-stripped, punctuation collapsed to single dashes. */
export function toSlug(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/* ------------------------------ Roman numerals ----------------------------- */

const ROMAN_NUMERALS: Array<[number, string]> = [
  [1000, "M"],
  [900, "CM"],
  [500, "D"],
  [400, "CD"],
  [100, "C"],
  [90, "XC"],
  [50, "L"],
  [40, "XL"],
  [10, "X"],
  [9, "IX"],
  [5, "V"],
  [4, "IV"],
  [1, "I"],
];

const ROMAN_VALUES: Record<string, number> = {
  I: 1,
  V: 5,
  X: 10,
  L: 50,
  C: 100,
  D: 500,
  M: 1000,
};

// Only the standard subtractive forms: I, II, III, IV, V ... MMMCMXCIX.
const ROMAN_PATTERN = /^M{0,3}(?:CM|CD|D?C{0,3})(?:XC|XL|L?X{0,3})(?:IX|IV|V?I{0,3})$/;

/** Standard Roman numeral for 1..3999; throws a plain Error outside that range. */
export function toRoman(value: number): string {
  if (!Number.isInteger(value) || value < 1 || value > 3999) {
    throw new Error("Roman numerals cover whole numbers from 1 to 3999.");
  }

  let remaining = value;
  let result = "";
  for (const [amount, numeral] of ROMAN_NUMERALS) {
    while (remaining >= amount) {
      result += numeral;
      remaining -= amount;
    }
  }
  return result;
}

/** Parse a standard Roman numeral; null for anything non-standard (IIII, ABC, …). */
export function fromRoman(text: string): number | null {
  const numeral = text.trim().toUpperCase();
  if (!numeral || !ROMAN_PATTERN.test(numeral)) return null;

  let total = 0;
  for (let index = 0; index < numeral.length; index++) {
    const current = ROMAN_VALUES[numeral[index]];
    const next = ROMAN_VALUES[numeral[index + 1]] ?? 0;
    total += current < next ? -current : current;
  }
  return total;
}

/* ------------------------------- Smart quotes ------------------------------ */

const OPENING_CONTEXT = /[\s([{<«‹„“—–\-/]/u;

function opensQuote(previous: string | undefined, next: string | undefined): boolean {
  if (next === undefined || /\s/u.test(next)) return false;
  return previous === undefined || OPENING_CONTEXT.test(previous);
}

/** Straight quotes to curly ones, with apostrophes kept inside words. */
export function smartQuotes(text: string): string {
  const characters = [...text];

  return characters
    .map((character, index) => {
      const previous = characters[index - 1];
      const next = characters[index + 1];

      if (character === '"') {
        return opensQuote(previous, next) ? "“" : "”";
      }
      if (character === "'") {
        // Apostrophes: after a letter/digit (it's, dogs') or before a digit ('90s).
        if (previous !== undefined && /[\p{L}\p{N}]/u.test(previous)) return "’";
        if (next !== undefined && /\p{N}/u.test(next)) return "’";
        return opensQuote(previous, next) ? "‘" : "’";
      }
      return character;
    })
    .join("");
}

/* ----------------------------- Unicode styles ----------------------------- */

/**
 * Map ASCII letters (and optionally digits) onto a Unicode mathematical
 * alphanumeric block. `overrides` patches the block's unassigned holes.
 */
function mapAlphanumerics(
  text: string,
  upperBase: number,
  lowerBase: number,
  digitBase?: number,
  overrides: Record<string, string> = {},
): string {
  return [...text]
    .map((character) => {
      if (overrides[character]) return overrides[character];

      const code = character.codePointAt(0) ?? 0;
      if (code >= 0x41 && code <= 0x5a) return String.fromCodePoint(upperBase + code - 0x41);
      if (code >= 0x61 && code <= 0x7a) return String.fromCodePoint(lowerBase + code - 0x61);
      if (digitBase !== undefined && code >= 0x30 && code <= 0x39) {
        return String.fromCodePoint(digitBase + code - 0x30);
      }
      return character;
    })
    .join("");
}

const SMALL_CAPS: Record<string, string> = {
  a: "ᴀ",
  b: "ʙ",
  c: "ᴄ",
  d: "ᴅ",
  e: "ᴇ",
  f: "ꜰ",
  g: "ɢ",
  h: "ʜ",
  i: "ɪ",
  j: "ᴊ",
  k: "ᴋ",
  l: "ʟ",
  m: "ᴍ",
  n: "ɴ",
  o: "ᴏ",
  p: "ᴘ",
  q: "ǫ",
  r: "ʀ",
  s: "ꜱ",
  t: "ᴛ",
  u: "ᴜ",
  v: "ᴠ",
  w: "ᴡ",
  x: "x",
  y: "ʏ",
  z: "ᴢ",
};

function smallCaps(text: string): string {
  return [...text].map((character) => SMALL_CAPS[character.toLowerCase()] ?? character).join("");
}

function bubble(text: string): string {
  return [...text]
    .map((character) => {
      const code = character.codePointAt(0) ?? 0;
      if (code >= 0x41 && code <= 0x5a) return String.fromCodePoint(0x24b6 + code - 0x41);
      if (code >= 0x61 && code <= 0x7a) return String.fromCodePoint(0x24d0 + code - 0x61);
      if (code === 0x30) return "⓪";
      if (code >= 0x31 && code <= 0x39) return String.fromCodePoint(0x2460 + code - 0x31);
      return character;
    })
    .join("");
}

function fullwidth(text: string): string {
  return [...text]
    .map((character) => {
      const code = character.codePointAt(0) ?? 0;
      const isAsciiAlphanumeric =
        (code >= 0x41 && code <= 0x5a) ||
        (code >= 0x61 && code <= 0x7a) ||
        (code >= 0x30 && code <= 0x39);
      return isAsciiAlphanumeric ? String.fromCodePoint(code + 0xfee0) : character;
    })
    .join("");
}

function strikethrough(text: string): string {
  return [...text]
    .map((character) => (character === "\n" ? character : `${character}\u0336`))
    .join("");
}

const UPSIDE_DOWN: Record<string, string> = {
  a: "ɐ",
  b: "q",
  c: "ɔ",
  d: "p",
  e: "ǝ",
  f: "ɟ",
  g: "ƃ",
  h: "ɥ",
  i: "ᴉ",
  j: "ɾ",
  k: "ʞ",
  l: "l",
  m: "ɯ",
  n: "u",
  o: "o",
  p: "d",
  q: "b",
  r: "ɹ",
  s: "s",
  t: "ʇ",
  u: "n",
  v: "ʌ",
  w: "ʍ",
  x: "x",
  y: "ʎ",
  z: "z",
  A: "∀",
  B: "ᗺ",
  C: "Ɔ",
  D: "ᗡ",
  E: "Ǝ",
  F: "Ⅎ",
  G: "⅁",
  H: "H",
  I: "I",
  J: "ſ",
  K: "ʞ",
  L: "˥",
  M: "W",
  N: "N",
  O: "O",
  P: "Ԁ",
  Q: "Q",
  R: "ᴚ",
  S: "S",
  T: "┴",
  U: "∩",
  V: "Λ",
  W: "M",
  X: "X",
  Y: "⅄",
  Z: "Z",
  0: "0",
  1: "Ɩ",
  2: "ᄅ",
  3: "Ɛ",
  4: "ㄣ",
  5: "ϛ",
  6: "9",
  7: "ㄥ",
  8: "8",
  9: "6",
  ".": "˙",
  ",": "'",
  "'": ",",
  '"': "„",
  "?": "¿",
  "!": "¡",
  "(": ")",
  ")": "(",
  "[": "]",
  "]": "[",
  "{": "}",
  "}": "{",
  "<": ">",
  ">": "<",
  "&": "⅋",
  _: "‾",
};

function upsideDown(text: string): string {
  return [...text]
    .reverse()
    .map((character) => UPSIDE_DOWN[character] ?? character)
    .join("");
}

/** Every style variant for the given text, in display order. */
export function styledVariants(text: string): StyledVariant[] {
  return [
    { id: "bold", label: "Bold", value: mapAlphanumerics(text, 0x1d400, 0x1d41a, 0x1d7ce) },
    {
      id: "italic",
      label: "Italic",
      value: mapAlphanumerics(text, 0x1d434, 0x1d44e, undefined, { h: "ℎ" }),
    },
    {
      id: "bold-italic",
      label: "Bold italic",
      value: mapAlphanumerics(text, 0x1d468, 0x1d482, 0x1d7ce),
    },
    {
      id: "monospace",
      label: "Monospace",
      value: mapAlphanumerics(text, 0x1d670, 0x1d68a, 0x1d7f6),
    },
    { id: "small-caps", label: "Small caps", value: smallCaps(text) },
    { id: "bubble", label: "Bubble", value: bubble(text) },
    { id: "upside-down", label: "Upside down", value: upsideDown(text) },
    { id: "strikethrough", label: "Strikethrough", value: strikethrough(text) },
    { id: "fullwidth", label: "Fullwidth", value: fullwidth(text) },
    {
      id: "sans-serif-bold",
      label: "Sans-serif bold",
      value: mapAlphanumerics(text, 0x1d5d4, 0x1d5ee, 0x1d7ec),
    },
  ];
}
