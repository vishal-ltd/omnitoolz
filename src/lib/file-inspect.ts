/** Pure helpers for the File Inspector tool: kind detection, duplicates, summaries. */

import { extensionOf } from "./utils";

export type FileCategory =
  | "image"
  | "video"
  | "audio"
  | "document"
  | "archive"
  | "code"
  | "data"
  | "font"
  | "other";

export interface FileKind {
  label: string;
  category: FileCategory;
}

/**
 * Extension wins over MIME: browsers guess MIME from the extension anyway, and
 * a renamed file keeps the type the user chose. MIME is only the fallback for
 * names without a known extension.
 */
const EXTENSION_KINDS: Record<string, FileKind> = {
  // Images
  png: { label: "PNG image", category: "image" },
  jpg: { label: "JPEG image", category: "image" },
  jpeg: { label: "JPEG image", category: "image" },
  jpe: { label: "JPEG image", category: "image" },
  gif: { label: "GIF image", category: "image" },
  webp: { label: "WebP image", category: "image" },
  avif: { label: "AVIF image", category: "image" },
  svg: { label: "SVG image", category: "image" },
  bmp: { label: "BMP image", category: "image" },
  ico: { label: "Icon", category: "image" },
  tif: { label: "TIFF image", category: "image" },
  tiff: { label: "TIFF image", category: "image" },
  heic: { label: "HEIC image", category: "image" },
  heif: { label: "HEIF image", category: "image" },

  // Video
  mp4: { label: "MP4 video", category: "video" },
  m4v: { label: "MP4 video", category: "video" },
  webm: { label: "WebM video", category: "video" },
  mov: { label: "MOV video", category: "video" },
  avi: { label: "AVI video", category: "video" },
  mkv: { label: "MKV video", category: "video" },
  ogv: { label: "OGV video", category: "video" },
  wmv: { label: "WMV video", category: "video" },
  flv: { label: "FLV video", category: "video" },

  // Audio
  mp3: { label: "MP3 audio", category: "audio" },
  wav: { label: "WAV audio", category: "audio" },
  ogg: { label: "OGG audio", category: "audio" },
  oga: { label: "OGG audio", category: "audio" },
  flac: { label: "FLAC audio", category: "audio" },
  m4a: { label: "M4A audio", category: "audio" },
  aac: { label: "AAC audio", category: "audio" },
  opus: { label: "Opus audio", category: "audio" },
  wma: { label: "WMA audio", category: "audio" },
  mid: { label: "MIDI", category: "audio" },
  midi: { label: "MIDI", category: "audio" },

  // Documents
  pdf: { label: "PDF document", category: "document" },
  doc: { label: "Word document", category: "document" },
  docx: { label: "Word document", category: "document" },
  odt: { label: "OpenDocument text", category: "document" },
  rtf: { label: "Rich text", category: "document" },
  txt: { label: "Text file", category: "document" },
  md: { label: "Markdown", category: "document" },
  markdown: { label: "Markdown", category: "document" },
  mdx: { label: "Markdown", category: "document" },
  tex: { label: "LaTeX source", category: "document" },
  epub: { label: "EPUB book", category: "document" },
  ppt: { label: "Presentation", category: "document" },
  pptx: { label: "Presentation", category: "document" },
  xls: { label: "Spreadsheet", category: "document" },
  xlsx: { label: "Spreadsheet", category: "document" },

  // Archives
  zip: { label: "ZIP archive", category: "archive" },
  tar: { label: "TAR archive", category: "archive" },
  gz: { label: "Gzip archive", category: "archive" },
  tgz: { label: "Gzip archive", category: "archive" },
  bz2: { label: "Bzip2 archive", category: "archive" },
  xz: { label: "XZ archive", category: "archive" },
  "7z": { label: "7-Zip archive", category: "archive" },
  rar: { label: "RAR archive", category: "archive" },
  zst: { label: "Zstandard archive", category: "archive" },
  jar: { label: "JAR archive", category: "archive" },

  // Code
  js: { label: "JavaScript", category: "code" },
  mjs: { label: "JavaScript", category: "code" },
  cjs: { label: "JavaScript", category: "code" },
  jsx: { label: "React JSX", category: "code" },
  ts: { label: "TypeScript", category: "code" },
  mts: { label: "TypeScript", category: "code" },
  cts: { label: "TypeScript", category: "code" },
  tsx: { label: "React TSX", category: "code" },
  css: { label: "CSS", category: "code" },
  scss: { label: "SCSS", category: "code" },
  sass: { label: "Sass", category: "code" },
  less: { label: "Less", category: "code" },
  html: { label: "HTML", category: "code" },
  htm: { label: "HTML", category: "code" },
  py: { label: "Python", category: "code" },
  rb: { label: "Ruby", category: "code" },
  go: { label: "Go", category: "code" },
  rs: { label: "Rust", category: "code" },
  java: { label: "Java", category: "code" },
  kt: { label: "Kotlin", category: "code" },
  kts: { label: "Kotlin", category: "code" },
  c: { label: "C source", category: "code" },
  h: { label: "C header", category: "code" },
  cpp: { label: "C++ source", category: "code" },
  cc: { label: "C++ source", category: "code" },
  cxx: { label: "C++ source", category: "code" },
  hpp: { label: "C++ header", category: "code" },
  cs: { label: "C#", category: "code" },
  php: { label: "PHP", category: "code" },
  swift: { label: "Swift", category: "code" },
  sh: { label: "Shell script", category: "code" },
  bash: { label: "Shell script", category: "code" },
  zsh: { label: "Shell script", category: "code" },
  ps1: { label: "PowerShell", category: "code" },
  bat: { label: "Batch script", category: "code" },
  cmd: { label: "Batch script", category: "code" },
  sql: { label: "SQL", category: "code" },
  vue: { label: "Vue component", category: "code" },
  svelte: { label: "Svelte component", category: "code" },
  astro: { label: "Astro component", category: "code" },
  lua: { label: "Lua", category: "code" },
  pl: { label: "Perl", category: "code" },
  dart: { label: "Dart", category: "code" },
  scala: { label: "Scala", category: "code" },

  // Data
  json: { label: "JSON data", category: "data" },
  jsonl: { label: "JSON Lines", category: "data" },
  ndjson: { label: "JSON Lines", category: "data" },
  csv: { label: "CSV data", category: "data" },
  tsv: { label: "TSV data", category: "data" },
  xml: { label: "XML data", category: "data" },
  yaml: { label: "YAML data", category: "data" },
  yml: { label: "YAML data", category: "data" },
  toml: { label: "TOML data", category: "data" },
  ini: { label: "Config file", category: "data" },
  cfg: { label: "Config file", category: "data" },
  conf: { label: "Config file", category: "data" },
  parquet: { label: "Parquet data", category: "data" },
  avro: { label: "Avro data", category: "data" },
  sqlite: { label: "SQLite database", category: "data" },
  db: { label: "SQLite database", category: "data" },
  log: { label: "Log file", category: "data" },

  // Fonts
  ttf: { label: "TTF font", category: "font" },
  otf: { label: "OTF font", category: "font" },
  woff: { label: "WOFF font", category: "font" },
  woff2: { label: "WOFF2 font", category: "font" },
  eot: { label: "EOT font", category: "font" },
};

const MIME_KINDS: Record<string, FileKind> = {
  "image/png": { label: "PNG image", category: "image" },
  "image/jpeg": { label: "JPEG image", category: "image" },
  "image/gif": { label: "GIF image", category: "image" },
  "image/webp": { label: "WebP image", category: "image" },
  "image/avif": { label: "AVIF image", category: "image" },
  "image/svg+xml": { label: "SVG image", category: "image" },
  "image/bmp": { label: "BMP image", category: "image" },
  "image/tiff": { label: "TIFF image", category: "image" },
  "image/x-icon": { label: "Icon", category: "image" },
  "image/vnd.microsoft.icon": { label: "Icon", category: "image" },
  "image/heic": { label: "HEIC image", category: "image" },
  "video/mp4": { label: "MP4 video", category: "video" },
  "video/webm": { label: "WebM video", category: "video" },
  "video/quicktime": { label: "MOV video", category: "video" },
  "video/x-msvideo": { label: "AVI video", category: "video" },
  "video/x-matroska": { label: "MKV video", category: "video" },
  "video/ogg": { label: "OGV video", category: "video" },
  "audio/mpeg": { label: "MP3 audio", category: "audio" },
  "audio/wav": { label: "WAV audio", category: "audio" },
  "audio/x-wav": { label: "WAV audio", category: "audio" },
  "audio/ogg": { label: "OGG audio", category: "audio" },
  "audio/flac": { label: "FLAC audio", category: "audio" },
  "audio/mp4": { label: "M4A audio", category: "audio" },
  "audio/aac": { label: "AAC audio", category: "audio" },
  "audio/webm": { label: "WebM audio", category: "audio" },
  "audio/opus": { label: "Opus audio", category: "audio" },
  "application/pdf": { label: "PDF document", category: "document" },
  "text/plain": { label: "Text file", category: "document" },
  "text/markdown": { label: "Markdown", category: "document" },
  "text/html": { label: "HTML", category: "code" },
  "text/css": { label: "CSS", category: "code" },
  "text/javascript": { label: "JavaScript", category: "code" },
  "application/javascript": { label: "JavaScript", category: "code" },
  "application/json": { label: "JSON data", category: "data" },
  "application/ld+json": { label: "JSON data", category: "data" },
  "text/csv": { label: "CSV data", category: "data" },
  "text/tab-separated-values": { label: "TSV data", category: "data" },
  "application/xml": { label: "XML data", category: "data" },
  "text/xml": { label: "XML data", category: "data" },
  "application/x-yaml": { label: "YAML data", category: "data" },
  "text/yaml": { label: "YAML data", category: "data" },
  "application/zip": { label: "ZIP archive", category: "archive" },
  "application/x-zip-compressed": { label: "ZIP archive", category: "archive" },
  "application/gzip": { label: "Gzip archive", category: "archive" },
  "application/x-tar": { label: "TAR archive", category: "archive" },
  "application/x-7z-compressed": { label: "7-Zip archive", category: "archive" },
  "application/vnd.rar": { label: "RAR archive", category: "archive" },
  "application/x-rar-compressed": { label: "RAR archive", category: "archive" },
  "application/msword": { label: "Word document", category: "document" },
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": {
    label: "Word document",
    category: "document",
  },
  "application/vnd.ms-excel": { label: "Spreadsheet", category: "document" },
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": {
    label: "Spreadsheet",
    category: "document",
  },
  "application/vnd.ms-powerpoint": { label: "Presentation", category: "document" },
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": {
    label: "Presentation",
    category: "document",
  },
  "application/rtf": { label: "Rich text", category: "document" },
  "application/epub+zip": { label: "EPUB book", category: "document" },
  "font/ttf": { label: "TTF font", category: "font" },
  "font/otf": { label: "OTF font", category: "font" },
  "font/woff": { label: "WOFF font", category: "font" },
  "font/woff2": { label: "WOFF2 font", category: "font" },
  "application/font-woff": { label: "WOFF font", category: "font" },
  "application/vnd.ms-fontobject": { label: "EOT font", category: "font" },
  "application/octet-stream": { label: "Binary file", category: "other" },
};

const MIME_PREFIX_KINDS: Array<[prefix: string, kind: FileKind]> = [
  ["image/", { label: "Image", category: "image" }],
  ["video/", { label: "Video", category: "video" }],
  ["audio/", { label: "Audio", category: "audio" }],
  ["font/", { label: "Font", category: "font" }],
  ["text/", { label: "Text file", category: "document" }],
];

const UNKNOWN_KIND: FileKind = { label: "Unknown", category: "other" };

/** MIME types arrive with parameters ("text/plain;charset=utf-8"); keep the type. */
function normalizeMime(mimeType: string): string {
  return mimeType.split(";")[0]?.trim().toLowerCase() ?? "";
}

export function detectFileKind(name: string, mimeType: string): FileKind {
  const byExtension = EXTENSION_KINDS[extensionOf(name)];
  if (byExtension) return byExtension;

  const mime = normalizeMime(mimeType);
  const byMime = MIME_KINDS[mime];
  if (byMime) return byMime;

  const byPrefix = MIME_PREFIX_KINDS.find(([prefix]) => mime.startsWith(prefix));
  if (byPrefix) return byPrefix[1];

  return UNKNOWN_KIND;
}

export interface DuplicateGroup {
  hash: string;
  size: number;
  names: string[];
}

/**
 * Identical content means identical hash AND size: a hash collision across
 * different sizes is never a duplicate. Single-file groups are dropped.
 */
export function groupDuplicates(
  files: Array<{ name: string; size: number; hash: string }>,
): DuplicateGroup[] {
  const groups = new Map<string, DuplicateGroup>();
  for (const file of files) {
    const key = `${file.hash}\u0000${file.size}`;
    const existing = groups.get(key);
    if (existing) {
      existing.names.push(file.name);
    } else {
      groups.set(key, { hash: file.hash, size: file.size, names: [file.name] });
    }
  }
  return [...groups.values()].filter((group) => group.names.length > 1);
}

/** Kind labels counted across files, most common first (ties alphabetical). */
export function summarizeKinds(
  files: Array<{ name: string; mimeType: string }>,
): Array<{ label: string; count: number }> {
  const counts = new Map<string, number>();
  for (const file of files) {
    const { label } = detectFileKind(file.name, file.mimeType);
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

export function totalBytes(files: Array<{ size: number }>): number {
  return files.reduce((sum, file) => sum + file.size, 0);
}

export interface HexRow {
  /** Byte offset of the first byte in this row within the original input. */
  offset: number;
  bytes: number[];
  /** Space-separated two-digit lowercase hex, e.g. "89 50 4e 47". */
  hex: string;
  /** Printable ASCII; every other byte is shown as ".". */
  ascii: string;
}

export interface HexDump {
  rows: HexRow[];
  /** Bytes included after the limit. */
  shown: number;
  /** True when the input had more bytes than the limit. */
  truncated: boolean;
}

export const HEX_ROW_BYTES = 16;

function byteCount(value: number | undefined, fallback: number): number {
  return value === undefined || !Number.isFinite(value)
    ? fallback
    : Math.max(0, Math.trunc(value));
}

/**
 * Classic hex dump: 16 bytes per row with a byte offset, two-digit hex and an
 * ASCII gutter. `offset` shifts the displayed offsets so successive slices of
 * one file line up; `limit` caps the work so a huge file only renders a page
 * at a time.
 */
export function hexDump(
  bytes: Uint8Array,
  options: { offset?: number; limit?: number } = {},
): HexDump {
  const start = byteCount(options.offset, 0);
  const shown = Math.min(bytes.length, byteCount(options.limit, bytes.length));
  const rows: HexRow[] = [];
  for (let index = 0; index < shown; index += HEX_ROW_BYTES) {
    const values = [...bytes.subarray(index, Math.min(index + HEX_ROW_BYTES, shown))];
    rows.push({
      offset: start + index,
      bytes: values,
      hex: values.map((value) => value.toString(16).padStart(2, "0")).join(" "),
      ascii: values
        .map((value) => (value >= 0x20 && value <= 0x7e ? String.fromCharCode(value) : "."))
        .join(""),
    });
  }
  return { rows, shown, truncated: shown < bytes.length };
}
