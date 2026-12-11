import { describe, expect, it } from "vitest";
import {
  groupByContent,
  sizeCandidates,
  summarizeDuplicates,
  type DuplicateCandidate,
} from "./duplicate-finder";

function file(key: string, name: string, size: number): DuplicateCandidate<string> {
  return { key, name, size };
}

describe("sizeCandidates", () => {
  it("keeps only files whose size is shared with another file", () => {
    const files = [
      file("a", "a.txt", 10),
      file("b", "b.txt", 10),
      file("c", "c.txt", 99),
      file("d", "d.txt", 42),
      file("e", "e.txt", 42),
    ];
    expect(sizeCandidates(files).map((entry) => entry.key)).toEqual(["a", "b", "d", "e"]);
  });

  it("handles empty and all-unique input", () => {
    expect(sizeCandidates([])).toEqual([]);
    expect(sizeCandidates([file("a", "a", 1), file("b", "b", 2)])).toEqual([]);
  });
});

describe("groupByContent", () => {
  it("groups files that share a hash and size using the injected hash map", () => {
    const files = [file("a", "one.txt", 4), file("b", "two.txt", 4), file("c", "three.txt", 8)];
    const hashes = new Map([
      ["a", "aaaa"],
      ["b", "aaaa"],
      ["c", "cccc"],
    ]);
    expect(groupByContent(files, hashes)).toEqual([
      {
        hash: "aaaa",
        size: 4,
        files: [
          { key: "a", name: "one.txt" },
          { key: "b", name: "two.txt" },
        ],
        wastedBytes: 4,
      },
    ]);
  });

  it("never groups the same hash at different sizes", () => {
    const files = [file("a", "a.txt", 10), file("b", "b.txt", 20)];
    const hashes = new Map([
      ["a", "same"],
      ["b", "same"],
    ]);
    expect(groupByContent(files, hashes)).toEqual([]);
  });

  it("ignores files without a hash and drops single-file groups", () => {
    const files = [file("a", "a.txt", 1), file("b", "b.txt", 2), file("c", "c.txt", 2)];
    const hashes = new Map([["b", "bbb"]]);
    expect(groupByContent(files, hashes)).toEqual([]);
  });

  it("computes wasted bytes per group", () => {
    const files = [
      file("a", "a", 100),
      file("b", "b", 100),
      file("c", "c", 100),
    ];
    const hashes = new Map([
      ["a", "x"],
      ["b", "x"],
      ["c", "x"],
    ]);
    const [group] = groupByContent(files, hashes);
    expect(group.wastedBytes).toBe(200);
    expect(group.files).toHaveLength(3);
  });
});

describe("summarizeDuplicates", () => {
  it("counts extra copies, groups and reclaimable bytes", () => {
    const files = [
      file("a", "a", 100),
      file("b", "b", 100),
      file("c", "c", 100),
      file("d", "d", 50),
      file("e", "e", 50),
    ];
    const groups = groupByContent(
      files,
      new Map([
        ["a", "x"],
        ["b", "x"],
        ["c", "x"],
        ["d", "y"],
        ["e", "y"],
      ]),
    );
    expect(summarizeDuplicates(groups, 5, 5)).toEqual({
      totalFiles: 5,
      duplicateFiles: 3,
      uniqueFiles: 2,
      groupCount: 2,
      wastedBytes: 250,
      skippedHashes: 0,
    });
  });

  it("reports files that were never hashed", () => {
    expect(summarizeDuplicates([], 10, 4)).toMatchObject({
      duplicateFiles: 0,
      uniqueFiles: 10,
      groupCount: 0,
      wastedBytes: 0,
      skippedHashes: 6,
    });
  });
});
