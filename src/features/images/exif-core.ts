/**
 * JPEG EXIF metadata reader (pure, unit-testable).
 *
 * Walks the TIFF structure inside a JPEG APP1 "Exif" segment: IFD0, the Exif
 * sub-IFD and the GPS sub-IFD. Every read is bounds-checked, so malformed
 * input yields an empty result instead of throwing.
 */

export interface ExifTag {
  name: string;
  value: string;
}

export interface ExifData {
  tags: ExifTag[];
  /** Signed decimal coordinates, present only when both axes parsed. */
  gps?: { lat: number; lon: number };
}

const TAG = {
  make: 0x010f,
  model: 0x0110,
  orientation: 0x0112,
  exifIfd: 0x8769,
  gpsIfd: 0x8825,
  exposureTime: 0x829a,
  fNumber: 0x829d,
  iso: 0x8827,
  dateTimeOriginal: 0x9003,
  focalLength: 0x920a,
  pixelX: 0xa002,
  pixelY: 0xa003,
  gpsLatitudeRef: 0x0001,
  gpsLatitude: 0x0002,
  gpsLongitudeRef: 0x0003,
  gpsLongitude: 0x0004,
} as const;

/** Bytes per TIFF field type (1 BYTE … 12 DOUBLE). */
const TYPE_SIZE: Record<number, number> = {
  1: 1,
  2: 1,
  3: 2,
  4: 4,
  5: 8,
  6: 1,
  7: 1,
  8: 2,
  9: 4,
  10: 8,
  11: 4,
  12: 8,
};

const MAX_ENTRIES = 1024;
const MAX_VALUE_BYTES = 1 << 20;
const MAX_IFDS = 8;

const ORIENTATIONS: Record<number, string> = {
  1: "Normal",
  2: "Mirrored horizontally",
  3: "Rotated 180°",
  4: "Mirrored vertically",
  5: "Mirrored, rotated 90° counter-clockwise",
  6: "Rotated 90° clockwise",
  7: "Mirrored, rotated 90° clockwise",
  8: "Rotated 90° counter-clockwise",
};

class Reader {
  private readonly view: DataView;
  readonly littleEndian: boolean;

  constructor(view: DataView, littleEndian: boolean) {
    this.view = view;
    this.littleEndian = littleEndian;
  }

  has(offset: number, length: number): boolean {
    return offset >= 0 && length >= 0 && offset + length <= this.view.byteLength;
  }

  u16(offset: number): number | null {
    return this.has(offset, 2) ? this.view.getUint16(offset, this.littleEndian) : null;
  }

  u32(offset: number): number | null {
    return this.has(offset, 4) ? this.view.getUint32(offset, this.littleEndian) : null;
  }

  bytes(offset: number, length: number): Uint8Array | null {
    if (!this.has(offset, length)) return null;
    return new Uint8Array(this.view.buffer, this.view.byteOffset + offset, length);
  }
}

interface IfdEntry {
  tag: number;
  type: number;
  count: number;
  /** Offset of the 4-byte value field inside the entry. */
  fieldOffset: number;
  /** Value of that field (a data offset when the value doesn't fit inline). */
  valueOffset: number;
}

/** Collect the entries of one IFD, guarding against cycles and truncation. */
function readIfd(reader: Reader, offset: number, visited: Set<number>): Map<number, IfdEntry> {
  const entries = new Map<number, IfdEntry>();
  if (visited.has(offset) || visited.size >= MAX_IFDS) return entries;
  visited.add(offset);
  const count = reader.u16(offset);
  if (count === null) return entries;
  const limit = Math.min(count, MAX_ENTRIES);
  for (let index = 0; index < limit; index++) {
    const fieldOffset = offset + 2 + index * 12;
    if (!reader.has(fieldOffset, 12)) break;
    const tag = reader.u16(fieldOffset);
    const type = reader.u16(fieldOffset + 2);
    const n = reader.u32(fieldOffset + 4);
    const valueOffset = reader.u32(fieldOffset + 8);
    if (tag === null || type === null || n === null || valueOffset === null) break;
    const size = TYPE_SIZE[type];
    if (!size || n === 0 || n > MAX_VALUE_BYTES / size) continue;
    if (!entries.has(tag)) {
      entries.set(tag, { tag, type, count: n, fieldOffset: fieldOffset + 8, valueOffset });
    }
  }
  return entries;
}

function entryBytes(reader: Reader, entry: IfdEntry): Uint8Array | null {
  const size = TYPE_SIZE[entry.type];
  if (!size) return null;
  const total = size * entry.count;
  if (total > MAX_VALUE_BYTES) return null;
  // Values of 4 bytes or less live inline in the entry's value field.
  return reader.bytes(total <= 4 ? entry.fieldOffset : entry.valueOffset, total);
}

function asciiValue(reader: Reader, entry: IfdEntry | undefined): string | null {
  if (!entry || (entry.type !== 1 && entry.type !== 2 && entry.type !== 7)) return null;
  const bytes = entryBytes(reader, entry);
  if (!bytes) return null;
  let end = bytes.length;
  for (let index = 0; index < bytes.length; index++) {
    if (bytes[index] === 0) {
      end = index;
      break;
    }
  }
  let text = "";
  for (let index = 0; index < end; index++) text += String.fromCharCode(bytes[index]);
  return text.trim() || null;
}

function numericValues(reader: Reader, entry: IfdEntry | undefined): number[] | null {
  if (!entry) return null;
  const bytes = entryBytes(reader, entry);
  if (!bytes) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const little = reader.littleEndian;
  const at = (index: number): number | null => {
    switch (entry.type) {
      case 1:
      case 7:
        return index < bytes.length ? bytes[index] : null;
      case 3:
        return index * 2 + 2 <= bytes.length ? view.getUint16(index * 2, little) : null;
      case 4:
        return index * 4 + 4 <= bytes.length ? view.getUint32(index * 4, little) : null;
      case 5: {
        if (index * 8 + 8 > bytes.length) return null;
        const numerator = view.getUint32(index * 8, little);
        const denominator = view.getUint32(index * 8 + 4, little);
        return denominator === 0 ? null : numerator / denominator;
      }
      case 6:
        return index < bytes.length ? (bytes[index] << 24) >> 24 : null;
      case 8:
        return index * 2 + 2 <= bytes.length ? view.getInt16(index * 2, little) : null;
      case 9:
        return index * 4 + 4 <= bytes.length ? view.getInt32(index * 4, little) : null;
      case 10: {
        if (index * 8 + 8 > bytes.length) return null;
        const numerator = view.getInt32(index * 8, little);
        const denominator = view.getInt32(index * 8 + 4, little);
        return denominator === 0 ? null : numerator / denominator;
      }
      case 11:
        return index * 4 + 4 <= bytes.length ? view.getFloat32(index * 4, little) : null;
      case 12:
        return index * 8 + 8 <= bytes.length ? view.getFloat64(index * 8, little) : null;
      default:
        return null;
    }
  };
  const values: number[] = [];
  for (let index = 0; index < entry.count; index++) values.push(at(index) ?? Number.NaN);
  return values;
}

function firstNumber(reader: Reader, entry: IfdEntry | undefined): number | null {
  const value = numericValues(reader, entry)?.[0];
  return value !== undefined && Number.isFinite(value) ? value : null;
}

function formatNumber(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return "";
  return String(Number(value.toFixed(decimals)));
}

function formatExposure(seconds: number): string | null {
  if (!Number.isFinite(seconds) || seconds <= 0) return null;
  if (seconds >= 1) return `${formatNumber(seconds, 2)} s`;
  const reciprocal = Math.round(1 / seconds);
  return reciprocal > 0 ? `1/${reciprocal} s` : null;
}

/** Degrees + minutes + seconds (already divided) to a signed decimal. */
function coordinate(values: number[] | null, reference: string | null): number | null {
  if (!values || values.length < 3) return null;
  const [degrees, minutes, seconds] = values;
  if (![degrees, minutes, seconds].every(Number.isFinite)) return null;
  if (degrees < 0 || minutes < 0 || seconds < 0) return null;
  let result = degrees + minutes / 60 + seconds / 3600;
  if (reference === "S" || reference === "W") result = -result;
  return result;
}

function formatCoordinate(value: number, axis: "lat" | "lon"): string {
  const hemisphere = axis === "lat" ? (value < 0 ? "S" : "N") : (value < 0 ? "W" : "E");
  return `${Math.abs(value).toFixed(6)}° ${hemisphere}`;
}

function parseTiff(tiff: Uint8Array): ExifData {
  const result: ExifData = { tags: [] };
  if (tiff.length < 8) return result;

  const littleEndian =
    tiff[0] === 0x49 && tiff[1] === 0x49
      ? true
      : tiff[0] === 0x4d && tiff[1] === 0x4d
        ? false
        : null;
  if (littleEndian === null) return result;

  const reader = new Reader(new DataView(tiff.buffer, tiff.byteOffset, tiff.byteLength), littleEndian);
  if (reader.u16(2) !== 42) return result;
  const ifd0Offset = reader.u32(4);
  if (ifd0Offset === null) return result;

  const seen = new Set<string>();
  const add = (name: string, value: string | null) => {
    if (!value || seen.has(name)) return;
    seen.add(name);
    result.tags.push({ name, value });
  };

  const visited = new Set<number>();
  const ifd0 = readIfd(reader, ifd0Offset, visited);

  add("Make", asciiValue(reader, ifd0.get(TAG.make)));
  add("Model", asciiValue(reader, ifd0.get(TAG.model)));
  const orientation = firstNumber(reader, ifd0.get(TAG.orientation));
  if (orientation !== null) add("Orientation", ORIENTATIONS[Math.round(orientation)] ?? null);

  const exifPointer = firstNumber(reader, ifd0.get(TAG.exifIfd));
  const exif =
    exifPointer !== null && exifPointer > 0 ? readIfd(reader, exifPointer, visited) : null;

  add("DateTimeOriginal", asciiValue(reader, exif?.get(TAG.dateTimeOriginal)));
  const exposure = firstNumber(reader, exif?.get(TAG.exposureTime));
  if (exposure !== null) add("ExposureTime", formatExposure(exposure));
  const fNumber = firstNumber(reader, exif?.get(TAG.fNumber));
  if (fNumber !== null) add("FNumber", `f/${formatNumber(fNumber, 1)}`);
  const iso = firstNumber(reader, exif?.get(TAG.iso));
  if (iso !== null) add("ISO", String(Math.round(iso)));
  const focalLength = firstNumber(reader, exif?.get(TAG.focalLength));
  if (focalLength !== null) add("FocalLength", `${formatNumber(focalLength, 1)} mm`);
  const pixelX = firstNumber(reader, exif?.get(TAG.pixelX)) ?? firstNumber(reader, ifd0.get(TAG.pixelX));
  if (pixelX !== null) add("PixelXDimension", `${Math.round(pixelX)} px`);
  const pixelY = firstNumber(reader, exif?.get(TAG.pixelY)) ?? firstNumber(reader, ifd0.get(TAG.pixelY));
  if (pixelY !== null) add("PixelYDimension", `${Math.round(pixelY)} px`);

  const gpsPointer = firstNumber(reader, ifd0.get(TAG.gpsIfd));
  if (gpsPointer !== null && gpsPointer > 0) {
    const gps = readIfd(reader, gpsPointer, visited);
    const latitude = coordinate(
      numericValues(reader, gps.get(TAG.gpsLatitude)),
      asciiValue(reader, gps.get(TAG.gpsLatitudeRef)),
    );
    const longitude = coordinate(
      numericValues(reader, gps.get(TAG.gpsLongitude)),
      asciiValue(reader, gps.get(TAG.gpsLongitudeRef)),
    );
    if (latitude !== null) add("GPS latitude", formatCoordinate(latitude, "lat"));
    if (longitude !== null) add("GPS longitude", formatCoordinate(longitude, "lon"));
    if (latitude !== null && longitude !== null) result.gps = { lat: latitude, lon: longitude };
  }

  return result;
}

/** Locate the TIFF payload of the first APP1 "Exif" segment, if any. */
function findExifSegment(data: Uint8Array): Uint8Array | null {
  if (data.length < 4 || data[0] !== 0xff || data[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 1 < data.length) {
    if (data[offset] !== 0xff) return null;
    // Fill bytes (0xFF) before a marker are legal.
    let markerStart = offset;
    let marker = data[markerStart + 1];
    while (marker === 0xff) {
      markerStart++;
      if (markerStart + 1 >= data.length) return null;
      marker = data[markerStart + 1];
    }
    offset = markerStart + 2;
    // Markers without a length field: TEM, restarts, SOI.
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) continue;
    // Start of scan / end of image: no metadata beyond this point.
    if (marker === 0xd9 || marker === 0xda) return null;
    if (offset + 2 > data.length) return null;
    const length = (data[offset] << 8) | data[offset + 1];
    if (length < 2 || offset + length > data.length) return null;
    if (
      marker === 0xe1 &&
      length >= 8 &&
      data[offset + 2] === 0x45 && // "Exif"
      data[offset + 3] === 0x78 &&
      data[offset + 4] === 0x69 &&
      data[offset + 5] === 0x66 &&
      data[offset + 6] === 0x00 &&
      data[offset + 7] === 0x00
    ) {
      return data.subarray(offset + 8, offset + length);
    }
    offset += length;
  }
  return null;
}

/**
 * Parse EXIF metadata out of JPEG bytes. Non-JPEG data (or a JPEG without an
 * Exif segment) returns `{ tags: [] }`; nothing here ever throws.
 */
export function parseExif(input: ArrayBuffer | Uint8Array): ExifData {
  const data = input instanceof Uint8Array ? input : new Uint8Array(input);
  const tiff = findExifSegment(data);
  return tiff ? parseTiff(tiff) : { tags: [] };
}
