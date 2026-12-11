/**
 * Barcode encoders (Code 39, EAN-13, UPC-A) that return module bits.
 * A bit is one narrow module: 1 = bar, 0 = space.
 */

/**
 * Code 39 pattern table. Each entry is 9 elements in draw order
 * (bar, space, bar, space, …, bar) where 1 = wide and 0 = narrow.
 * The "*" entry is the mandatory start/stop character.
 */
export const CODE39_ALPHABET: Record<string, string> = {
  "0": "000110100",
  "1": "100100001",
  "2": "001100001",
  "3": "101100000",
  "4": "000110001",
  "5": "100110000",
  "6": "001110000",
  "7": "000100101",
  "8": "100100100",
  "9": "001100100",
  A: "100001001",
  B: "001001001",
  C: "101001000",
  D: "000011001",
  E: "100011000",
  F: "001011000",
  G: "000001101",
  H: "100001100",
  I: "001001100",
  J: "000011100",
  K: "100000011",
  L: "001000011",
  M: "101000010",
  N: "000010011",
  O: "100010010",
  P: "001010010",
  Q: "000000111",
  R: "100000110",
  S: "001000110",
  T: "000010110",
  U: "110000001",
  V: "011000001",
  W: "111000000",
  X: "010010001",
  Y: "110010000",
  Z: "011010000",
  " ": "011000100",
  "-": "010000101",
  ".": "110000100",
  $: "010101000",
  "/": "010100010",
  "+": "010001010",
  "%": "000101010",
  "*": "010010100",
};

/** Wide elements are 3 narrow modules wide (within the 2:1–3:1 spec range). */
const CODE39_WIDE = 3;
const CODE39_NARROW = 1;

/** Expand a 9-element Code 39 pattern into narrow modules. */
function code39Modules(pattern: string): number[] {
  const modules: number[] = [];
  for (let index = 0; index < pattern.length; index += 1) {
    const width = pattern[index] === "1" ? CODE39_WIDE : CODE39_NARROW;
    // Elements alternate bar/space starting with a bar.
    modules.push(...Array<number>(width).fill(index % 2 === 0 ? 1 : 0));
  }
  return modules;
}

export function encodeCode39(text: string): { bits: number[]; text: string } {
  const normalized = text.toUpperCase();
  if (normalized.trim().length === 0) throw new Error("Enter something to encode first.");
  for (const char of normalized) {
    if (char === "*") {
      throw new Error("Code 39 adds the * start/stop characters automatically — remove it from the value.");
    }
    if (!CODE39_ALPHABET[char]) {
      throw new Error(`Code 39 can't encode “${char}” — use 0-9, A-Z, space, -, ., $, /, + or %.`);
    }
  }

  const bits: number[] = [];
  const sequence = `*${normalized}*`;
  for (let index = 0; index < sequence.length; index += 1) {
    // One narrow space between characters; patterns always start and end with a bar.
    if (index > 0) bits.push(0);
    bits.push(...code39Modules(CODE39_ALPHABET[sequence[index]]));
  }
  return { bits, text: normalized };
}

/** Right-hand (odd parity) EAN digit patterns. */
const EAN_R = [
  "1110010",
  "1100110",
  "1101100",
  "1000010",
  "1011100",
  "1001110",
  "1010000",
  "1000100",
  "1001000",
  "1110100",
];

/** Left-hand odd parity: the bitwise complement of R. */
const EAN_L = EAN_R.map((code) => code.replace(/[01]/g, (bit) => (bit === "1" ? "0" : "1")));
/** Left-hand even parity: R reversed. */
const EAN_G = EAN_R.map((code) => [...code].reverse().join(""));

/** Which left half (digits 2-7) uses G instead of L, keyed by the first digit. */
const EAN13_PARITY = [
  "000000",
  "001011",
  "001101",
  "001110",
  "010011",
  "011001",
  "011100",
  "010101",
  "010110",
  "011010",
];

const toModules = (code: string): number[] => [...code].map(Number);

/** Standard EAN-13/UPC-A check digit: odd positions ×1, even positions ×3. */
export function ean13CheckDigit(digits12: string): number {
  if (!/^\d{12}$/.test(digits12)) throw new Error("The check digit needs exactly 12 digits.");
  let sum = 0;
  for (let index = 0; index < digits12.length; index += 1) {
    sum += Number(digits12[index]) * (index % 2 === 0 ? 1 : 3);
  }
  return (10 - (sum % 10)) % 10;
}

export function encodeEan13(digits12or13: string): { bits: number[]; text: string } {
  const digits = digits12or13.trim();
  if (digits.length === 0) throw new Error("Enter something to encode first.");
  if (!/^\d+$/.test(digits)) throw new Error("EAN-13 uses digits only.");
  if (digits.length !== 12 && digits.length !== 13) {
    throw new Error("EAN-13 needs 12 digits (the check digit is added) or 13 digits with a valid check digit.");
  }

  const base = digits.slice(0, 12);
  const check = ean13CheckDigit(base);
  if (digits.length === 13 && Number(digits[12]) !== check) {
    throw new Error(`That check digit is wrong — the last digit should be ${check}.`);
  }
  const text = `${base}${check}`;

  const parity = EAN13_PARITY[Number(text[0])];
  const bits: number[] = [1, 0, 1];
  for (let index = 1; index <= 6; index += 1) {
    const digit = Number(text[index]);
    bits.push(...toModules(parity[index - 1] === "1" ? EAN_G[digit] : EAN_L[digit]));
  }
  bits.push(0, 1, 0, 1, 0);
  for (let index = 7; index <= 12; index += 1) {
    bits.push(...toModules(EAN_R[Number(text[index])]));
  }
  bits.push(1, 0, 1);
  return { bits, text };
}

export function encodeUpcA(digits11or12: string): { bits: number[]; text: string } {
  const digits = digits11or12.trim();
  if (digits.length === 0) throw new Error("Enter something to encode first.");
  if (!/^\d+$/.test(digits)) throw new Error("UPC-A uses digits only.");
  if (digits.length !== 11 && digits.length !== 12) {
    throw new Error("UPC-A needs 11 digits (the check digit is added) or 12 digits with a valid check digit.");
  }
  // UPC-A is EAN-13 with a leading 0.
  const encoded = encodeEan13(`0${digits}`);
  return { bits: encoded.bits, text: encoded.text.slice(1) };
}

export type BarcodeType = "code39" | "ean13" | "upca";

export function encodeBarcode(type: BarcodeType, value: string): { bits: number[]; text: string } {
  switch (type) {
    case "code39":
      return encodeCode39(value);
    case "ean13":
      return encodeEan13(value);
    case "upca":
      return encodeUpcA(value);
    default:
      throw new Error("Unsupported barcode type.");
  }
}
