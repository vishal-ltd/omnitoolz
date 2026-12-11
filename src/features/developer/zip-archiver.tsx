"use client";

import { useEffect, useState } from "react";
import { FileDropZone } from "@/components/tools/file-dropzone";
import { FileList } from "@/components/tools/file-list";
import { useFileQueue } from "@/components/tools/file-queue";
import { useHandoffFile } from "@/components/tools/use-handoff";
import { JobError, JobProgress, OptionsPanel, ToolWidget } from "@/components/tools/job-ui";
import { Results } from "@/components/tools/results";
import { useJob } from "@/components/tools/use-job";
import { Button } from "@/components/ui/button";
import { Field, SegmentedControl, Select } from "@/components/ui/form";
import { bytesToBlob, type ResultFile } from "@/lib/utils";
import { unzipBounded } from "@/lib/safe-unzip";

type Mode = "create" | "extract";

const LEVELS = { store: 0, balanced: 6, maximum: 9 } as const;
type LevelKey = keyof typeof LEVELS;

const MIME_BY_EXT: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  svg: "image/svg+xml",
  pdf: "application/pdf",
  json: "application/json",
  txt: "text/plain",
  csv: "text/csv",
  md: "text/markdown",
  html: "text/html",
  css: "text/css",
  js: "text/javascript",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  mp4: "video/mp4",
  zip: "application/zip",
};

function mimeFor(name: string): string {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  return MIME_BY_EXT[ext] ?? "application/octet-stream";
}

/** Flattens folders into the filename, then de-duplicates. */
function safeEntryName(path: string, used: Set<string>): string {
  const flat = path.replace(/\\/g, "/").replace(/^\/+/, "").replace(/\/+$/, "").replace(/\//g, "-");
  const base = flat || "file";
  const dot = base.lastIndexOf(".");
  let name = base;
  let n = 2;
  while (used.has(name)) {
    name = dot > 0 ? `${base.slice(0, dot)}-${n}${base.slice(dot)}` : `${base}-${n}`;
    n++;
  }
  used.add(name);
  return name;
}

const MAX_EXTRACTED_FILES = 300;

export default function ZipArchiverTool() {
  const [mode, setMode] = useState<Mode>("create");
  const createQueue = useFileQueue({ accept: [], multiple: true, maxFiles: 50, maxSizeMb: 200 });
  const extractQueue = useFileQueue({ accept: ["zip"], multiple: false, maxFiles: 1, maxSizeMb: 200 });
  useHandoffFile(extractQueue, extractQueue.files.length > 0);
  const [level, setLevel] = useState<LevelKey>("balanced");
  const { state, start, reset, retry } = useJob();

  // A ZIP handed over from the homepage dropzone belongs in Extract mode.
  useEffect(() => {
    if (extractQueue.files.length > 0) setMode("extract");
  }, [extractQueue.files]);

  async function createZip() {
    const files = createQueue.files;
    if (files.length === 0) return;
    await start(async ({ report }) => {
      const { zip } = await import("fflate");
      const entries: Record<string, Uint8Array> = {};
      const used = new Set<string>();
      for (const [index, file] of files.entries()) {
        report(`Reading ${file.name}…`, index / (files.length + 1));
        const name = safeEntryName(file.name, used);
        entries[name] = new Uint8Array(await file.arrayBuffer());
      }
      report("Compressing…", files.length / (files.length + 1));
      const data = await new Promise<Uint8Array>((resolve, reject) => {
        zip(entries, { level: LEVELS[level] }, (error, result) =>
          error ? reject(error) : resolve(result),
        );
      });
      const stamp = new Date().toISOString().slice(0, 10);
      const result: ResultFile = {
        name: `archive-${stamp}.zip`,
        blob: bytesToBlob(data, "application/zip"),
      };
      return [result];
    }, "Building ZIP…");
  }

  async function extractZip() {
    const file = extractQueue.files[0];
    if (!file) return;
    await start(async ({ report }) => {
      report("Reading archive…", 0.1);
      const bytes = new Uint8Array(await file.arrayBuffer());
      const entries = unzipBounded(bytes);
      const paths = Object.keys(entries).filter((path) => !path.endsWith("/"));
      if (paths.length === 0) throw new Error("This ZIP contains no files to extract.");
      const used = new Set<string>();
      const results: ResultFile[] = [];
      for (const [index, path] of paths.slice(0, MAX_EXTRACTED_FILES).entries()) {
        report(`Extracting ${path}…`, 0.1 + 0.85 * (index / paths.length));
        const name = safeEntryName(path, used);
        results.push({ name, blob: bytesToBlob(entries[path], mimeFor(name)) });
      }
      return results;
    }, "Extracting ZIP…");
  }

  const note =
    state.phase === "done"
      ? mode === "extract"
        ? `${state.results.length} file${state.results.length === 1 ? "" : "s"} extracted`
        : `${createQueue.files.length} file${createQueue.files.length === 1 ? "" : "s"} archived`
      : undefined;

  return (
    <ToolWidget>
      {state.phase === "running" ? (
        <JobProgress state={state} />
      ) : state.phase === "done" ? (
        <Results
          results={state.results}
          elapsedMs={state.elapsedMs}
          zipBaseName="extracted-files"
          note={note}
          onReset={reset}
          resetLabel={mode === "create" ? "Build another ZIP" : "Extract another ZIP"}
        />
      ) : (
        <div className="space-y-4">
          <SegmentedControl<Mode>
            ariaLabel="ZIP mode"
            value={mode}
            onChange={(value) => {
              setMode(value);
              reset();
            }}
            options={[
              { value: "create", label: "Create ZIP" },
              { value: "extract", label: "Extract ZIP" },
            ]}
          />

          {mode === "create" ? (
            <>
              <FileDropZone
                accept={[]}
                multiple
                maxFiles={50}
                maxSizeMb={200}
                onFiles={createQueue.addFiles}
                existingCount={createQueue.files.length}
                hint="any file type · up to 50 files"
              />
              <FileList
                files={createQueue.files}
                onRemove={createQueue.removeAt}
                onMove={createQueue.move}
                onUndo={createQueue.undoRemove}
                undoLabel={createQueue.lastRemoved}
              />
              <OptionsPanel title="Options" columns={1}>
                <Field label="Compression">
                  <Select value={level} onChange={(event) => setLevel(event.target.value as LevelKey)} aria-label="Compression level">
                    <option value="store">Store only (fastest, no compression)</option>
                    <option value="balanced">Balanced (recommended)</option>
                    <option value="maximum">Maximum (slowest, smallest)</option>
                  </Select>
                </Field>
              </OptionsPanel>
              {state.phase === "error" && (
                <JobError error={state.error} detail={state.errorDetail} kind={state.errorKind} onRetry={retry} onDismiss={reset} />
              )}
              <Button size="lg" onClick={createZip} disabled={createQueue.files.length === 0}>
                Create ZIP ({createQueue.files.length} file{createQueue.files.length === 1 ? "" : "s"})
              </Button>
            </>
          ) : (
            <>
              <FileDropZone
                accept={["zip"]}
                multiple={false}
                maxFiles={1}
                maxSizeMb={200}
                onFiles={extractQueue.addFiles}
                existingCount={extractQueue.files.length}
                hint="a .zip archive"
              />
              <FileList
                files={extractQueue.files}
                onRemove={extractQueue.removeAt}
                onUndo={extractQueue.undoRemove}
                undoLabel={extractQueue.lastRemoved}
              />
              {state.phase === "error" && (
                <JobError error={state.error} detail={state.errorDetail} kind={state.errorKind} onRetry={retry} onDismiss={reset} />
              )}
              <Button size="lg" onClick={extractZip} disabled={extractQueue.files.length === 0}>
                Extract ZIP
              </Button>
              <p className="text-sm text-ink-soft">
                Extracts up to {MAX_EXTRACTED_FILES} files with a bounded memory budget so a crafted archive can&apos;t exhaust the tab.
              </p>
            </>
          )}
        </div>
      )}
    </ToolWidget>
  );
}
