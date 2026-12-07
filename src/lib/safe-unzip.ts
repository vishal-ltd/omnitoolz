import { unzipSync, type UnzipFileInfo } from "fflate";

/**
 * fflate inflates every entry before a caller can inspect the result, so a
 * crafted "zip bomb" can exhaust tab memory from a small upload. The filter
 * runs before each entry is inflated, which is the only place a budget can
 * actually stop the work.
 */
export interface UnzipBudget {
  /** Largest single inflated entry, in bytes. */
  maxEntryBytes: number;
  /** Largest total across all entries, in bytes. */
  maxTotalBytes: number;
}

export const DEFAULT_UNZIP_BUDGET: UnzipBudget = {
  maxEntryBytes: 200 * 1024 * 1024,
  maxTotalBytes: 400 * 1024 * 1024,
};

export function unzipBounded(
  data: Uint8Array,
  budget: UnzipBudget = DEFAULT_UNZIP_BUDGET,
): Record<string, Uint8Array> {
  let total = 0;
  return unzipSync(data, {
    filter: (entry: UnzipFileInfo) => {
      total += entry.originalSize;
      if (entry.originalSize > budget.maxEntryBytes || total > budget.maxTotalBytes) {
        throw new Error("This archive expands to more data than the tool can process safely.");
      }
      return true;
    },
  });
}
