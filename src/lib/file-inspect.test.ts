import { describe, expect, it } from "vitest";
import {
  detectFileKind,
  groupDuplicates,
  hexDump,
  summarizeKinds,
  totalBytes,
} from "./file-inspect";

describe("detectFileKind", () => {
  it("prefers the extension over the MIME type", () => {
    expect(detectFileKind("photo.png", "application/pdf")).toEqual({
      label: "PNG image",
      category: "image",
    });
    expect(detectFileKind("notes.md", "image/png")).toEqual({
      label: "Markdown",
      category: "document",
    });
    expect(detectFileKind("data.csv", "application/json")).toEqual({
      label: "CSV data",
      category: "data",
    });
  });

  it("lowercases extensions before matching", () => {
    expect(detectFileKind("TRACK.MP3", "")).toEqual({ label: "MP3 audio", category: "audio" });
    expect(detectFileKind("Photo.JPG", "")).toEqual({ label: "JPEG image", category: "image" });
  });

  it("falls back to the MIME type when the extension is unknown", () => {
    expect(detectFileKind("mystery", "image/webp")).toEqual({
      label: "WebP image",
      category: "image",
    });
    expect(detectFileKind("mystery.bin", "audio/ogg")).toEqual({
      label: "OGG audio",
      category: "audio",
    });
    expect(detectFileKind("mystery.xyz", "application/pdf")).toEqual({
      label: "PDF document",
      category: "document",
    });
  });

  it("uses MIME prefixes for MIME types it doesn't list explicitly", () => {
    expect(detectFileKind("mystery", "image/x-custom").category).toBe("image");
    expect(detectFileKind("mystery", "video/x-custom").category).toBe("video");
    expect(detectFileKind("mystery", "font/unknown").category).toBe("font");
    expect(detectFileKind("mystery", "text/x-custom").category).toBe("document");
  });

  it("ignores MIME parameters and casing", () => {
    expect(detectFileKind("mystery", "text/plain;charset=utf-8")).toEqual({
      label: "Text file",
      category: "document",
    });
    expect(detectFileKind("mystery", "IMAGE/PNG")).toEqual({
      label: "PNG image",
      category: "image",
    });
  });

  it("returns an unknown kind for unrecognised types", () => {
    expect(detectFileKind("mystery.xyz", "")).toEqual({ label: "Unknown", category: "other" });
    expect(detectFileKind("no-extension", "application/x-made-up")).toEqual({
      label: "Unknown",
      category: "other",
    });
    expect(detectFileKind("", "")).toEqual({ label: "Unknown", category: "other" });
  });

  it("treats dotfiles and trailing dots as having no extension", () => {
    expect(detectFileKind(".gitignore", "text/plain")).toEqual({
      label: "Text file",
      category: "document",
    });
    expect(detectFileKind("file.", "")).toEqual({ label: "Unknown", category: "other" });
  });
});

describe("groupDuplicates", () => {
  it("groups files with the same hash and size", () => {
    const groups = groupDuplicates([
      { name: "a.txt", size: 10, hash: "aaa" },
      { name: "b.txt", size: 10, hash: "aaa" },
      { name: "c.txt", size: 42, hash: "bbb" },
    ]);
    expect(groups).toEqual([{ hash: "aaa", size: 10, names: ["a.txt", "b.txt"] }]);
  });

  it("never groups the same hash at different sizes", () => {
    const groups = groupDuplicates([
      { name: "a.txt", size: 10, hash: "aaa" },
      { name: "b.txt", size: 20, hash: "aaa" },
    ]);
    expect(groups).toEqual([]);
  });

  it("drops single-file groups and returns every real group", () => {
    const groups = groupDuplicates([
      { name: "one.txt", size: 1, hash: "111" },
      { name: "two.txt", size: 2, hash: "222" },
      { name: "three.txt", size: 2, hash: "222" },
      { name: "four.txt", size: 1, hash: "111" },
      { name: "five.txt", size: 3, hash: "333" },
    ]);
    expect(groups).toEqual([
      { hash: "111", size: 1, names: ["one.txt", "four.txt"] },
      { hash: "222", size: 2, names: ["two.txt", "three.txt"] },
    ]);
  });

  it("handles an empty list", () => {
    expect(groupDuplicates([])).toEqual([]);
  });
});

describe("summarizeKinds", () => {
  it("counts labels and puts the most common first", () => {
    expect(
      summarizeKinds([
        { name: "a.png", mimeType: "image/png" },
        { name: "b.pdf", mimeType: "application/pdf" },
        { name: "c.png", mimeType: "image/png" },
        { name: "d.mp3", mimeType: "audio/mpeg" },
        { name: "e.png", mimeType: "" },
      ]),
    ).toEqual([
      { label: "PNG image", count: 3 },
      { label: "MP3 audio", count: 1 },
      { label: "PDF document", count: 1 },
    ]);
  });

  it("breaks ties alphabetically so output is deterministic", () => {
    expect(
      summarizeKinds([
        { name: "a.zip", mimeType: "" },
        { name: "b.pdf", mimeType: "" },
      ]),
    ).toEqual([
      { label: "PDF document", count: 1 },
      { label: "ZIP archive", count: 1 },
    ]);
  });

  it("handles an empty list", () => {
    expect(summarizeKinds([])).toEqual([]);
  });
});

describe("totalBytes", () => {
  it("sums file sizes", () => {
    expect(totalBytes([{ size: 1 }, { size: 1024 }, { size: 2.5 }])).toBe(1027.5);
  });

  it("is zero for an empty list", () => {
    expect(totalBytes([])).toBe(0);
  });
});

describe("hexDump", () => {
  it("formats a short row with hex bytes and an ASCII gutter", () => {
    const dump = hexDump(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x00, 0x41, 0x7f, 0x80]));
    expect(dump.shown).toBe(8);
    expect(dump.truncated).toBe(false);
    expect(dump.rows).toEqual([
      {
        offset: 0,
        bytes: [0x89, 0x50, 0x4e, 0x47, 0x00, 0x41, 0x7f, 0x80],
        hex: "89 50 4e 47 00 41 7f 80",
        ascii: ".PNG.A..",
      },
    ]);
  });

  it("splits long input into 16-byte rows and shifts the offsets", () => {
    const bytes = Uint8Array.from({ length: 33 }, (_, index) => index);
    const dump = hexDump(bytes, { offset: 0x100 });
    expect(dump.rows.map((row) => row.offset)).toEqual([0x100, 0x110, 0x120]);
    expect(dump.rows[0].bytes).toHaveLength(16);
    expect(dump.rows[2].bytes).toEqual([32]);
  });

  it("caps at the limit and reports truncation", () => {
    const dump = hexDump(Uint8Array.from({ length: 100 }, (_, index) => index), { limit: 20 });
    expect(dump.shown).toBe(20);
    expect(dump.truncated).toBe(true);
    expect(dump.rows).toHaveLength(2);
    expect(dump.rows[1].offset).toBe(16);
  });

  it("handles empty input and non-finite options", () => {
    expect(hexDump(new Uint8Array())).toEqual({ rows: [], shown: 0, truncated: false });
    const dump = hexDump(Uint8Array.from([1, 2]), { offset: Number.NaN, limit: Number.NaN });
    expect(dump.rows[0].offset).toBe(0);
    expect(dump.shown).toBe(2);
  });
});
