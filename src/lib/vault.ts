/**
 * Encryption Vault payload helpers built on WebCrypto.
 *
 * Binary layout: "OMNI1" magic (5) + PBKDF2 salt (16) + AES-GCM IV (12) +
 * AES-256-GCM ciphertext (including its 16-byte authentication tag). The key
 * is derived from the password with PBKDF2-SHA-256 at 310,000 iterations.
 *
 * Works in browsers and Node 22+ (both expose globalThis.crypto).
 */

export const PAYLOAD_MAGIC = "OMNI1";

const MAGIC_BYTES = new TextEncoder().encode(PAYLOAD_MAGIC);
const SALT_BYTES = 16;
const IV_BYTES = 12;
const TAG_BYTES = 16;
const HEADER_BYTES = MAGIC_BYTES.length + SALT_BYTES + IV_BYTES;
const PBKDF2_ITERATIONS = 310_000;

function getCrypto(): Crypto {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj?.subtle) {
    throw new Error(
      "WebCrypto is unavailable here. Use a modern browser over HTTPS (or localhost).",
    );
  }
  return cryptoObj;
}

/** TS 5.7+ distinguishes ArrayBufferLike-backed views; WebCrypto wants BufferSource. */
function asBufferSource(bytes: Uint8Array): BufferSource {
  return bytes as unknown as BufferSource;
}

function hasMagic(payload: Uint8Array): boolean {
  return MAGIC_BYTES.every((byte, index) => payload[index] === byte);
}

export async function deriveKey(password: string, salt: Uint8Array): Promise<CryptoKey> {
  if (!password) throw new Error("Enter a password first.");
  const cryptoObj = getCrypto();
  const material = await cryptoObj.subtle.importKey(
    "raw",
    asBufferSource(new TextEncoder().encode(password)),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return cryptoObj.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: asBufferSource(salt),
      iterations: PBKDF2_ITERATIONS,
      hash: "SHA-256",
    },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function encryptBytes(plain: Uint8Array, password: string): Promise<Uint8Array> {
  const cryptoObj = getCrypto();
  const salt = cryptoObj.getRandomValues(new Uint8Array(SALT_BYTES));
  const iv = cryptoObj.getRandomValues(new Uint8Array(IV_BYTES));
  const key = await deriveKey(password, salt);
  const ciphertext = new Uint8Array(
    await cryptoObj.subtle.encrypt(
      { name: "AES-GCM", iv: asBufferSource(iv) },
      key,
      asBufferSource(plain),
    ),
  );

  const payload = new Uint8Array(HEADER_BYTES + ciphertext.length);
  payload.set(MAGIC_BYTES, 0);
  payload.set(salt, MAGIC_BYTES.length);
  payload.set(iv, MAGIC_BYTES.length + SALT_BYTES);
  payload.set(ciphertext, HEADER_BYTES);
  return payload;
}

export async function decryptBytes(payload: Uint8Array, password: string): Promise<Uint8Array> {
  if (payload.length < MAGIC_BYTES.length || !hasMagic(payload)) {
    throw new Error(
      "This doesn't look like an Encryption Vault payload. Paste the Base64 text or choose a .omni file produced by this tool.",
    );
  }
  if (payload.length < HEADER_BYTES + TAG_BYTES) {
    throw new Error(
      "This payload is truncated or incomplete. Copy the whole payload and try again.",
    );
  }

  const cryptoObj = getCrypto();
  const salt = payload.slice(MAGIC_BYTES.length, MAGIC_BYTES.length + SALT_BYTES);
  const iv = payload.slice(MAGIC_BYTES.length + SALT_BYTES, HEADER_BYTES);
  const ciphertext = payload.slice(HEADER_BYTES);
  const key = await deriveKey(password, salt);

  try {
    return new Uint8Array(
      await cryptoObj.subtle.decrypt(
        { name: "AES-GCM", iv: asBufferSource(iv) },
        key,
        asBufferSource(ciphertext),
      ),
    );
  } catch {
    throw new Error("Wrong password, or the payload was tampered with. Nothing was decrypted.");
  }
}

export async function encryptText(text: string, password: string): Promise<Uint8Array> {
  return encryptBytes(new TextEncoder().encode(text), password);
}

export async function decryptText(payload: Uint8Array, password: string): Promise<string> {
  const plain = await decryptBytes(payload, password);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(plain);
  } catch {
    throw new Error("The payload decrypted, but it isn't UTF-8 text. Decrypt it as a file instead.");
  }
}

export function toBase64(bytes: Uint8Array): string {
  let binary = "";
  // Chunked: spreading a whole file into fromCharCode would overflow the stack.
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

export function fromBase64(text: string): Uint8Array {
  const normalized = text.replace(/\s+/g, "");
  let binary: string;
  try {
    binary = atob(normalized);
  } catch {
    throw new Error("That isn't valid Base64. Paste the payload exactly as this tool produced it.");
  }
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}
