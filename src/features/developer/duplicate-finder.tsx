"use client";

import { useState } from "react";
import { ChromeIcon } from "@/components/icons";
import { FileDropZone } from "@/components/tools/file-dropzone";
import { FileList } from "@/components/tools/file-list";
import { useFileQueue } from "@/components/tools/file-queue";
import { JobError, JobProgress, ToolWidget } from "@/components/tools/job-ui";
import { useJob } from "@/components/tools/use-job";
import { Button } from "@/components/ui/button";
import {
  groupByContent,
  sizeCandidates,
  summarizeDuplicates,
  type DuplicateGroup,
  type DuplicateSummary,
} from "@/lib/duplicate-finder";
import { digest } from "@/lib/hash";
import { formatBytes, formatDuration } from "@/lib/utils";

const MAX_FILES = 200;
const MAX_SIZE_MB = 500;

interface DuplicateAnalysis {
  groups: DuplicateGroup<File>[];
  summary: DuplicateSummary;
}

function shortHash(hash: string): string {
  return hash.length > 18 ? `${hash.slice(0, 9)}…${hash.slice(-8)}` : hash;
}

export default function DuplicateFinderTool() {
  const queue = useFileQueue({ accept: [], multiple: true, maxFiles: MAX_FILES, maxSizeMb: MAX_SIZE_MB });
  const { state, start, reset, retry } = useJob();
  const [analysis, setAnalysis] = useState<DuplicateAnalysis | null>(null);

  async function findDuplicates() {
    const files = queue.files;
    if (files.length === 0) return;
    setAnalysis(null);
    await start(async ({ report }) => {
      const entries = files.map((file) => ({ key: file, name: file.name, size: file.size }));
      // Only same-size files can be duplicates, so everything else skips hashing.
      const candidates = sizeCandidates(entries);
      const hashes = new Map<File, string>();
      for (const [index, candidate] of candidates.entries()) {
        report(
          `Hashing “${candidate.name}” (${index + 1} of ${candidates.length})…`,
          candidates.length === 0 ? 1 : index / candidates.length,
        );
        let buffer: ArrayBuffer;
        try {
          buffer = await candidate.key.arrayBuffer();
        } catch {
          throw new Error(
            `“${candidate.name}” couldn't be read. It may have been moved, deleted or locked by another app — remove it and try again.`,
          );
        }
        hashes.set(candidate.key, await digest("SHA-256", new Uint8Array(buffer)));
      }
      const groups = groupByContent(entries, hashes);
      setAnalysis({ groups, summary: summarizeDuplicates(groups, files.length, candidates.length) });
      return [];
    }, "Comparing files…");
  }

  const sortedGroups = analysis
    ? [...analysis.groups].sort((a, b) => b.wastedBytes - a.wastedBytes)
    : [];

  return (
    <ToolWidget>
      {state.phase === "running" ? (
        <JobProgress state={state} />
      ) : state.phase === "done" && analysis ? (
        <div className="animate-pixel-in space-y-4">
          <div
            className={`border-[3px] p-4 shadow-pixel ${
              analysis.groups.length > 0 ? "border-warn bg-warn-soft" : "border-ok bg-ok-soft"
            }`}
            role="status"
          >
            <p className="flex items-center gap-2.5 font-display text-display-xs leading-relaxed text-ink uppercase">
              <ChromeIcon name={analysis.groups.length > 0 ? "alert" : "check"} className="size-5 shrink-0" />
              {analysis.summary.groupCount} duplicate group
              {analysis.summary.groupCount === 1 ? "" : "s"} in {analysis.summary.totalFiles} files
            </p>
            <p className="mt-2 font-body text-lg text-ink-soft">
              {analysis.summary.duplicateFiles} extra{" "}
              {analysis.summary.duplicateFiles === 1 ? "copy" : "copies"} ·{" "}
              <span className="font-medium text-ink">
                {formatBytes(analysis.summary.wastedBytes)}
              </span>{" "}
              reclaimable
              {state.elapsedMs !== null && ` · took ${formatDuration(state.elapsedMs)}`}
            </p>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 font-body text-lg text-ink-soft">
              <span className="border-[3px] border-edge bg-ok-soft px-1.5 font-display text-display-xs text-ink">
                0 B uploaded
              </span>
              {analysis.summary.skippedHashes} unique-size file
              {analysis.summary.skippedHashes === 1 ? "" : "s"} skipped hashing
            </p>
          </div>

          {sortedGroups.length > 0 ? (
            <section aria-label="Duplicate groups" className="space-y-2">
              <h3 className="font-display text-display-xs tracking-wide text-ink-soft uppercase">
                Duplicate groups
              </h3>
              <ul className="space-y-2">
                {sortedGroups.map((group, index) => (
                  <li key={`${group.hash}-${group.size}`} className="border-[3px] border-edge bg-card p-3 shadow-pixel-sm">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                      <p className="font-display text-display-xs uppercase text-ink">
                        Group {index + 1} · {group.files.length} files ·{" "}
                        {formatBytes(group.size)} each
                      </p>
                      <p className="font-body text-base text-warn">
                        {formatBytes(group.wastedBytes)} wasted
                      </p>
                    </div>
                    <p className="mt-1 break-all font-mono text-sm text-ink-soft" title={group.hash}>
                      {shortHash(group.hash)}
                    </p>
                    <ul className="mt-2 list-inside list-disc font-body text-base text-ink">
                      {group.files.map((file, fileIndex) => (
                        <li key={`${file.name}-${fileIndex}`} className="break-all">
                          {file.name}
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            </section>
          ) : (
            <p className="border-[3px] border-edge bg-card p-4 font-body text-base text-ink-soft shadow-pixel-sm">
              No duplicate content found — every file is unique.
            </p>
          )}

          <div className="flex flex-wrap gap-3">
            <Button
              variant="secondary"
              onClick={() => {
                setAnalysis(null);
                reset();
              }}
            >
              Back to files
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                queue.clear();
                setAnalysis(null);
                reset();
              }}
            >
              Start over
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <FileDropZone
            accept={[]}
            multiple
            maxFiles={MAX_FILES}
            maxSizeMb={MAX_SIZE_MB}
            onFiles={queue.addFiles}
            existingCount={queue.files.length}
            hint="exact-content matching · size first, then SHA-256"
          />
          <FileList
            files={queue.files}
            onRemove={queue.removeAt}
            onUndo={queue.undoRemove}
            undoLabel={queue.lastRemoved}
          />

          {state.phase === "error" && (
            <JobError
              error={state.error}
              detail={state.errorDetail}
              kind={state.errorKind}
              onRetry={retry}
              onDismiss={reset}
            />
          )}

          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="max-w-md text-sm text-ink-soft">
              Files are grouped by exact bytes: same size first, then a SHA-256 of the content.
              Nothing leaves this tab.
            </p>
            <Button size="lg" onClick={findDuplicates} disabled={queue.files.length === 0}>
              Find duplicates ({queue.files.length})
            </Button>
          </div>
        </div>
      )}
    </ToolWidget>
  );
}
