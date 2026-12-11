import { describe, expect, it } from "vitest";
import {
  DEFAULT_PASSPHRASE_OPTIONS,
  generatePassphrase,
  MAX_PASSPHRASE_WORDS,
  MIN_PASSPHRASE_WORDS,
  PASSPHRASE_WORDS,
  passphraseEntropyBits,
  WORDLIST_SIZE,
  type PassphraseOptions,
} from "./passphrase";

function options(patch: Partial<PassphraseOptions> = {}): PassphraseOptions {
  return { ...DEFAULT_PASSPHRASE_OPTIONS, ...patch };
}

/** Deterministic rng: yields the given values, then repeats the last one. */
function sequence(values: number[]) {
  let index = 0;
  return () => values[Math.min(index++, values.length - 1)];
}

describe("PASSPHRASE_WORDS", () => {
  it("has at least 256 unique lowercase words", () => {
    expect(PASSPHRASE_WORDS.length).toBeGreaterThanOrEqual(256);
    expect(new Set(PASSPHRASE_WORDS).size).toBe(PASSPHRASE_WORDS.length);
    for (const word of PASSPHRASE_WORDS) expect(word).toMatch(/^[a-z]+$/);
  });

  it("exposes the wordlist size", () => {
    expect(WORDLIST_SIZE).toBe(PASSPHRASE_WORDS.length);
  });
});

describe("generatePassphrase", () => {
  it("is deterministic with an injected rng", () => {
    const rng = sequence([0, 1, 2, 3, 4, 5, 6]);
    const passphrase = generatePassphrase(options({ words: 7 }), rng);
    expect(passphrase).toBe(PASSPHRASE_WORDS.slice(0, 7).join("-"));
  });

  it("respects the word count, separator and capitalization", () => {
    const passphrase = generatePassphrase(
      options({ words: 4, separator: " ", capitalize: true }),
      sequence([0, 10, 20, 30]),
    );
    const expected = [0, 10, 20, 30]
      .map((index) => {
        const word = PASSPHRASE_WORDS[index];
        return word.charAt(0).toUpperCase() + word.slice(1);
      })
      .join(" ");
    expect(passphrase).toBe(expected);
    expect(passphrase.split(" ")).toHaveLength(4);
  });

  it("appends a digit when asked", () => {
    const passphrase = generatePassphrase(
      options({ words: 4, appendNumber: true }),
      sequence([0, 0, 0, 0, 7]),
    );
    expect(passphrase).toBe(`${PASSPHRASE_WORDS[0]}-${PASSPHRASE_WORDS[0]}-${PASSPHRASE_WORDS[0]}-${PASSPHRASE_WORDS[0]}-7`);
  });

  it("joins directly with an empty separator", () => {
    const passphrase = generatePassphrase(
      options({ words: 4, separator: "" }),
      sequence([0, 1, 2, 3]),
    );
    expect(passphrase).toBe(PASSPHRASE_WORDS.slice(0, 4).join(""));
  });

  it("rejects word counts outside 4–12", () => {
    expect(() => generatePassphrase(options({ words: MIN_PASSPHRASE_WORDS - 1 }))).toThrow(RangeError);
    expect(() => generatePassphrase(options({ words: MAX_PASSPHRASE_WORDS + 1 }))).toThrow(RangeError);
    expect(() => generatePassphrase(options({ words: Number.NaN }))).toThrow(RangeError);
  });
});

describe("passphraseEntropyBits", () => {
  it("is words × log2(list size)", () => {
    expect(passphraseEntropyBits({ words: 7, appendNumber: false })).toBeCloseTo(
      7 * Math.log2(WORDLIST_SIZE),
      10,
    );
  });

  it("adds log2(10) for the appended digit", () => {
    const base = passphraseEntropyBits({ words: 7, appendNumber: false });
    expect(passphraseEntropyBits({ words: 7, appendNumber: true })).toBeCloseTo(
      base + Math.log2(10),
      10,
    );
  });

  it("clamps the count to the supported range", () => {
    expect(passphraseEntropyBits({ words: 0, appendNumber: false })).toBe(0);
    expect(passphraseEntropyBits({ words: 99, appendNumber: false })).toBeCloseTo(
      MAX_PASSPHRASE_WORDS * Math.log2(WORDLIST_SIZE),
      10,
    );
  });
});
