import { describe, expect, it } from "vitest";
import {
  bytesToBase64,
  jwkToJson,
  PKCS8_LABEL,
  pkcs8ToPem,
  SPKI_LABEL,
  spkiToPem,
  toPem,
  wrapBase64,
} from "./key-format";

describe("bytesToBase64", () => {
  it("encodes bytes with padding", () => {
    const encode = (text: string) => bytesToBase64(new TextEncoder().encode(text));
    expect(encode("")).toBe("");
    expect(encode("f")).toBe("Zg==");
    expect(encode("fo")).toBe("Zm8=");
    expect(encode("foo")).toBe("Zm9v");
    expect(encode("hello")).toBe("aGVsbG8=");
    expect(bytesToBase64(new Uint8Array([1, 2, 3]))).toBe("AQID");
  });

  it("accepts ArrayBuffers", () => {
    expect(bytesToBase64(new Uint8Array([1, 2, 3]).buffer)).toBe("AQID");
  });
});

describe("wrapBase64", () => {
  it("wraps at 64 characters per line", () => {
    const lines = wrapBase64("a".repeat(130)).split("\n");
    expect(lines.map((line) => line.length)).toEqual([64, 64, 2]);
    expect(lines.join("")).toBe("a".repeat(130));
  });

  it("strips existing whitespace and supports a custom width", () => {
    expect(wrapBase64("ab cd\nef")).toBe("abcdef");
    expect(wrapBase64("abcdef", 4)).toBe("abcd\nef");
    expect(wrapBase64("abcdef", 0)).toBe("abcdef");
  });

  it("handles empty input", () => {
    expect(wrapBase64("")).toBe("");
  });
});

describe("PEM formatting", () => {
  it("adds the requested header and footer", () => {
    expect(toPem("AQID", "TEST KEY")).toBe("-----BEGIN TEST KEY-----\nAQID\n-----END TEST KEY-----");
  });

  it("formats PKCS#8 private keys", () => {
    const pem = pkcs8ToPem(new Uint8Array([1, 2, 3]));
    expect(PKCS8_LABEL).toBe("PRIVATE KEY");
    expect(pem).toBe("-----BEGIN PRIVATE KEY-----\nAQID\n-----END PRIVATE KEY-----");
    expect(pem.startsWith("-----BEGIN PRIVATE KEY-----")).toBe(true);
    expect(pem.endsWith("-----END PRIVATE KEY-----")).toBe(true);
  });

  it("formats SPKI public keys", () => {
    const pem = spkiToPem(new Uint8Array([1, 2, 3, 4]));
    expect(SPKI_LABEL).toBe("PUBLIC KEY");
    expect(pem).toBe("-----BEGIN PUBLIC KEY-----\nAQIDBA==\n-----END PUBLIC KEY-----");
  });

  it("wraps long bodies at 64 columns between the header and footer", () => {
    const pem = pkcs8ToPem(new Uint8Array(100).fill(7));
    const lines = pem.split("\n");
    expect(lines[0]).toBe("-----BEGIN PRIVATE KEY-----");
    expect(lines.at(-1)).toBe("-----END PRIVATE KEY-----");
    for (const line of lines.slice(1, -1)) expect(line.length).toBeLessThanOrEqual(64);
  });
});

describe("jwkToJson", () => {
  it("passes the JWK through as pretty JSON", () => {
    const jwk = { kty: "RSA", n: "abc", e: "AQAB" };
    const json = jwkToJson(jwk);
    expect(json).toContain("\n");
    expect(JSON.parse(json)).toEqual(jwk);
  });

  it("keeps unknown members untouched", () => {
    const jwk = { kty: "EC", crv: "P-256", x: "x", y: "y", kid: "key-1" };
    expect(JSON.parse(jwkToJson(jwk))).toEqual(jwk);
  });
});
