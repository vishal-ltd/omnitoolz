/**
 * In-memory handoff of a single file from the PDF viewer to another tool.
 * The state lives in this module, so it survives client-side navigation in
 * the App Router (no serialization, no storage). One file, one use.
 */

let pendingFile: File | null = null;

export function setPendingFile(file: File): void {
  pendingFile = file;
}

/** Look at the pending file without consuming it. */
export function peekPendingFile(): File | null {
  return pendingFile;
}

export function takePendingFile(): File | null {
  const file = pendingFile;
  pendingFile = null;
  return file;
}

/** Forget the handoff, e.g. once a tool has taken the file. */
export function clearPendingFile(): void {
  pendingFile = null;
}
