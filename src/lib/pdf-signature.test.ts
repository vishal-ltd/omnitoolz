import { createHash, createVerify } from "node:crypto";
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import {
  certificateCommonName,
  coveredRangesBytes,
  findSignatureSpans,
  inspectSignatures,
} from "./pdf-signature";

let fixtureBytes: Uint8Array;

beforeAll(() => {
  const raw = readFileSync("src/lib/fixtures/signed-fixture.pdf");
  fixtureBytes = new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength);
});

const nodeDigest = async (data: Uint8Array, algorithm: string) =>
  new Uint8Array(createHash(algorithm.toLowerCase().replace("-", "") as "sha256" | "sha384" | "sha512").update(data).digest());

describe("findSignatureSpans", () => {
  it("finds the ByteRange + Contents pair in the fixture", () => {
    const spans = findSignatureSpans(fixtureBytes);
    expect(spans).toHaveLength(1);
    expect(spans[0].byteRange[0]).toBe(0);
    expect(spans[0].byteRange[2]).toBeGreaterThan(0);
    expect(spans[0].byteRange[3]).toBeGreaterThan(0);
    // Gap must not cover the whole file
    expect(spans[0].byteRange[2] + spans[0].byteRange[3]).toBe(fixtureBytes.length);
  });

  it("finds nothing in an unsigned PDF", () => {
    const plain = new TextEncoder().encode("%PDF-1.7\nno signatures here\n");
    expect(findSignatureSpans(plain)).toHaveLength(0);
  });
});

describe("inspectSignatures", () => {
  it("verifies integrity and the signature cryptographically on the fixture", async () => {
    const reports = await inspectSignatures(
      fixtureBytes,
      nodeDigest,
      async (spki, algorithmOid, signature, data) => {
        // Map OIDs to node algorithm names
        const nodeAlg =
          algorithmOid === "1.2.840.113549.1.1.1" || algorithmOid === "2.16.840.1.101.3.4.2.1"
            ? "sha256"
            : "sha256";
        const verifier = createVerify(nodeAlg === "sha256" ? "RSA-SHA256" : "RSA-SHA256");
        verifier.update(data);
        return verifier.verify(
          {
            key: spki as unknown as string,
            format: "der" as const,
            type: "spki" as const,
          },
          signature,
        );
      },
    );
    expect(reports).toHaveLength(1);
    const report = reports[0];
    expect(report.integrityOk).toBe(true);
    expect(report.signatureValid).toBe(true);
    expect(report.signer).toBe("Test Signer");
    // Exact UTCTime — the old SET-unwrapping bug prefixed DER garbage here.
    expect(report.signingTime).toBe("261025120000Z");
  });

  it("detects tampering — a flipped byte breaks the integrity check", async () => {
    const tampered = fixtureBytes.slice();
    // Flip a byte inside the first covered range (before the Contents gap)
    expect(findSignatureSpans(tampered)).toHaveLength(1);
    tampered[100] ^= 0xff; // inside the first covered range, well before the gap
    const reports = await inspectSignatures(tampered, nodeDigest, async () => false);
    expect(reports[0].integrityOk).toBe(false);
  });
});

describe("coveredRangesBytes", () => {
  it("joins the two segments in order", () => {
    const bytes = new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    // ByteRange [B1=0, L1=3, B2=7, L2=3] → [0..3) ∪ [7..10)
    const covered = coveredRangesBytes(bytes, [0, 3, 7, 3]);
    expect([...covered]).toEqual([0, 1, 2, 7, 8, 9]);
  });
});

describe("certificateCommonName", () => {
  // Minimal DER builder so the test does not need a real CA-issued fixture.
  const concat = (...parts: Uint8Array[]) => {
    const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
    let offset = 0;
    for (const part of parts) {
      out.set(part, offset);
      offset += part.length;
    }
    return out;
  };
  const tlv = (tag: number, content: Uint8Array) =>
    concat(Uint8Array.from([tag, content.length]), content);
  const seq = (...parts: Uint8Array[]) => tlv(0x30, concat(...parts));
  const set = (...parts: Uint8Array[]) => tlv(0x31, concat(...parts));
  const utf8 = (value: string) => tlv(0x0c, new TextEncoder().encode(value));
  const oidCn = Uint8Array.from([0x06, 0x03, 0x55, 0x04, 0x03]); // 2.5.4.3
  const name = (cn: string) => seq(set(seq(oidCn, utf8(cn))));

  it("returns the subject CN, not the issuer CN that comes first", () => {
    const sigAlg = seq(Uint8Array.from([0x06, 0x01, 0x2a]));
    const tbs = seq(
      tlv(0xa0, seq(tlv(0x02, Uint8Array.from([2])))), // version
      tlv(0x02, Uint8Array.from([1])), // serial
      sigAlg,
      name("Issuer CA"),
      seq(seq(), seq()), // validity
      name("Leaf Subject"),
      seq(seq()), // subjectPublicKeyInfo placeholder
    );
    const cert = seq(tbs, sigAlg, tlv(0x03, Uint8Array.from([0, 0])));
    expect(certificateCommonName(cert)).toBe("Leaf Subject");
  });

  it("returns null for garbage instead of throwing", () => {
    expect(certificateCommonName(Uint8Array.from([1, 2, 3]))).toBeNull();
  });
});
