/**
 * Random-value helpers with an injectable random source.
 *
 * Every helper takes a `RandomSource` (a function returning a number in
 * [0, 1)) instead of touching Math.random or crypto directly, so the same
 * code runs in the browser with a crypto source and in tests with a
 * deterministic one.
 */

export type RandomSource = () => number;

/** Clamps a source result into [0, 1) so a sloppy source can't break bounds. */
function fraction(source: RandomSource): number {
  const value = source();
  if (!Number.isFinite(value) || value <= 0) return 0;
  if (value >= 1) return 1 - Number.EPSILON;
  return value;
}

/** Inclusive random integer between min and max. Bounds are rounded; order doesn't matter. */
export function randomInt(min: number, max: number, source: RandomSource): number {
  let lo = Math.round(min);
  let hi = Math.round(max);
  if (lo > hi) [lo, hi] = [hi, lo];
  return lo + Math.floor(fraction(source) * (hi - lo + 1));
}

/** Random decimal between min and max, rounded to `decimals` places. Order doesn't matter. */
export function randomFloat(min: number, max: number, decimals: number, source: RandomSource): number {
  const lo = Math.min(min, max);
  const hi = Math.max(min, max);
  const digits = Number.isFinite(decimals) ? Math.max(0, Math.min(20, Math.floor(decimals))) : 0;
  const factor = 10 ** digits;
  const value = Math.round((lo + fraction(source) * (hi - lo)) * factor) / factor;
  return Math.min(hi, Math.max(lo, value));
}

/** One item from the list, or null when it's empty. */
export function pick<T>(items: T[], source: RandomSource): T | null {
  if (items.length === 0) return null;
  return items[randomInt(0, items.length - 1, source)];
}

/** Fisher–Yates shuffle on a copy; the input array is never mutated. */
export function shuffle<T>(items: T[], source: RandomSource): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(0, i, source);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** Random string of `length` characters drawn from `alphabet`. */
export function randomString(length: number, alphabet: string, source: RandomSource): string {
  const size = Math.max(0, Math.floor(length));
  if (size === 0) return "";
  const chars = [...alphabet];
  if (chars.length === 0) throw new Error("Alphabet must contain at least one character.");
  let result = "";
  for (let i = 0; i < size; i++) result += chars[randomInt(0, chars.length - 1, source)];
  return result;
}

/** The 64-character alphabet used by NanoID by default. */
export const NANOID_ALPHABET = "useandom-26T198340PX75pxJACKVERYMINDBUSHWOLF_GQZbfghjklqvwyzrict";

/** NanoID-style identifier: `length` characters drawn from a custom alphabet. */
export function nanoid(length: number, alphabet: string, source: RandomSource): string {
  return randomString(length, alphabet, source);
}

/** `length` random bytes (0–255) from the source. */
export function randomBytes(length: number, source: RandomSource): Uint8Array {
  const size = Math.max(0, Math.floor(length));
  const bytes = new Uint8Array(size);
  for (let i = 0; i < size; i++) bytes[i] = randomInt(0, 255, source);
  return bytes;
}

/** Lowercase HEX encoding of raw bytes. */
export function bytesToHex(bytes: Uint8Array): string {
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

const BASE64URL_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

/** Unpadded base64url encoding of raw bytes (RFC 4648 §5). */
export function bytesToBase64Url(bytes: Uint8Array): string {
  let output = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < bytes.length ? bytes[i + 1] : undefined;
    const b2 = i + 2 < bytes.length ? bytes[i + 2] : undefined;
    output += BASE64URL_ALPHABET[b0 >> 2];
    output += BASE64URL_ALPHABET[((b0 & 0x03) << 4) | ((b1 ?? 0) >> 4)];
    if (b1 === undefined) break;
    output += BASE64URL_ALPHABET[((b1 & 0x0f) << 2) | ((b2 ?? 0) >> 6)];
    if (b2 === undefined) break;
    output += BASE64URL_ALPHABET[b2 & 0x3f];
  }
  return output;
}

export type TokenEncoding = "hex" | "base64url";

/** Random secret token of `byteLength` bytes, encoded as hex or base64url. */
export function secretToken(
  byteLength: number,
  encoding: TokenEncoding,
  source: RandomSource,
): string {
  const bytes = randomBytes(byteLength, source);
  return encoding === "hex" ? bytesToHex(bytes) : bytesToBase64Url(bytes);
}

const HEX_DIGITS = "0123456789abcdef";

/** Random lowercase HEX color, e.g. #6d5ef0. */
export function randomHexColor(source: RandomSource): string {
  return `#${randomString(6, HEX_DIGITS, source)}`;
}

/** Rolls `count` dice with the given sides; returns each face (1..sides). */
export function rollDice(sides: number, count: number, source: RandomSource): number[] {
  const faces = Math.floor(sides);
  const rolls = Math.max(0, Math.floor(count));
  if (faces < 1) return [];
  return Array.from({ length: rolls }, () => randomInt(1, faces, source));
}

/**
 * `count` distinct integers inside [min, max]. Uses a sparse partial
 * Fisher–Yates shuffle so it always terminates, even with a constant source.
 * Throws when more values are requested than the range holds.
 */
export function uniqueInts(count: number, min: number, max: number, source: RandomSource): number[] {
  let lo = Math.round(min);
  let hi = Math.round(max);
  if (lo > hi) [lo, hi] = [hi, lo];
  const range = hi - lo + 1;
  const wanted = Math.max(0, Math.floor(count));
  if (wanted > range) {
    throw new Error(`Cannot pick ${wanted} unique values from ${range} available.`);
  }

  const swaps = new Map<number, number>();
  const result: number[] = [];
  for (let i = 0; i < wanted; i++) {
    const j = randomInt(i, range - 1, source);
    const atI = swaps.get(i) ?? i;
    const atJ = swaps.get(j) ?? j;
    swaps.set(i, atJ);
    swaps.set(j, atI);
    result.push(lo + atJ);
  }
  return result;
}
