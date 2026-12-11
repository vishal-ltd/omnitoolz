import { describe, expect, it } from "vitest";
import { detectPii, luhnValid, redactPii, type PiiMatch } from "./pii";

function types(matches: PiiMatch[]): string[] {
  return matches.map((match) => match.type);
}

describe("luhnValid", () => {
  it("accepts valid numbers with or without separators", () => {
    expect(luhnValid("4111 1111 1111 1111")).toBe(true);
    expect(luhnValid("4242-4242-4242-4242")).toBe(true);
    expect(luhnValid("4111111111111111")).toBe(true);
  });

  it("rejects invalid and too-short values", () => {
    expect(luhnValid("4111 1111 1111 1112")).toBe(false);
    expect(luhnValid("")).toBe(false);
    expect(luhnValid("7")).toBe(false);
    expect(luhnValid("not a number")).toBe(false);
  });
});

describe("detectPii", () => {
  it("finds email addresses", () => {
    const matches = detectPii("Mail jane.doe+tag@sub.example.co.uk, thanks.");
    expect(matches).toHaveLength(1);
    expect(matches[0]).toMatchObject({ type: "email", value: "jane.doe+tag@sub.example.co.uk" });
  });

  it("does not treat a bare local@host as an email", () => {
    expect(detectPii("jane@localhost is not an address")).toEqual([]);
  });

  it("finds plausible US SSNs and rejects impossible ones", () => {
    expect(types(detectPii("SSN: 123-45-6789"))).toEqual(["ssn"]);
    expect(detectPii("000-00-0000 666-12-3456 900-12-3456")).toEqual([]);
  });

  it("only accepts card-like numbers that pass Luhn", () => {
    expect(types(detectPii("card 4111 1111 1111 1111"))).toEqual(["card"]);
    expect(detectPii("card 4111 1111 1111 1112")).toEqual([]);
    expect(detectPii("card 0000 0000 0000 0000")).toEqual([]);
  });

  it("finds IPv4 addresses and rejects out-of-range octets", () => {
    expect(types(detectPii("host 192.168.0.1"))).toEqual(["ip"]);
    expect(detectPii("999.1.2.3 and 1.2.3")).toEqual([]);
  });

  it("finds phone numbers written with separators", () => {
    expect(types(detectPii("call (555) 123-4567"))).toEqual(["phone"]);
    expect(types(detectPii("call 555.123.4567"))).toEqual(["phone"]);
    expect(types(detectPii("call +1 555-123-4567"))).toEqual(["phone"]);
    expect(detectPii("order 12345")).toEqual([]);
  });

  it("finds URLs and trims trailing sentence punctuation", () => {
    const matches = detectPii("See https://example.com/a?b=1.");
    expect(matches).toHaveLength(1);
    expect(matches[0]).toMatchObject({ type: "url", value: "https://example.com/a?b=1" });
    expect(types(detectPii("go to www.example.org now"))).toEqual(["url"]);
  });

  it("keeps one match per overlapping span, preferring the specific type", () => {
    expect(types(detectPii("https://user@example.com/path"))).toEqual(["url"]);
    expect(types(detectPii("pay 4111 1111 1111 1111 now"))).toEqual(["card"]);
  });

  it("respects the enabled type list", () => {
    expect(types(detectPii("https://user@example.com", ["email"]))).toEqual(["email"]);
    expect(detectPii("https://example.com", ["email"])).toEqual([]);
  });

  it("returns matches in source order", () => {
    const matches = detectPii("192.168.0.1 then a@b.co then 555-123-4567");
    expect(types(matches)).toEqual(["ip", "email", "phone"]);
    const starts = matches.map((match) => match.start);
    expect(starts).toEqual([...starts].sort((a, b) => a - b));
  });
});

describe("redactPii", () => {
  it("replaces each type with its token", () => {
    const result = redactPii("Mail a@b.co from 192.168.0.1");
    expect(result.text).toBe("Mail [EMAIL] from [IP]");
    expect(result.counts.email).toBe(1);
    expect(result.counts.ip).toBe(1);
    expect(result.counts.phone).toBe(0);
  });

  it("uses a custom replacement for every match", () => {
    const result = redactPii("a@b.co and 192.168.0.1", { replacement: "[REDACTED]" });
    expect(result.text).toBe("[REDACTED] and [REDACTED]");
    expect(result.matches).toHaveLength(2);
  });

  it("leaves disabled types untouched", () => {
    const result = redactPii("a@b.co and 192.168.0.1", { types: ["email"] });
    expect(result.text).toBe("[EMAIL] and 192.168.0.1");
    expect(result.counts.ip).toBe(0);
  });

  it("returns the input unchanged when nothing matches", () => {
    const result = redactPii("just plain words");
    expect(result.text).toBe("just plain words");
    expect(result.matches).toEqual([]);
  });
});
