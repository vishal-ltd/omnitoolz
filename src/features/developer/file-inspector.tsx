"use client";

import { useEffect, useState } from "react";
import { ChromeIcon } from "@/components/icons";
import { FileDropZone } from "@/components/tools/file-dropzone";
import { FileList } from "@/components/tools/file-list";
import { useFileQueue } from "@/components/tools/file-queue";
import { JobError, JobProgress, ToolWidget } from "@/components/tools/job-ui";
import { useJob } from "@/components/tools/use-job";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/form";
import {
  detectFileKind,
  groupDuplicates,
  hexDump,
  HEX_ROW_BYTES,
  summarizeKinds,
  totalBytes,
  type FileKind,
  type HexDump,
} from "@/lib/file-inspect";
import { digest } from "@/lib/hash";
import { formatBytes, formatDuration } from "@/lib/utils";

const MAX_FILES = 50;
const MAX_SIZE_MB = 500;
/** One hex page: the first 4 KB, then 4 KB per "show more" click. */
const HEX_PAGE = 4096;

interface InspectedFile {
  file: File;
  name: string;
  mimeType: string;
  kind: FileKind;
  size: number;
  lastModified: number;
  hash: string;
}

function shortHash(hash: string): string {
  return hash.length > 18 ? `${hash.slice(0, 9)}…${hash.slice(-8)}` : hash;
}

function modifiedLabel(timestamp: number): string {
  const date = new Date(timestamp);
  return Number.isNaN(date.getTime()) ? "Unknown" : date.toLocaleString();
}

export default function FileInspectorTool() {
  const queue = useFileQueue({ accept: [], multiple: true, maxFiles: MAX_FILES, maxSizeMb: MAX_SIZE_MB });
  const { state, start, reset, retry } = useJob();
  const [inspected, setInspected] = useState<InspectedFile[] | null>(null);
  const [hexIndex, setHexIndex] = useState(0);
  const [hex, setHex] = useState<HexDump | null>(null);
  const [hexLoading, setHexLoading] = useState(false);
  const [hexError, setHexError] = useState<string | null>(null);

  const hexFile = inspected?.[hexIndex]?.file ?? null;

  // Load the first 4 KB whenever the selected file changes.
  useEffect(() => {
    setHex(null);
    setHexError(null);
    if (!hexFile) return;
    let cancelled = false;
    setHexLoading(true);
    hexFile
      .slice(0, HEX_PAGE)
      .arrayBuffer()
      .then((buffer) => {
        if (!cancelled) setHex(hexDump(new Uint8Array(buffer)));
      })
      .catch(() => {
        if (!cancelled) setHexError(`“${hexFile.name}” couldn't be read for the hex view.`);
      })
      .finally(() => {
        if (!cancelled) setHexLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [hexFile]);

  async function showMore() {
    if (!hexFile || !hex) return;
    const from = hex.shown;
    setHexLoading(true);
    setHexError(null);
    try {
      const buffer = await hexFile.slice(from, from + HEX_PAGE).arrayBuffer();
      const more = hexDump(new Uint8Array(buffer), { offset: from });
      setHex((current) =>
        current && current.shown === from
          ? {
              rows: [...current.rows, ...more.rows],
              shown: from + more.shown,
              truncated: from + more.shown < hexFile.size,
            }
          : current,
      );
    } catch {
      setHexError(`The next bytes of “${hexFile.name}” couldn't be read.`);
    } finally {
      setHexLoading(false);
    }
  }

  async function inspect() {
    const files = queue.files;
    if (files.length === 0) return;
    setInspected(null);
    setHexIndex(0);
    await start(async ({ report }) => {
      const rows: InspectedFile[] = [];
      for (const [index, file] of files.entries()) {
        report(`Hashing “${file.name}” (${index + 1} of ${files.length})…`, index / files.length);
        let buffer: ArrayBuffer;
        try {
          buffer = await file.arrayBuffer();
        } catch {
          throw new Error(
            `“${file.name}” couldn't be read. It may have been moved, deleted or locked by another app — remove it and try again.`,
          );
        }
        const hash = await digest("SHA-256", new Uint8Array(buffer));
        rows.push({
          file,
          name: file.name,
          mimeType: file.type,
          kind: detectFileKind(file.name, file.type),
          size: file.size,
          lastModified: file.lastModified,
          hash,
        });
        report(`Hashed “${file.name}”`, (index + 1) / files.length);
      }
      setInspected(rows);
      return [];
    }, "Inspecting files…");
  }

  const duplicateGroups = inspected
    ? groupDuplicates(inspected.map(({ name, size, hash }) => ({ name, size, hash })))
    : [];
  const duplicateGroupByKey = new Map(
    duplicateGroups.map((group, index) => [`${group.hash}:${group.size}`, index + 1] as const),
  );
  const kindSummary = inspected
    ? summarizeKinds(inspected.map(({ name, mimeType }) => ({ name, mimeType })))
    : [];
  const inspectedBytes = inspected ? totalBytes(inspected) : 0;

  return (
    <ToolWidget>
      {state.phase === "running" ? (
        <JobProgress state={state} />
      ) : state.phase === "done" && inspected ? (
        <div className="animate-pixel-in space-y-4">
          <div className="border-[3px] border-ok bg-ok-soft p-4 shadow-pixel" role="status">
            <p className="flex items-center gap-2.5 font-display text-display-xs leading-relaxed text-ok uppercase">
              <ChromeIcon name="check" className="size-5 shrink-0" />
              Inspected {inspected.length} file{inspected.length === 1 ? "" : "s"}
            </p>
            <p className="mt-2 font-body text-lg text-ink-soft">
              {formatBytes(inspectedBytes)} total
              {state.elapsedMs !== null && ` · took ${formatDuration(state.elapsedMs)}`}
            </p>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 font-body text-lg text-ink-soft">
              <span className="border-[3px] border-edge bg-ok-soft px-1.5 font-display text-display-xs text-ink">
                0 B uploaded
              </span>
              SHA-256 computed on this device
            </p>
          </div>

          {kindSummary.length > 0 && (
            <section aria-label="File kind summary">
              <h3 className="font-display text-display-xs tracking-wide text-ink-soft uppercase">
                Kinds
              </h3>
              <ul className="mt-2 flex flex-wrap gap-2">
                {kindSummary.map((kind) => (
                  <li
                    key={kind.label}
                    className="border-[3px] border-edge bg-canvas px-2 py-1 font-display text-display-xs uppercase text-ink"
                  >
                    {kind.label}
                    <span className="ml-1.5 text-ink-soft">×{kind.count}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="border-[3px] border-edge bg-card shadow-pixel">
            <div className="max-h-[28rem] overflow-auto">
              <table className="w-full border-collapse text-left">
                <caption className="sr-only">
                  Inspected files with detected kind, size, last modified date and shortened
                  SHA-256 hash
                </caption>
                <thead className="sticky top-0 bg-canvas">
                  <tr className="border-b-[3px] border-edge">
                    <th scope="col" className="py-2 pl-3 pr-3 font-display text-display-xs uppercase text-ink-soft">
                      Name
                    </th>
                    <th scope="col" className="py-2 pr-3 font-display text-display-xs uppercase text-ink-soft">
                      Kind
                    </th>
                    <th scope="col" className="py-2 pr-3 text-right font-display text-display-xs uppercase text-ink-soft">
                      Size
                    </th>
                    <th scope="col" className="py-2 pr-3 font-display text-display-xs uppercase text-ink-soft">
                      Modified
                    </th>
                    <th scope="col" className="py-2 pr-3 font-display text-display-xs uppercase text-ink-soft">
                      SHA-256
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {inspected.map((file, index) => {
                    const duplicateGroup = duplicateGroupByKey.get(`${file.hash}:${file.size}`);
                    return (
                      <tr
                        key={`${file.name}-${index}`}
                        className={`border-b border-line ${duplicateGroup ? "bg-warn-soft" : ""}`}
                      >
                        <th
                          scope="row"
                          className="max-w-[16rem] truncate py-2 pl-3 pr-3 font-body text-base font-normal text-ink"
                          title={file.name}
                        >
                          {file.name}
                        </th>
                        <td className="whitespace-nowrap py-2 pr-3 font-body text-base text-ink-soft">
                          {file.kind.label}
                        </td>
                        <td className="whitespace-nowrap py-2 pr-3 text-right font-body text-base text-ink tabular-nums">
                          {formatBytes(file.size)}
                        </td>
                        <td className="whitespace-nowrap py-2 pr-3 font-body text-sm text-ink-soft">
                          {modifiedLabel(file.lastModified)}
                        </td>
                        <td className="whitespace-nowrap py-2 pr-3">
                          <span className="font-mono text-sm text-ink" title={file.hash}>
                            {shortHash(file.hash)}
                          </span>
                          {duplicateGroup && (
                            <span className="ml-2 border-2 border-warn px-1 font-display text-[10px] uppercase text-warn">
                              dup {duplicateGroup}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section aria-label="Hex view" className="border-[3px] border-edge bg-card shadow-pixel">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b-[3px] border-edge bg-canvas px-3 py-2">
              <h3 className="font-display text-display-xs uppercase text-ink-soft">Hex view</h3>
              <Select
                value={hexIndex}
                onChange={(event) => setHexIndex(Number(event.target.value))}
                aria-label="File to show as hex"
                className="max-w-[18rem]"
              >
                {inspected.map((file, index) => (
                  <option key={`${file.name}-${index}`} value={index}>
                    {file.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="p-3">
              {hexError ? (
                <p role="alert" className="font-body text-base text-err">
                  {hexError}
                </p>
              ) : hex && hex.rows.length > 0 ? (
                <>
                  <pre className="max-h-72 overflow-auto font-mono text-xs leading-relaxed text-ink">
                    {hex.rows
                      .map(
                        (row) =>
                          `${row.offset.toString(16).padStart(8, "0")}  ${row.hex.padEnd(
                            HEX_ROW_BYTES * 3 - 1,
                          )}  |${row.ascii}|`,
                      )
                      .join("\n")}
                  </pre>
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <p className="font-body text-sm text-ink-soft">
                      Showing {formatBytes(hex.shown)} of {formatBytes(hexFile?.size ?? 0)} ·{" "}
                      {HEX_ROW_BYTES} bytes per row
                    </p>
                    {hexFile && hex.shown < hexFile.size && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={showMore}
                        loading={hexLoading}
                      >
                        Show {formatBytes(Math.min(HEX_PAGE, hexFile.size - hex.shown))} more
                      </Button>
                    )}
                  </div>
                </>
              ) : (
                <p className="font-body text-base text-ink-soft">
                  {hexLoading ? "Reading…" : "No bytes to show."}
                </p>
              )}
            </div>
          </section>

          {duplicateGroups.length > 0 ? (
            <section
              aria-label="Duplicate content groups"
              className="border-[3px] border-warn bg-warn-soft p-4 shadow-pixel"
            >
              <h3 className="font-display text-display-xs tracking-wide uppercase text-ink">
                {duplicateGroups.length} duplicate group{duplicateGroups.length === 1 ? "" : "s"}
              </h3>
              <ul className="mt-2 space-y-2">
                {duplicateGroups.map((group, index) => (
                  <li key={`${group.hash}-${group.size}`} className="border-[3px] border-edge bg-card p-3">
                    <p className="font-display text-display-xs uppercase text-ink-soft">
                      Group {index + 1} · {group.names.length} files · {formatBytes(group.size)}
                    </p>
                    <p className="mt-1 break-all font-mono text-sm text-ink">{group.hash}</p>
                    <ul className="mt-1 list-inside list-disc font-body text-base text-ink">
                      {group.names.map((name, nameIndex) => (
                        <li key={`${name}-${nameIndex}`} className="break-all">
                          {name}
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            </section>
          ) : (
            <p className="font-body text-base text-ink-soft">No duplicate content found.</p>
          )}

          <div className="flex flex-wrap gap-3">
            <Button
              variant="secondary"
              onClick={() => {
                setInspected(null);
                reset();
              }}
            >
              Back to files
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                queue.clear();
                setInspected(null);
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
            hint="SHA-256 and duplicate detection, all local"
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
              Each file is read once, hashed with SHA-256 and checked for identical content.
              Nothing leaves this tab.
            </p>
            <Button size="lg" onClick={inspect} disabled={queue.files.length === 0}>
              Inspect files ({queue.files.length})
            </Button>
          </div>
        </div>
      )}
    </ToolWidget>
  );
}
