import { describe, expect, it } from "vitest";
import {
  bytesToText,
  fromAsciiCodes,
  fromBinary,
  fromHex,
  fromHtmlEntities,
  fromMorse,
  fromOctal,
  fromUnicodeEscapes,
  rot13,
  textToBytes,
  toAsciiCodes,
  toBinary,
  toHex,
  toHtmlEntities,
  toMorse,
  toOctal,
  toUnicodeEscapes,
} from "./encoding";

describe("byte helpers", () => {
  it("round-trips UTF-8 text", () => {
    expect(bytesToText(textToBytes("héllo 😀"))).toBe("héllo 😀");
  });
});

describe("numeric bases", () => {
  it("round-trips hex, binary and octal", () => {
    const text = "Hi!";
    expect(fromHex(toHex(text))).toBe(text);
    expect(fromBinary(toBinary(text))).toBe(text);
    expect(fromOctal(toOctal(text))).toBe(text);
  });

  it("formats bytes padded and space-separated", () => {
    expect(toHex("A")).toBe("41");
    expect(toBinary("A")).toBe("01000001");
    expect(toOctal("A")).toBe("101");
  });

  it("accepts continuous input", () => {
    expect(fromHex("486921")).toBe("Hi!");
    expect(fromBinary("0100100001101001")).toBe("Hi");
  });

  it("rejects invalid digits", () => {
    expect(() => fromHex("zz")).toThrow();
    expect(() => fromBinary("0102")).toThrow();
  });
});

describe("ASCII codes", () => {
  it("round-trips decimal codes", () => {
    expect(toAsciiCodes("Hi")).toBe("72 105");
    expect(fromAsciiCodes("72 105")).toBe("Hi");
  });

  it("rejects out-of-range codes", () => {
    expect(() => fromAsciiCodes("72 300")).toThrow();
    expect(() => fromAsciiCodes("72 x")).toThrow();
  });
});

describe("unicode escapes", () => {
  it("round-trips including astral characters", () => {
    const text = "a😀é";
    const escaped = toUnicodeEscapes(text);
    expect(escaped).toContain("\\u00e9");
    expect(fromUnicodeEscapes(escaped)).toBe(text);
  });

  it("supports braced code points", () => {
    expect(fromUnicodeEscapes("\\u{1F600}")).toBe("😀");
  });
});

describe("HTML entities", () => {
  it("round-trips the common entities", () => {
    const text = `<a href="x">& 'ok'</a>`;
    const escaped = toHtmlEntities(text);
    expect(escaped).toContain("&lt;");
    expect(fromHtmlEntities(escaped)).toBe(text);
  });

  it("decodes numeric entities", () => {
    expect(fromHtmlEntities("&#65;&#x42;")).toBe("AB");
  });
});

describe("Morse code", () => {
  it("encodes letters and word gaps", () => {
    expect(toMorse("SOS")).toBe("... --- ...");
    expect(toMorse("HI THERE")).toBe(".... .. / - .... . .-. .");
  });

  it("decodes back", () => {
    expect(fromMorse(".... .. / - .... . .-. .")).toBe("HI THERE");
  });

  it("drops unsupported characters", () => {
    expect(toMorse("A€B")).toBe(".- -...");
  });
});

describe("rot13", () => {
  it("shifts letters and keeps case", () => {
    expect(rot13("Hello")).toBe("Uryyb");
    expect(rot13("Uryyb")).toBe("Hello");
  });

  it("leaves non-letters alone", () => {
    expect(rot13("abc 123!")).toBe("nop 123!");
  });
});
