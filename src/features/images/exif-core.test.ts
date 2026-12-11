import { describe, expect, it } from "vitest";
import { parseExif } from "./exif-core";

/* ------------------------------------------------------------------ */
/* A tiny TIFF writer so tests can build real EXIF bytes in either     */
/* byte order without depending on a fixture file.                     */
/* ------------------------------------------------------------------ */

interface EntrySpec {
  tag: number;
  /** TIFF type: 2 ASCII, 3 SHORT, 4 LONG, 5 RATIONAL. */
  type: 2 | 3 | 4 | 5;
  /** A string for ASCII, otherwise flat numbers (rationals as num/den pairs). */
  values: string | number[];
}

interface EncodedEntry {
  spec: EntrySpec;
  count: number;
  bytes: number[];
}

interface IfdPlan {
  entries: EncodedEntry[];
  size: number;
}

const align2 = (value: number) => value + (value % 2);

function encodeValues(spec: EntrySpec, littleEndian: boolean): { count: number; bytes: number[] } {
  const bytes: number[] = [];
  const push16 = (value: number) =>
    littleEndian
      ? bytes.push(value & 0xff, (value >> 8) & 0xff)
      : bytes.push((value >> 8) & 0xff, value & 0xff);
  const push32 = (value: number) =>
    littleEndian
      ? bytes.push(value & 0xff, (value >>> 8) & 0xff, (value >>> 16) & 0xff, (value >>> 24) & 0xff)
      : bytes.push((value >>> 24) & 0xff, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff);

  if (typeof spec.values === "string") {
    for (const char of spec.values) bytes.push(char.charCodeAt(0) & 0xff);
    bytes.push(0);
    return { count: bytes.length, bytes };
  }
  for (const value of spec.values) {
    if (spec.type === 3) push16(value);
    else if (spec.type === 4 || spec.type === 5) push32(value);
    else throw new Error(`Unsupported test type ${spec.type}`);
  }
  const count = spec.type === 5 ? spec.values.length / 2 : spec.values.length;
  return { count, bytes };
}

function planIfd(specs: EntrySpec[], littleEndian: boolean): IfdPlan {
  const entries = specs.map((spec) => ({ spec, ...encodeValues(spec, littleEndian) }));
  const dataSize = entries.reduce(
    (sum, entry) => sum + (entry.bytes.length > 4 ? align2(entry.bytes.length) : 0),
    0,
  );
  return { entries, size: 2 + entries.length * 12 + 4 + dataSize };
}

function writeU16(out: number[], at: number, value: number, littleEndian: boolean): void {
  if (littleEndian) {
    out[at] = value & 0xff;
    out[at + 1] = (value >> 8) & 0xff;
  } else {
    out[at] = (value >> 8) & 0xff;
    out[at + 1] = value & 0xff;
  }
}

function writeU32(out: number[], at: number, value: number, littleEndian: boolean): void {
  if (littleEndian) {
    out[at] = value & 0xff;
    out[at + 1] = (value >>> 8) & 0xff;
    out[at + 2] = (value >>> 16) & 0xff;
    out[at + 3] = (value >>> 24) & 0xff;
  } else {
    out[at] = (value >>> 24) & 0xff;
    out[at + 1] = (value >>> 16) & 0xff;
    out[at + 2] = (value >>> 8) & 0xff;
    out[at + 3] = value & 0xff;
  }
}

function writeIfd(out: number[], offset: number, plan: IfdPlan, littleEndian: boolean): void {
  writeU16(out, offset, plan.entries.length, littleEndian);
  let dataOffset = offset + 2 + plan.entries.length * 12 + 4;
  plan.entries.forEach((entry, index) => {
    const entryOffset = offset + 2 + index * 12;
    writeU16(out, entryOffset, entry.spec.tag, littleEndian);
    writeU16(out, entryOffset + 2, entry.spec.type, littleEndian);
    writeU32(out, entryOffset + 4, entry.count, littleEndian);
    if (entry.bytes.length <= 4) {
      entry.bytes.forEach((byte, byteIndex) => {
        out[entryOffset + 8 + byteIndex] = byte;
      });
    } else {
      writeU32(out, entryOffset + 8, dataOffset, littleEndian);
      entry.bytes.forEach((byte, byteIndex) => {
        out[dataOffset + byteIndex] = byte;
      });
      dataOffset += align2(entry.bytes.length);
    }
  });
  writeU32(out, offset + 2 + plan.entries.length * 12, 0, littleEndian);
}

function buildTiff(
  littleEndian: boolean,
  ifd0: EntrySpec[],
  exif?: EntrySpec[],
  gps?: EntrySpec[],
): Uint8Array {
  const ifd0Specs = [...ifd0];
  if (exif) ifd0Specs.push({ tag: 0x8769, type: 4, values: [0] });
  if (gps) ifd0Specs.push({ tag: 0x8825, type: 4, values: [0] });

  const ifd0Plan = planIfd(ifd0Specs, littleEndian);
  const exifPlan = exif ? planIfd(exif, littleEndian) : null;
  const gpsPlan = gps ? planIfd(gps, littleEndian) : null;

  const ifd0Offset = 8;
  const exifOffset = ifd0Offset + ifd0Plan.size;
  const gpsOffset = exifOffset + (exifPlan?.size ?? 0);
  const total = gpsOffset + (gpsPlan?.size ?? 0);

  // Patch the sub-IFD pointers now that their offsets are known (LONG fits inline).
  for (const entry of ifd0Plan.entries) {
    if (entry.spec.tag === 0x8769) {
      entry.bytes = encodeValues({ ...entry.spec, values: [exifOffset] }, littleEndian).bytes;
    }
    if (entry.spec.tag === 0x8825) {
      entry.bytes = encodeValues({ ...entry.spec, values: [gpsOffset] }, littleEndian).bytes;
    }
  }

  const out = new Array<number>(total).fill(0);
  out[0] = littleEndian ? 0x49 : 0x4d;
  out[1] = littleEndian ? 0x49 : 0x4d;
  writeU16(out, 2, 42, littleEndian);
  writeU32(out, 4, ifd0Offset, littleEndian);
  writeIfd(out, ifd0Offset, ifd0Plan, littleEndian);
  if (exifPlan) writeIfd(out, exifOffset, exifPlan, littleEndian);
  if (gpsPlan) writeIfd(out, gpsOffset, gpsPlan, littleEndian);
  return Uint8Array.from(out);
}

function jpegWithExif(tiff: Uint8Array): Uint8Array {
  const payload = [0x45, 0x78, 0x69, 0x66, 0x00, 0x00, ...tiff];
  const length = payload.length + 2;
  return Uint8Array.from([
    0xff,
    0xd8,
    0xff,
    0xe1,
    (length >> 8) & 0xff,
    length & 0xff,
    ...payload,
    0xff,
    0xd9,
  ]);
}

/* ------------------------------------------------------------------ */

describe("parseExif", () => {
  it("reads IFD0, Exif and GPS tags from little-endian EXIF", () => {
    const tiff = buildTiff(
      true,
      [
        { tag: 0x010f, type: 2, values: "Acme" },
        { tag: 0x0110, type: 2, values: "PixelCam 3000" },
        { tag: 0x0112, type: 3, values: [6] },
      ],
      [
        { tag: 0x9003, type: 2, values: "2024:05:06 07:08:09" },
        { tag: 0x829a, type: 5, values: [1, 250] },
        { tag: 0x829d, type: 5, values: [28, 10] },
        { tag: 0x8827, type: 3, values: [400] },
        { tag: 0x920a, type: 5, values: [35, 1] },
        { tag: 0xa002, type: 4, values: [800] },
        { tag: 0xa003, type: 4, values: [600] },
      ],
      [
        { tag: 0x0001, type: 2, values: "N" },
        { tag: 0x0002, type: 5, values: [51, 1, 30, 1, 26, 1] },
        { tag: 0x0003, type: 2, values: "W" },
        { tag: 0x0004, type: 5, values: [0, 1, 7, 1, 39, 1] },
      ],
    );

    const result = parseExif(jpegWithExif(tiff));
    const tag = (name: string) => result.tags.find((entry) => entry.name === name)?.value;

    expect(tag("Make")).toBe("Acme");
    expect(tag("Model")).toBe("PixelCam 3000");
    expect(tag("Orientation")).toBe("Rotated 90° clockwise");
    expect(tag("DateTimeOriginal")).toBe("2024:05:06 07:08:09");
    expect(tag("ExposureTime")).toBe("1/250 s");
    expect(tag("FNumber")).toBe("f/2.8");
    expect(tag("ISO")).toBe("400");
    expect(tag("FocalLength")).toBe("35 mm");
    expect(tag("PixelXDimension")).toBe("800 px");
    expect(tag("PixelYDimension")).toBe("600 px");
    expect(tag("GPS latitude")).toBe("51.507222° N");
    expect(tag("GPS longitude")).toBe("0.127500° W");
    expect(result.gps?.lat).toBeCloseTo(51 + 30 / 60 + 26 / 3600, 6);
    expect(result.gps?.lon).toBeCloseTo(-(7 / 60 + 39 / 3600), 6);
  });

  it("reads big-endian EXIF with a south/east GPS fix", () => {
    const tiff = buildTiff(
      false,
      [
        { tag: 0x010f, type: 2, values: "Be Corp" },
        { tag: 0x0112, type: 3, values: [1] },
      ],
      [
        { tag: 0x829a, type: 5, values: [1, 125] },
        { tag: 0x829d, type: 5, values: [56, 10] },
      ],
      [
        { tag: 0x0001, type: 2, values: "S" },
        { tag: 0x0002, type: 5, values: [33, 1, 51, 1, 54, 1] },
        { tag: 0x0003, type: 2, values: "E" },
        { tag: 0x0004, type: 5, values: [151, 1, 12, 1, 36, 1] },
      ],
    );

    const result = parseExif(jpegWithExif(tiff));
    const tag = (name: string) => result.tags.find((entry) => entry.name === name)?.value;

    expect(tag("Make")).toBe("Be Corp");
    expect(tag("Orientation")).toBe("Normal");
    expect(tag("ExposureTime")).toBe("1/125 s");
    expect(tag("FNumber")).toBe("f/5.6");
    expect(result.gps?.lat).toBeCloseTo(-(33 + 51 / 60 + 54 / 3600), 6);
    expect(result.gps?.lon).toBeCloseTo(151 + 12 / 60 + 36 / 3600, 6);
  });

  it("returns no tags for input that isn't a JPEG with EXIF", () => {
    const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    expect(parseExif(new Uint8Array())).toEqual({ tags: [] });
    expect(parseExif(png)).toEqual({ tags: [] });
    expect(parseExif(Uint8Array.from([0xff, 0xd8, 0xff, 0xd9]))).toEqual({ tags: [] });
  });

  it("survives truncated and corrupt APP1 segments", () => {
    const valid = jpegWithExif(buildTiff(true, [{ tag: 0x010f, type: 2, values: "Acme" }]));
    const corrupted: Uint8Array[] = [
      valid.subarray(0, 12), // cut inside the TIFF header
      Uint8Array.from(valid), // patched below
      Uint8Array.from(valid),
      Uint8Array.from(valid),
    ];
    // The TIFF payload starts at byte 12: SOI + APP1 marker + length + "Exif\0\0".
    // Byte order no longer "II"/"MM".
    corrupted[1][12] = 0x58;
    corrupted[1][13] = 0x58;
    // TIFF magic 42 → 41.
    corrupted[2][14] = 41;
    corrupted[2][15] = 0;
    // IFD0 offset points past the end of the segment.
    corrupted[3][16] = 0xff;
    corrupted[3][17] = 0xff;
    corrupted[3][18] = 0xff;
    corrupted[3][19] = 0x7f;
    for (const bytes of corrupted) {
      expect(() => parseExif(bytes)).not.toThrow();
      expect(parseExif(bytes)).toEqual({ tags: [] });
    }
  });

  it("ignores an IFD with an absurd entry count and cyclic pointers", () => {
    // 8-byte TIFF header claiming 65535 IFD0 entries, with none present.
    const bogus = Uint8Array.from([0x49, 0x49, 42, 0, 8, 0, 0, 0, 0xff, 0xff]);
    expect(parseExif(jpegWithExif(bogus))).toEqual({ tags: [] });

    // A valid file whose Exif pointer points back at IFD0 must not loop.
    const tiff = buildTiff(true, [{ tag: 0x010f, type: 2, values: "Acme" }], [
      { tag: 0x829d, type: 5, values: [28, 10] },
    ]);
    const pointerEntry = 2 + 12; // second IFD0 entry: the Exif pointer
    tiff[8 + pointerEntry + 8] = 8;
    tiff[8 + pointerEntry + 9] = 0;
    tiff[8 + pointerEntry + 10] = 0;
    tiff[8 + pointerEntry + 11] = 0;
    expect(() => parseExif(jpegWithExif(tiff))).not.toThrow();
    expect(parseExif(jpegWithExif(tiff)).tags.map((tag) => tag.name)).toContain("Make");
  });

  it("stops at the first Exif APP1 when an earlier APP1 is something else", () => {
    const tiff = buildTiff(true, [{ tag: 0x010f, type: 2, values: "Acme" }]);
    const xmpPayload = [0x68, 0x74, 0x74, 0x70]; // "http" stand-in for XMP
    const xmpLength = xmpPayload.length + 2;
    const exif = jpegWithExif(tiff);
    const withXmp = Uint8Array.from([
      0xff,
      0xd8,
      0xff,
      0xe1,
      (xmpLength >> 8) & 0xff,
      xmpLength & 0xff,
      ...xmpPayload,
      ...exif.subarray(2),
    ]);
    expect(parseExif(withXmp).tags).toEqual([{ name: "Make", value: "Acme" }]);
  });
});
