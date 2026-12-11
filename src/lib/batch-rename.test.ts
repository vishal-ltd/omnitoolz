import { describe, expect, it } from "vitest";
import {
  buildRenamePlan,
  DEFAULT_RENAME_OPTIONS,
  splitFileName,
  type RenameOptions,
} from "./batch-rename";

function options(patch: Partial<RenameOptions> = {}): RenameOptions {
  return { ...DEFAULT_RENAME_OPTIONS, ...patch };
}

describe("splitFileName", () => {
  it("splits at the last dot and keeps the extension verbatim", () => {
    expect(splitFileName("photo.TAR.GZ")).toEqual({ base: "photo.TAR", extension: ".GZ" });
    expect(splitFileName("notes")).toEqual({ base: "notes", extension: "" });
  });

  it("treats dotfiles and trailing dots as extensionless", () => {
    expect(splitFileName(".gitignore")).toEqual({ base: ".gitignore", extension: "" });
    expect(splitFileName("file.")).toEqual({ base: "file", extension: "." });
  });
});

describe("buildRenamePlan", () => {
  it("is the identity when every pattern is empty", () => {
    const names = ["photo.jpg", "archive.tar.gz", ".gitignore", "notes"];
    const plan = buildRenamePlan(names, DEFAULT_RENAME_OPTIONS);
    expect(plan.entries.map((entry) => entry.renamed)).toEqual(names);
    expect(plan.duplicates).toEqual([]);
    expect(plan.collisions).toEqual([]);
    expect(plan.warnings).toEqual([]);
    expect(plan.entries.every((entry) => entry.status === "ok")).toBe(true);
  });

  it("preserves the extension through prefix, suffix and find/replace", () => {
    const plan = buildRenamePlan(
      ["archive.tar.gz"],
      options({ prefix: "x-", suffix: "-y", find: "archive", replace: "doc" }),
    );
    expect(plan.entries[0].renamed).toBe("x-doc.tar-y.gz");
  });

  it("applies find/replace to every occurrence of the base name", () => {
    const plan = buildRenamePlan(["a-a-a.txt"], options({ find: "a", replace: "b" }));
    expect(plan.entries[0].renamed).toBe("b-b-b.txt");
  });

  it("numbers after the base name with zero padding", () => {
    const plan = buildRenamePlan(
      ["alpha.txt", "beta.txt"],
      options({ numbering: true, start: 5, padding: 2, position: "after" }),
    );
    expect(plan.entries.map((entry) => entry.renamed)).toEqual(["alpha-05.txt", "beta-06.txt"]);
  });

  it("numbers before the base name when asked", () => {
    const plan = buildRenamePlan(
      ["alpha.txt", "beta.txt"],
      options({ numbering: true, start: 1, padding: 3, position: "before" }),
    );
    expect(plan.entries.map((entry) => entry.renamed)).toEqual(["001-alpha.txt", "002-beta.txt"]);
  });

  it("flags two files that would end up with the same name", () => {
    const plan = buildRenamePlan(["a1.txt", "a2.txt"], options({ find: "1", replace: "2" }));
    expect(plan.duplicates).toEqual(["a2.txt"]);
    expect(plan.entries.map((entry) => entry.status)).toEqual(["duplicate", "duplicate"]);
  });

  it("flags a rename that clobbers another queued file's name", () => {
    const plan = buildRenamePlan(
      ["photo.txt", "photo-1.txt"],
      options({ find: "photo", replace: "photo-1" }),
    );
    expect(plan.entries.map((entry) => entry.renamed)).toEqual(["photo-1.txt", "photo-1-1.txt"]);
    expect(plan.collisions).toEqual(["photo-1.txt"]);
    expect(plan.entries[0].status).toBe("collision");
    expect(plan.entries[1].status).toBe("ok");
    expect(plan.warnings).toHaveLength(1);
  });

  it("falls back to 'file' when the base name is renamed away", () => {
    const plan = buildRenamePlan(["abc.txt"], options({ find: "abc", replace: "" }));
    expect(plan.entries[0].renamed).toBe("file.txt");
  });
});
