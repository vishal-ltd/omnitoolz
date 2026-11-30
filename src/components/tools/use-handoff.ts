"use client";

import { useEffect } from "react";
import { peekPendingFile, takePendingFile } from "@/lib/file-handoff";
import type { FileQueue } from "./file-queue";

/**
 * Adopt a file handed off from the PDF viewer (if any) exactly once, when a
 * tool mounts and doesn't already hold a file.
 *
 * The queue validates *before* the file is consumed: if this tool can't take
 * it (format, size, capacity), the slot keeps the file so the user can open a
 * tool that can, instead of having to find and pick the file again.
 */
export function useHandoffFile(queue: FileQueue, hasFile: boolean): void {
  useEffect(() => {
    if (hasFile) return;
    const pending = peekPendingFile();
    if (!pending) return;
    if (queue.validate([pending]).length > 0) return;
    takePendingFile();
    queue.addFiles([pending]);
    // Deliberately mount-only: adopting again on every queue change would
    // re-add the file after the user clears it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasFile]);
}
