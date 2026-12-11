/**
 * Pure plan builder for Batch Rename: turns queued file names plus options
 * into before → after rows with collision warnings. No file I/O lives here, so
 * the rules can be tested without a browser.
 */

export interface RenameOptions {
  prefix: string;
  suffix: string;
  find: string;
  replace: string;
  numbering: boolean;
  /** First number in the sequence. */
  start: number;
  /** Zero-pad the number to this width. */
  padding: number;
  /** Put the number before or after the (renamed) base name. */
  position: "before" | "after";
}

export const DEFAULT_RENAME_OPTIONS: RenameOptions = {
  prefix: "",
  suffix: "",
  find: "",
  replace: "",
  numbering: false,
  start: 1,
  padding: 3,
  position: "after",
};

export type RenameStatus = "ok" | "duplicate" | "collision";

export interface RenameEntry {
  index: number;
  original: string;
  renamed: string;
  status: RenameStatus;
}

export interface RenamePlan {
  entries: RenameEntry[];
  /** Output names produced by more than one file. */
  duplicates: string[];
  /** Output names that match another queued file's original name. */
  collisions: string[];
  warnings: string[];
}

/** "photo.tar.gz" → base "photo.tar", extension ".gz"; dotfiles keep their dot. */
export function splitFileName(name: string): { base: string; extension: string } {
  const dot = name.lastIndexOf(".");
  return dot > 0
    ? { base: name.slice(0, dot), extension: name.slice(dot) }
    : { base: name, extension: "" };
}

function numberedBase(base: string, index: number, options: RenameOptions): string {
  if (!options.numbering) return base;
  const width = Math.min(12, Math.max(1, Math.trunc(options.padding) || 1));
  const start = Number.isFinite(options.start) ? Math.max(0, Math.trunc(options.start)) : 0;
  const value = String(start + index).padStart(width, "0");
  if (!base) return value;
  return options.position === "before" ? `${value}-${base}` : `${base}-${value}`;
}

/**
 * The rename pipeline, in order: find/replace on the base name, prefix/suffix,
 * then numbering, then the original extension is stuck back on. An empty
 * pattern set is the identity. Names that would collide are flagged, not
 * silently de-duplicated.
 */
export function buildRenamePlan(
  names: readonly string[],
  options: RenameOptions,
): RenamePlan {
  const entries: RenameEntry[] = names.map((original, index) => {
    const { base, extension } = splitFileName(original);
    let renamedBase = options.find ? base.split(options.find).join(options.replace) : base;
    renamedBase = `${options.prefix}${renamedBase}${options.suffix}`;
    renamedBase = numberedBase(renamedBase, index, options);
    if (!renamedBase) renamedBase = "file";
    return { index, original, renamed: `${renamedBase}${extension}`, status: "ok" };
  });

  const outputCounts = new Map<string, number>();
  for (const entry of entries) {
    outputCounts.set(entry.renamed, (outputCounts.get(entry.renamed) ?? 0) + 1);
  }
  const duplicates = [...outputCounts.entries()]
    .filter(([, count]) => count > 1)
    .map(([name]) => name);

  const originalNames = new Set(entries.map((entry) => entry.original));
  const duplicatesSet = new Set(duplicates);
  const collisions = [
    ...new Set(
      entries
        .filter(
          (entry) =>
            entry.renamed !== entry.original && originalNames.has(entry.renamed),
        )
        .map((entry) => entry.renamed),
    ),
  ].filter((name) => !duplicatesSet.has(name));

  const collisionSet = new Set(collisions);
  for (const entry of entries) {
    if ((outputCounts.get(entry.renamed) ?? 0) > 1) entry.status = "duplicate";
    else if (collisionSet.has(entry.renamed)) entry.status = "collision";
  }

  const warnings = [
    ...duplicates.map(
      (name) => `${outputCounts.get(name)} files would be renamed to “${name}”.`,
    ),
    ...collisions.map((name) => `“${name}” is already used by another queued file.`),
  ];

  return { entries, duplicates, collisions, warnings };
}
