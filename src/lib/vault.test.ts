import { describe, expect, it } from "vitest";
import {
  decryptBytes,
  decryptText,
  encryptBytes,
  encryptText,
  fromBase64,
  PAYLOAD_MAGIC,
  toBase64,
} from "./vault";

// Node 22 exposes the same WebCrypto globals the browser build uses, so these
// tests exercise the real PBKDF2 + AES-GCM path, not a mock.
const PASSWORD = "correct horse battery staple";

function sampleBytes(length: number): Uint8Array {
  return Uint8Array.from({ length }, (_, index) => (index * 37 + 11) % 256);
}

describe("vault", () => {
  it("round-trips unicode text", async () => {
    const text = "héllo wörld ✓ 你好 🌍 🔐";
    const payload = await encryptText(text, PASSWORD);
    expect(await decryptText(payload, PASSWORD)).toBe(text);
  });

  it("round-trips arbitrary bytes", async () => {
    const bytes = sampleBytes(1024);
    const payload = await encryptBytes(bytes, PASSWORD);
    expect(await decryptBytes(payload, PASSWORD)).toEqual(bytes);
  });

  it("starts with the OMNI1 magic header", async () => {
    const payload = await encryptText("hello", PASSWORD);
    expect(new TextDecoder().decode(payload.subarray(0, 5))).toBe(PAYLOAD_MAGIC);
  });

  it("produces different payloads for the same plaintext (random salt and IV)", async () => {
    const first = await encryptText("same message", PASSWORD);
    const second = await encryptText("same message", PASSWORD);
    expect(toBase64(first)).not.toBe(toBase64(second));
    expect(await decryptText(first, PASSWORD)).toBe("same message");
    expect(await decryptText(second, PASSWORD)).toBe("same message");
  });

  it("rejects the wrong password", async () => {
    const payload = await encryptText("secret", PASSWORD);
    await expect(decryptBytes(payload, "not the password")).rejects.toThrow(/wrong password/i);
  });

  it("rejects tampered ciphertext", async () => {
    const payload = await encryptBytes(sampleBytes(64), PASSWORD);
    const tampered = payload.slice();
    tampered[tampered.length - 1] ^= 0xff;
    await expect(decryptBytes(tampered, PASSWORD)).rejects.toThrow(/tampered|wrong password/i);
  });

  it("rejects truncated payloads", async () => {
    const payload = await encryptText("hello", PASSWORD);
    await expect(decryptBytes(payload.slice(0, 20), PASSWORD)).rejects.toThrow(/truncated|incomplete/i);
  });

  it("rejects payloads with a bad magic header", async () => {
    const payload = await encryptText("hello", PASSWORD);
    const badMagic = payload.slice();
    badMagic[0] = 0x00;
    await expect(decryptBytes(badMagic, PASSWORD)).rejects.toThrow(/vault payload/i);
    await expect(decryptBytes(new Uint8Array(), PASSWORD)).rejects.toThrow(/vault payload/i);
  });

  it("round-trips Base64, including whitespace-wrapped input", () => {
    const bytes = Uint8Array.from({ length: 256 }, (_, index) => index);
    expect(fromBase64(toBase64(bytes))).toEqual(bytes);
    expect(toBase64(new Uint8Array())).toBe("");
    expect(fromBase64("")).toEqual(new Uint8Array());
    expect(new TextDecoder().decode(fromBase64("aGVs\nbG8="))).toBe("hello");
  });

  it("rejects invalid Base64", () => {
    expect(() => fromBase64("not base64!")).toThrow(/base64/i);
  });
});
