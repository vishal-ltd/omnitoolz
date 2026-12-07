import { zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { unzipBounded } from "./safe-unzip";

const archive = () =>
  zipSync({
    "a.txt": new Uint8Array(2_000),
    "b.txt": new Uint8Array(3_000),
  });

describe("unzipBounded", () => {
  it("extracts every entry within the budget", () => {
    const files = unzipBounded(archive(), { maxEntryBytes: 5_000, maxTotalBytes: 10_000 });
    expect(Object.keys(files).sort()).toEqual(["a.txt", "b.txt"]);
    expect(files["a.txt"].length).toBe(2_000);
    expect(files["b.txt"].length).toBe(3_000);
  });

  it("refuses an entry larger than the per-entry budget", () => {
    expect(() => unzipBounded(archive(), { maxEntryBytes: 2_500, maxTotalBytes: 10_000 })).toThrow(
      /more data than the tool can process/i,
    );
  });

  it("refuses an archive whose total exceeds the aggregate budget", () => {
    expect(() => unzipBounded(archive(), { maxEntryBytes: 5_000, maxTotalBytes: 4_000 })).toThrow(
      /more data than the tool can process/i,
    );
  });
});
