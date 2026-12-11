"use client";

import { useMemo, useState } from "react";
import { FileDropZone } from "@/components/tools/file-dropzone";
import { FileList } from "@/components/tools/file-list";
import { useFileQueue } from "@/components/tools/file-queue";
import { JobError, JobProgress, OptionsPanel, ToolWidget } from "@/components/tools/job-ui";
import { Results } from "@/components/tools/results";
import { useJob } from "@/components/tools/use-job";
import { Button } from "@/components/ui/button";
import {
  Checkbox,
  Field,
  FieldGroup,
  SegmentedControl,
  TextInput,
} from "@/components/ui/form";
import {
  buildRenamePlan,
  DEFAULT_RENAME_OPTIONS,
  type RenameOptions,
  type RenameStatus,
} from "@/lib/batch-rename";
import { bytesToBlob, type ResultFile } from "@/lib/utils";

const MAX_FILES = 100;
const MAX_SIZE_MB = 500;

const STATUS_STYLES: Record<RenameStatus, string> = {
  ok: "",
  duplicate: "border-err bg-err-soft",
  collision: "border-warn bg-warn-soft",
};

function StatusBadge({ status }: { status: RenameStatus }) {
  if (status === "ok") return <span className="text-ink-soft">OK</span>;
  return (
    <span
      className={`border-2 px-1 font-display text-[10px] uppercase ${
        status === "duplicate" ? "border-err text-err" : "border-warn text-warn"
      }`}
    >
      {status === "duplicate" ? "Duplicate" : "Collision"}
    </span>
  );
}

export default function BatchRenameTool() {
  const queue = useFileQueue({ accept: [], multiple: true, maxFiles: MAX_FILES, maxSizeMb: MAX_SIZE_MB });
  const [options, setOptions] = useState<RenameOptions>(DEFAULT_RENAME_OPTIONS);
  const { state, start, reset, retry } = useJob();

  const plan = useMemo(
    () => buildRenamePlan(queue.files.map((file) => file.name), options),
    [queue.files, options],
  );
  const blocked = plan.duplicates.length > 0;

  function patch(next: Partial<RenameOptions>) {
    setOptions((current) => ({ ...current, ...next }));
  }

  async function renameAndZip() {
    const files = queue.files;
    if (files.length === 0 || blocked) return;
    const entries = plan.entries;
    await start(async ({ report }) => {
      const { zip } = await import("fflate");
      const zipped: Record<string, Uint8Array> = {};
      for (const [index, file] of files.entries()) {
        report(`Reading “${file.name}” (${index + 1} of ${files.length})…`, index / (files.length + 1));
        let bytes: Uint8Array;
        try {
          bytes = new Uint8Array(await file.arrayBuffer());
        } catch {
          throw new Error(
            `“${file.name}” couldn't be read. It may have been moved, deleted or locked by another app — remove it and try again.`,
          );
        }
        zipped[entries[index].renamed] = bytes;
      }
      report("Compressing…", files.length / (files.length + 1));
      const data = await new Promise<Uint8Array>((resolve, reject) => {
        zip(zipped, { level: 6 }, (error, result) =>
          error ? reject(error) : resolve(result),
        );
      });
      const result: ResultFile = {
        name: "renamed-files.zip",
        blob: bytesToBlob(data, "application/zip"),
      };
      return [result];
    }, "Renaming files…");
  }

  return (
    <ToolWidget>
      {state.phase === "running" ? (
        <JobProgress state={state} />
      ) : state.phase === "done" ? (
        <Results
          results={state.results}
          elapsedMs={state.elapsedMs}
          note={`${plan.entries.length} file${plan.entries.length === 1 ? "" : "s"} renamed`}
          onReset={reset}
          resetLabel="Rename more files"
        />
      ) : (
        <div className="space-y-4">
          <FileDropZone
            accept={[]}
            multiple
            maxFiles={MAX_FILES}
            maxSizeMb={MAX_SIZE_MB}
            onFiles={queue.addFiles}
            existingCount={queue.files.length}
            hint="names are previewed live · originals stay untouched"
          />
          <FileList
            files={queue.files}
            onRemove={queue.removeAt}
            onMove={queue.move}
            onUndo={queue.undoRemove}
            undoLabel={queue.lastRemoved}
          />

          <OptionsPanel title="Rename pattern" columns={2}>
            <Field label="Prefix">
              <TextInput
                value={options.prefix}
                onChange={(event) => patch({ prefix: event.target.value })}
                placeholder="e.g. 2026-"
              />
            </Field>
            <Field label="Suffix">
              <TextInput
                value={options.suffix}
                onChange={(event) => patch({ suffix: event.target.value })}
                placeholder="e.g. -final"
              />
            </Field>
            <Field label="Find">
              <TextInput
                value={options.find}
                onChange={(event) => patch({ find: event.target.value })}
                placeholder="text in the name"
              />
            </Field>
            <Field label="Replace with">
              <TextInput
                value={options.replace}
                onChange={(event) => patch({ replace: event.target.value })}
                placeholder="replacement"
              />
            </Field>

            <div className="space-y-3 sm:col-span-2">
              <Checkbox
                label="Add a sequence number"
                checked={options.numbering}
                onChange={(numbering) => patch({ numbering })}
              />
              {options.numbering && (
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field label="Start at">
                    <TextInput
                      type="number"
                      min={0}
                      value={options.start}
                      onChange={(event) => patch({ start: Number(event.target.value) })}
                    />
                  </Field>
                  <Field label="Padding">
                    <TextInput
                      type="number"
                      min={1}
                      max={12}
                      value={options.padding}
                      onChange={(event) => patch({ padding: Number(event.target.value) })}
                    />
                  </Field>
                  <FieldGroup label="Position">
                    <SegmentedControl<"before" | "after">
                      ariaLabel="Number position"
                      value={options.position}
                      onChange={(position) => patch({ position })}
                      options={[
                        { value: "before", label: "Before" },
                        { value: "after", label: "After" },
                      ]}
                    />
                  </FieldGroup>
                </div>
              )}
            </div>
          </OptionsPanel>

          {queue.files.length > 0 && (
            <section
              aria-label="Rename preview"
              className="border-[3px] border-edge bg-card shadow-pixel"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b-[3px] border-edge bg-canvas px-3 py-2">
                <h3 className="font-display text-display-xs uppercase text-ink-soft">Preview</h3>
                <p className="font-body text-sm text-ink-soft">
                  {plan.entries.length} file{plan.entries.length === 1 ? "" : "s"}
                </p>
              </div>
              <div className="max-h-[26rem] overflow-auto">
                <table className="w-full border-collapse text-left">
                  <caption className="sr-only">
                    Original file names and the names they would be renamed to
                  </caption>
                  <thead className="sticky top-0 bg-canvas">
                    <tr className="border-b-[3px] border-edge">
                      <th scope="col" className="py-2 pl-3 pr-3 font-display text-display-xs uppercase text-ink-soft">
                        Before
                      </th>
                      <th scope="col" className="py-2 pr-3 font-display text-display-xs uppercase text-ink-soft">
                        After
                      </th>
                      <th scope="col" className="py-2 pr-3 font-display text-display-xs uppercase text-ink-soft">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {plan.entries.map((entry) => (
                      <tr
                        key={`${entry.index}-${entry.original}`}
                        className={`border-b border-line ${STATUS_STYLES[entry.status]}`}
                      >
                        <th
                          scope="row"
                          className="max-w-[16rem] truncate py-2 pl-3 pr-3 font-body text-base font-normal text-ink-soft"
                          title={entry.original}
                        >
                          {entry.original}
                        </th>
                        <td
                          className="max-w-[16rem] truncate py-2 pr-3 font-body text-base text-ink"
                          title={entry.renamed}
                        >
                          {entry.renamed}
                        </td>
                        <td className="whitespace-nowrap py-2 pr-3 font-display text-display-xs uppercase">
                          <StatusBadge status={entry.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {plan.warnings.length > 0 && (
            <ul
              role="alert"
              className="space-y-1 border-[3px] border-err bg-err-soft p-3 font-body text-base text-ink"
            >
              {plan.warnings.map((warning) => (
                <li key={warning} className="flex items-start gap-2">
                  <span aria-hidden className="mt-2 size-1.5 shrink-0 bg-err" />
                  {warning}
                </li>
              ))}
            </ul>
          )}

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
              Renames happen inside a fresh ZIP — your original files are never modified.
            </p>
            <Button
              size="lg"
              onClick={renameAndZip}
              disabled={queue.files.length === 0 || blocked}
            >
              Rename &amp; download ZIP ({queue.files.length})
            </Button>
          </div>
        </div>
      )}
    </ToolWidget>
  );
}
