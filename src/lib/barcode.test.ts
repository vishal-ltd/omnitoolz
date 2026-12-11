import { describe, expect, it } from "vitest";
import {
  CODE39_ALPHABET,
  encodeBarcode,
  encodeCode39,
  encodeEan13,
  encodeUpcA,
  ean13CheckDigit,
} from "./barcode";

/** Expand a Code 39 pattern the way a 1:3 narrow/wide symbol is drawn. */
function code39Modules(pattern: string): number[] {
  return [...pattern].flatMap((element, index) =>
    Array<number>(element === "1" ? 3 : 1).fill(index % 2 === 0 ? 1 : 0),
  );
}

describe("barcode", () => {
  describe("EAN-13", () => {
    it("computes the standard check digit", () => {
      // 400638133393 → check digit 1 (4006381333931).
      expect(ean13CheckDigit("400638133393")).toBe(1);
      expect(encodeEan13("4006381333931").text).toBe("4006381333931");
    });

    it("produces 95 modules with the standard guards", () => {
      const { bits } = encodeEan13("4006381333931");
      expect(bits).toHaveLength(95);
      expect(bits.slice(0, 3)).toEqual([1, 0, 1]);
      expect(bits.slice(45, 50)).toEqual([0, 1, 0, 1, 0]);
      expect(bits.slice(-3)).toEqual([1, 0, 1]);
    });

    it("appends the check digit to 12-digit input", () => {
      const { bits, text } = encodeEan13("400638133393");
      expect(text).toBe("4006381333931");
      expect(bits).toEqual(encodeEan13("4006381333931").bits);
    });

    it("rejects bad digits, wrong lengths and bad check digits", () => {
      expect(() => encodeEan13("40063813AB93")).toThrow(/digits only/i);
      expect(() => encodeEan13("12345")).toThrow(/12 digits/i);
      expect(() => encodeEan13("4006381333932")).toThrow(/check digit/i);
    });
  });

  describe("UPC-A", () => {
    it("equals EAN-13 with a leading zero", () => {
      const upc = encodeUpcA("03600029145");
      const ean = encodeEan13("003600029145");
      expect(upc.text).toBe("036000291452");
      expect(ean.text).toBe("0036000291452");
      expect(upc.bits).toEqual(ean.bits);
      expect(upc.bits).toHaveLength(95);
    });

    it("accepts a full 12-digit code", () => {
      expect(encodeUpcA("036000291452")).toEqual(encodeUpcA("03600029145"));
    });

    it("rejects bad input", () => {
      expect(() => encodeUpcA("0360002914X")).toThrow(/digits only/i);
      expect(() => encodeUpcA("123")).toThrow(/11 digits/i);
      expect(() => encodeUpcA("036000291453")).toThrow(/check digit/i);
    });
  });

  describe("Code 39", () => {
    it("starts and ends with the * pattern and is deterministic", () => {
      const startStop = code39Modules(CODE39_ALPHABET["*"]);
      const first = encodeCode39("hello 123");
      const second = encodeCode39("HELLO 123");
      expect(first.text).toBe("HELLO 123");
      expect(first.bits.slice(0, startStop.length)).toEqual(startStop);
      expect(first.bits.slice(-startStop.length)).toEqual(startStop);
      expect(first).toEqual(second);
    });

    it("throws for unsupported characters", () => {
      expect(() => encodeCode39("ABC@")).toThrow(/can't encode/i);
      expect(() => encodeCode39("A*B")).toThrow(/start\/stop/i);
      expect(() => encodeCode39("   ")).toThrow(/encode first/i);
    });
  });

  describe("encodeBarcode", () => {
    it("dispatches to the matching encoder", () => {
      expect(encodeBarcode("code39", "ABC")).toEqual(encodeCode39("ABC"));
      expect(encodeBarcode("ean13", "400638133393")).toEqual(encodeEan13("400638133393"));
      expect(encodeBarcode("upca", "03600029145")).toEqual(encodeUpcA("03600029145"));
    });
  });
});
