/**
 * Pure grouping helpers for the Duplicate Finder tool. Files are compared by
 * exact content: first by size (a cheap filter), then by a content hash the
 * caller computes (SHA-256 in the browser). Hashing is injected so the rules
 * stay testable without WebCrypto.
 */

export interface DuplicateCandidate<K> {
  /** Stable identity used to look up the hash (a File object in the browser). */
  key: K;
  name: string;
  size: number;
}

export interface DuplicateGroup<K> {
  hash: string;
  size: number;
  files: Array<{ key: K; name: string }>;
  /** Reclaimable bytes if one copy is kept: size × (files − 1). */
  wastedBytes: number;
}

export interface DuplicateSummary {
  totalFiles: number;
  /** Extra copies (every group keeps one original). */
  duplicateFiles: number;
  uniqueFiles: number;
  groupCount: number;
  wastedBytes: number;
  /** Files skipped because no other file shared their size. */
  skippedHashes: number;
}

/**
 * Only files whose size appears more than once can be duplicates, so the
 * caller hashes just these and leaves every uniquely-sized file untouched.
 */
export function sizeCandidates<K>(
  files: readonly DuplicateCandidate<K>[],
): DuplicateCandidate<K>[] {
  const counts = new Map<number, number>();
  for (const file of files) counts.set(file.size, (counts.get(file.size) ?? 0) + 1);
  return files.filter((file) => (counts.get(file.size) ?? 0) > 1);
}

/**
 * Group same-size files by their precomputed content hash. Identical content
 * means identical hash AND size, so a hash collision across different sizes is
 * never treated as a duplicate. Single-file groups are dropped.
 */
export function groupByContent<K>(
  files: readonly DuplicateCandidate<K>[],
  hashes: ReadonlyMap<K, string>,
): DuplicateGroup<K>[] {
  const groups = new Map<string, DuplicateGroup<K>>();
  for (const file of files) {
    const hash = hashes.get(file.key);
    if (!hash) continue;
    const groupKey = `${hash}\u0000${file.size}`;
    const existing = groups.get(groupKey);
    if (existing) {
      existing.files.push({ key: file.key, name: file.name });
    } else {
      groups.set(groupKey, {
        hash,
        size: file.size,
        files: [{ key: file.key, name: file.name }],
        wastedBytes: 0,
      });
    }
  }
  return [...groups.values()]
    .filter((group) => group.files.length > 1)
    .map((group) => ({
      ...group,
      wastedBytes: group.size * (group.files.length - 1),
    }));
}

/** Roll groups up into the numbers shown in the summary panel. */
export function summarizeDuplicates<K>(
  groups: readonly DuplicateGroup<K>[],
  totalFiles: number,
  hashedFiles: number,
): DuplicateSummary {
  const groupedFiles = groups.reduce((sum, group) => sum + group.files.length, 0);
  const duplicateFiles = groupedFiles - groups.length;
  return {
    totalFiles,
    duplicateFiles,
    uniqueFiles: Math.max(0, totalFiles - duplicateFiles),
    groupCount: groups.length,
    wastedBytes: groups.reduce((sum, group) => sum + group.wastedBytes, 0),
    skippedHashes: Math.max(0, totalFiles - hashedFiles),
  };
}
