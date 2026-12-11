/** Text encoding conversions (pure, unit-testable). Base32 lives in lib/base32. */

export function textToBytes(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

export function bytesToText(bytes: Uint8Array): string {
  return new TextDecoder().decode(bytes);
}

function bytesToBase(bytes: Uint8Array, radix: 2 | 8 | 16, group: number): string {
  return [...bytes]
    .map((byte) => byte.toString(radix).padStart(radix === 16 ? 2 : radix === 8 ? 3 : 8, "0"))
    .join(group > 0 ? " " : "")
    .trim();
}

function baseToBytes(input: string, radix: 2 | 8 | 16): Uint8Array {
  const clean = input.replace(/0x/gi, "").replace(/[\s,;]+/g, "");
  if (clean.length === 0) return new Uint8Array();
  const width = radix === 16 ? 2 : radix === 8 ? 3 : 8;
  const valid = radix === 2 ? /^[01]+$/ : radix === 8 ? /^[0-7]+$/ : /^[0-9a-f]+$/i;
  if (!valid.test(clean)) throw new Error(`That isn't valid base-${radix} input.`);
  // Left-pad to whole byte groups so "abc" (hex) and "101" (binary) parse.
  const padded = clean.padStart(Math.ceil(clean.length / width) * width, "0");
  const chunks = padded.match(new RegExp(`.{${width}}`, "g")) ?? [];
  const bytes = chunks.map((chunk) => Number.parseInt(chunk, radix));
  if (bytes.some((value) => Number.isNaN(value) || value > 255)) {
    throw new Error(`That isn't valid base-${radix} input.`);
  }
  return Uint8Array.from(bytes);
}

export function toHex(text: string, spaced = true): string {
  return bytesToBase(textToBytes(text), 16, spaced ? 1 : 0);
}

export function fromHex(input: string): string {
  return bytesToText(baseToBytes(input, 16));
}

export function toBinary(text: string, spaced = true): string {
  return bytesToBase(textToBytes(text), 2, spaced ? 1 : 0);
}

export function fromBinary(input: string): string {
  return bytesToText(baseToBytes(input, 2));
}

export function toOctal(text: string): string {
  return bytesToBase(textToBytes(text), 8, 1);
}

export function fromOctal(input: string): string {
  return bytesToText(baseToBytes(input, 8));
}

export function toAsciiCodes(text: string): string {
  return [...textToBytes(text)].join(" ");
}

export function fromAsciiCodes(input: string): string {
  const codes = input
    .trim()
    .split(/[\s,;]+/)
    .filter(Boolean)
    .map((part) => Number(part));
  if (codes.some((code) => !Number.isInteger(code) || code < 0 || code > 255)) {
    throw new Error("ASCII codes must be whole numbers between 0 and 255.");
  }
  return bytesToText(Uint8Array.from(codes));
}

export function toUnicodeEscapes(text: string): string {
  return Array.from(text)
    .map((char) => {
      const code = char.codePointAt(0)!;
      if (code <= 0xffff) return `\\u${code.toString(16).padStart(4, "0")}`;
      const adjusted = code - 0x10000;
      const high = 0xd800 + (adjusted >> 10);
      const low = 0xdc00 + (adjusted & 0x3ff);
      return `\\u${high.toString(16).padStart(4, "0")}\\u${low.toString(16).padStart(4, "0")}`;
    })
    .join("");
}

export function fromUnicodeEscapes(input: string): string {
  const normalized = input.replace(/\\u\{([0-9a-f]+)\}/gi, (_match, hex: string) => {
    const code = Number.parseInt(hex, 16);
    return Number.isFinite(code) ? String.fromCodePoint(code) : "";
  });
  return normalized.replace(/\\u([0-9a-f]{4})/gi, (_match, hex: string) =>
    String.fromCharCode(Number.parseInt(hex, 16)),
  );
}

const HTML_ENTITIES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function toHtmlEntities(text: string): string {
  return text.replace(/[&<>"']/g, (char) => HTML_ENTITIES[char] ?? char);
}

export function fromHtmlEntities(input: string): string {
  const named: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00A0" };
  return input
    .replace(/&#x([0-9a-f]+);/gi, (_match, hex: string) => String.fromCodePoint(Number.parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_match, dec: string) => String.fromCodePoint(Number(dec)))
    .replace(/&([a-z]+);/gi, (match, name: string) => named[name.toLowerCase()] ?? match);
}

const MORSE: Record<string, string> = {
  A: ".-", B: "-...", C: "-.-.", D: "-..", E: ".", F: "..-.", G: "--.", H: "....",
  I: "..", J: ".---", K: "-.-", L: ".-..", M: "--", N: "-.", O: "---", P: ".--.",
  Q: "--.-", R: ".-.", S: "...", T: "-", U: "..-", V: "...-", W: ".--", X: "-..-",
  Y: "-.--", Z: "--..",
  "0": "-----", "1": ".----", "2": "..---", "3": "...--", "4": "....-",
  "5": ".....", "6": "-....", "7": "--...", "8": "---..", "9": "----.",
  ".": ".-.-.-", ",": "--..--", "?": "..--..", "!": "-.-.--", "/": "-..-.",
  "-": "-....-", "(": "-.--.", ")": "-.--.-", "@": ".--.-.",
};

const MORSE_REVERSE: Record<string, string> = Object.fromEntries(
  Object.entries(MORSE).map(([char, code]) => [code, char]),
);

export function toMorse(text: string): string {
  return text
    .toUpperCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) =>
      Array.from(word)
        .map((char) => MORSE[char] ?? "")
        .filter(Boolean)
        .join(" "),
    )
    .join(" / ");
}

export function fromMorse(input: string): string {
  return input
    .trim()
    .split(/\s*\/\s*/)
    .map((word) =>
      word
        .split(/\s+/)
        .filter(Boolean)
        .map((code) => MORSE_REVERSE[code] ?? "")
        .join(""),
    )
    .join(" ");
}

export function rot13(text: string): string {
  return text.replace(/[a-z]/gi, (char) => {
    const base = char <= "Z" ? 65 : 97;
    return String.fromCharCode(((char.charCodeAt(0) - base + 13) % 26) + base);
  });
}
