/** PEM / JWK formatting helpers for the key generator (pure, unit-testable). */

export const PKCS8_LABEL = "PRIVATE KEY";
export const SPKI_LABEL = "PUBLIC KEY";

const BASE64_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

/** Standard padded base64 of raw bytes (no line breaks). */
export function bytesToBase64(bytes: Uint8Array | ArrayBuffer): string {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let output = "";
  for (let i = 0; i < view.length; i += 3) {
    const b0 = view[i];
    const b1 = i + 1 < view.length ? view[i + 1] : undefined;
    const b2 = i + 2 < view.length ? view[i + 2] : undefined;
    output += BASE64_ALPHABET[b0 >> 2];
    output += BASE64_ALPHABET[((b0 & 0x03) << 4) | ((b1 ?? 0) >> 4)];
    output += b1 === undefined ? "=" : BASE64_ALPHABET[((b1 & 0x0f) << 2) | ((b2 ?? 0) >> 6)];
    output += b2 === undefined ? "=" : BASE64_ALPHABET[b2 & 0x3f];
  }
  return output;
}

/** Wraps base64 at `width` characters per line (PEM uses 64). Whitespace is stripped first. */
export function wrapBase64(base64: string, width = 64): string {
  const clean = base64.replace(/\s+/g, "");
  if (width <= 0) return clean;
  const lines: string[] = [];
  for (let i = 0; i < clean.length; i += width) lines.push(clean.slice(i, i + width));
  return lines.join("\n");
}

/** Builds a PEM block: header, 64-column body, footer. */
export function toPem(base64: string, label: string): string {
  return `-----BEGIN ${label}-----\n${wrapBase64(base64, 64)}\n-----END ${label}-----`;
}

/** PKCS#8 private key DER → PEM. */
export function pkcs8ToPem(der: Uint8Array | ArrayBuffer): string {
  return toPem(bytesToBase64(der), PKCS8_LABEL);
}

/** SubjectPublicKeyInfo DER → PEM. */
export function spkiToPem(der: Uint8Array | ArrayBuffer): string {
  return toPem(bytesToBase64(der), SPKI_LABEL);
}

/** Pretty-printed JWK JSON (keys are passed through unchanged). */
export function jwkToJson(jwk: JsonWebKey): string {
  return JSON.stringify(jwk, null, 2);
}
