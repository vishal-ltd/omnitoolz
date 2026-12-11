import { describe, expect, it } from "vitest";
import {
  bytesToBase64Url,
  bytesToHex,
  NANOID_ALPHABET,
  nanoid,
  pick,
  randomBytes,
  randomFloat,
  randomHexColor,
  randomInt,
  randomString,
  rollDice,
  secretToken,
  shuffle,
  uniqueInts,
  type RandomSource,
} from "./random";

/** Small seeded PRNG (mulberry32) so tests are deterministic but varied. */
function mulberry32(seed: number): RandomSource {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("determinism", () => {
  it("replays the same sequence for the same seed", () => {
    const draw = (source: RandomSource) => Array.from({ length: 8 }, () => randomInt(0, 1000, source));
    expect(draw(mulberry32(123))).toEqual(draw(mulberry32(123)));
  });

  it("differs across seeds", () => {
    const draw = (source: RandomSource) => Array.from({ length: 8 }, () => randomInt(0, 1000, source));
    expect(draw(mulberry32(1))).not.toEqual(draw(mulberry32(2)));
  });
});

describe("randomInt", () => {
  it("hits the inclusive bounds at the source extremes", () => {
    expect(randomInt(1, 6, () => 0)).toBe(1);
    expect(randomInt(1, 6, () => 0.5)).toBe(4);
    expect(randomInt(1, 6, () => 0.999)).toBe(6);
  });

  it("swaps reversed bounds", () => {
    expect(randomInt(10, 5, () => 0)).toBe(5);
    expect(randomInt(10, 5, () => 0.999)).toBe(10);
  });

  it("stays inside the bounds for many seeded draws", () => {
    const source = mulberry32(7);
    for (let i = 0; i < 200; i++) {
      const value = randomInt(-3, 4, source);
      expect(Number.isInteger(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(-3);
      expect(value).toBeLessThanOrEqual(4);
    }
  });
});

describe("randomFloat", () => {
  it("interpolates between the bounds and rounds to the requested decimals", () => {
    expect(randomFloat(0, 10, 2, () => 0.5)).toBe(5);
    expect(randomFloat(10, 0, 2, () => 0.25)).toBe(2.5);
    expect(randomFloat(0, 1, 2, () => 0.333)).toBe(0.33);
    expect(randomFloat(-5, 5, 0, () => 0.55)).toBe(1);
  });

  it("stays inside the bounds for many seeded draws", () => {
    const source = mulberry32(21);
    for (let i = 0; i < 100; i++) {
      const value = randomFloat(-2.5, 3.5, 3, source);
      expect(value).toBeGreaterThanOrEqual(-2.5);
      expect(value).toBeLessThanOrEqual(3.5);
    }
  });
});

describe("pick", () => {
  it("returns null for an empty list", () => {
    expect(pick([], () => 0)).toBeNull();
  });

  it("picks the first and last items at the source extremes", () => {
    expect(pick(["a", "b", "c"], () => 0)).toBe("a");
    expect(pick(["a", "b", "c"], () => 0.999)).toBe("c");
  });
});

describe("shuffle", () => {
  it("returns a permutation without mutating the input", () => {
    const input = [1, 2, 3, 4, 5];
    const output = shuffle(input, mulberry32(1));
    expect(output).not.toBe(input);
    expect(input).toEqual([1, 2, 3, 4, 5]);
    expect([...output].sort((a, b) => a - b)).toEqual(input);
  });

  it("is deterministic per seed and varies across seeds", () => {
    const input = Array.from({ length: 10 }, (_, i) => i);
    expect(shuffle(input, mulberry32(42))).toEqual(shuffle(input, mulberry32(42)));
    expect(shuffle(input, mulberry32(1))).not.toEqual(shuffle(input, mulberry32(2)));
  });

  it("keeps duplicates as a permutation of a multiset", () => {
    const output = shuffle(["x", "x", "y"], mulberry32(3));
    expect([...output].sort()).toEqual(["x", "x", "y"]);
  });
});

describe("randomString", () => {
  it("builds a string of the requested length from the alphabet", () => {
    const value = randomString(24, "abc", mulberry32(9));
    expect(value).toHaveLength(24);
    expect(value).toMatch(/^[abc]+$/);
  });

  it("is deterministic and handles a zero length", () => {
    expect(randomString(8, "xy", () => 0)).toBe("xxxxxxxx");
    expect(randomString(0, "xy", () => 0)).toBe("");
  });

  it("rejects an empty alphabet when characters are needed", () => {
    expect(() => randomString(3, "", () => 0)).toThrow(Error);
  });
});

describe("randomHexColor", () => {
  it("formats a lowercase six-digit hex color", () => {
    expect(randomHexColor(mulberry32(11))).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("maps the source extremes to black and white", () => {
    expect(randomHexColor(() => 0)).toBe("#000000");
    expect(randomHexColor(() => 0.999)).toBe("#ffffff");
  });
});

describe("rollDice", () => {
  it("rolls the requested number of dice within range", () => {
    const rolls = rollDice(20, 6, mulberry32(5));
    expect(rolls).toHaveLength(6);
    for (const roll of rolls) {
      expect(Number.isInteger(roll)).toBe(true);
      expect(roll).toBeGreaterThanOrEqual(1);
      expect(roll).toBeLessThanOrEqual(20);
    }
  });

  it("handles deterministic and degenerate dice", () => {
    expect(rollDice(6, 3, () => 0)).toEqual([1, 1, 1]);
    expect(rollDice(1, 4, mulberry32(2))).toEqual([1, 1, 1, 1]);
    expect(rollDice(6, 0, () => 0)).toEqual([]);
  });
});

describe("uniqueInts", () => {
  it("returns distinct values inside the range", () => {
    const values = uniqueInts(5, 1, 10, mulberry32(3));
    expect(values).toHaveLength(5);
    expect(new Set(values).size).toBe(5);
    for (const value of values) {
      expect(value).toBeGreaterThanOrEqual(1);
      expect(value).toBeLessThanOrEqual(10);
    }
  });

  it("terminates with a constant source and still stays unique", () => {
    expect(uniqueInts(3, 1, 10, () => 0)).toEqual([1, 2, 3]);
    expect(new Set(uniqueInts(10, 1, 10, () => 0.5)).size).toBe(10);
  });

  it("covers the whole range when asked for every value", () => {
    const values = uniqueInts(4, 1, 4, mulberry32(8));
    expect([...values].sort((a, b) => a - b)).toEqual([1, 2, 3, 4]);
  });

  it("swaps reversed bounds", () => {
    for (const value of uniqueInts(3, 10, 1, mulberry32(4))) {
      expect(value).toBeGreaterThanOrEqual(1);
      expect(value).toBeLessThanOrEqual(10);
    }
  });

  it("throws when more unique values are requested than exist", () => {
    expect(() => uniqueInts(4, 1, 3, () => 0.5)).toThrow(Error);
    expect(() => uniqueInts(4, 1, 3, () => 0.5)).toThrow(/unique/i);
  });
});

describe("nanoid", () => {
  it("builds IDs of the requested length from the alphabet", () => {
    const id = nanoid(16, "abc", mulberry32(5));
    expect(id).toHaveLength(16);
    expect(id).toMatch(/^[abc]+$/);
  });

  it("uses the default NanoID alphabet when given it", () => {
    const id = nanoid(32, NANOID_ALPHABET, () => 0);
    expect(id).toBe("u".repeat(32));
    expect(new Set(nanoid(64, NANOID_ALPHABET, mulberry32(9))).size).toBeGreaterThan(1);
  });

  it("is deterministic per seed and validates the alphabet", () => {
    expect(nanoid(21, NANOID_ALPHABET, mulberry32(1))).toBe(
      nanoid(21, NANOID_ALPHABET, mulberry32(1)),
    );
    expect(nanoid(0, "abc", () => 0)).toBe("");
    expect(() => nanoid(4, "", () => 0)).toThrow(/alphabet/i);
  });
});

describe("randomBytes / encodings", () => {
  it("draws bytes across the full 0–255 range", () => {
    expect([...randomBytes(4, () => 0)]).toEqual([0, 0, 0, 0]);
    expect([...randomBytes(3, () => 0.999)]).toEqual([255, 255, 255]);
    expect(randomBytes(8, mulberry32(2))).toHaveLength(8);
    expect(randomBytes(-1, () => 0)).toHaveLength(0);
  });

  it("encodes bytes as lowercase HEX", () => {
    expect(bytesToHex(new Uint8Array([0, 15, 255, 16]))).toBe("000fff10");
    expect(bytesToHex(new Uint8Array([]))).toBe("");
  });

  it("encodes bytes as unpadded base64url", () => {
    const encode = (text: string) => bytesToBase64Url(new TextEncoder().encode(text));
    expect(encode("")).toBe("");
    expect(encode("f")).toBe("Zg");
    expect(encode("fo")).toBe("Zm8");
    expect(encode("foo")).toBe("Zm9v");
    expect(encode("hello")).toBe("aGVsbG8");
    expect(bytesToBase64Url(new Uint8Array([0]))).toBe("AA");
    expect(bytesToBase64Url(new Uint8Array([255]))).toBe("_w");
    expect(bytesToBase64Url(new Uint8Array([251, 255]))).toBe("-_8");
    expect(encode("<<??>>")).not.toMatch(/[+/=]/);
  });
});

describe("secretToken", () => {
  it("encodes the requested number of bytes as hex or base64url", () => {
    const hex = secretToken(16, "hex", mulberry32(3));
    expect(hex).toMatch(/^[0-9a-f]{32}$/);

    const base64 = secretToken(16, "base64url", mulberry32(3));
    expect(base64).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(base64).toHaveLength(22); // ceil(16 / 3) * 4 without padding

    expect(secretToken(4, "hex", () => 0)).toBe("00000000");
  });

  it("is deterministic per seed", () => {
    expect(secretToken(24, "base64url", mulberry32(11))).toBe(
      secretToken(24, "base64url", mulberry32(11)),
    );
    expect(secretToken(24, "base64url", mulberry32(11))).not.toBe(
      secretToken(24, "base64url", mulberry32(12)),
    );
  });
});
