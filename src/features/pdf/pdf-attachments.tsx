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
import { Checkbox } from "@/components/ui/form";
import { suffixedName } from "@/lib/utils";
import { listEmbeddedFiles, removeEmbeddedFiles, type PdfAttachmentEntry } from "./attachment-core";
import { loadPdf, savePdf } from "./pdf-core";

export default function PdfAttachmentsTool() {
  const pdfQueue = useFileQueue({ accept: ["pdf"], multiple: false, maxFiles: 1, maxSizeMb: 100 });
  const attachQueue = useFileQueue({ accept: [], multiple: true, maxFiles: 20, maxSizeMb: 100 });
  const { state, start, reset, retry } = useJob();

  const [existing, setExisting] = useState<PdfAttachmentEntry[] | null>(null);
  const [markedForRemoval, setMarkedForRemoval] = useState<Set<string>>(new Set());
  const [listError, setListError] = useState<string | null>(null);

  useHandoffFile(pdfQueue, pdfQueue.files.length > 0);

  const pdf = pdfQueue.files[0];

  useEffect(() => {
    if (!pdf) {
      setExisting(null);
      setMarkedForRemoval(new Set());
      setListError(null);
      return;
    }
    let cancelled = false;
    setExisting(null);
    setMarkedForRemoval(new Set());
    setListError(null);
    loadPdf(pdf)
      .then((doc) => {
        if (!cancelled) setExisting(listEmbeddedFiles(doc));
      })
      .catch((error: unknown) => {
        if (!cancelled) setListError(error instanceof Error ? error.message : String(error));
      });
    return () => {
      cancelled = true;
    };
  }, [pdf]);

  function toggleRemoval(entry: PdfAttachmentEntry) {
    setMarkedForRemoval((current) => {
      const next = new Set(current);
      if (next.has(entry.name)) next.delete(entry.name);
      else next.add(entry.name);
      return next;
    });
  }

  const changed = markedForRemoval.size > 0 || attachQueue.files.length > 0;

  async function apply() {
    const source = pdf!;
    const removals = [...markedForRemoval];
    const additions = attachQueue.files;
    await start(async ({ report }) => {
      const doc = await loadPdf(source);
      if (removals.length > 0) {
        report(`Removing ${removals.length} ${removals.length === 1 ? "attachment" : "attachments"}…`, 0.3);
        removeEmbeddedFiles(doc, removals);
      }
      for (const [index, file] of additions.entries()) {
        report(
          `Attaching ${file.name}…`,
          0.4 + ((index + 1) / Math.max(1, additions.length)) * 0.5,
        );
        const bytes = new Uint8Array(await file.arrayBuffer());
        await doc.attach(bytes, file.name, file.type ? { mimeType: file.type } : undefined);
      }
      return [await savePdf(doc, suffixedName(source.name, "-attachments"))];
    }, "Updating attachments…");
  }

  return (
    <ToolWidget>
      {state.phase === "done" ? (
        <Results
          results={state.results}
          elapsedMs={state.elapsedMs}
          onReset={() => {
            pdfQueue.clear();
            attachQueue.clear();
            reset();
          }}
        />
      ) : state.phase === "running" ? (
        <JobProgress state={state} />
      ) : (
        <div className="space-y-4">
          <FileDropZone
            accept={["pdf"]}
            multiple={false}
            maxFiles={1}
            maxSizeMb={100}
            onFiles={pdfQueue.addFiles}
            existingCount={pdfQueue.files.length}
            hint="The PDF that will carry the attachments."
          />
          <FileList
            files={pdfQueue.files}
            onRemove={pdfQueue.removeAt}
            onUndo={pdfQueue.undoRemove}
            undoLabel={pdfQueue.lastRemoved}
          />

          {pdf && (
            <OptionsPanel title="Attachments in this PDF" columns={1}>
              {listError ? (
                <p className="text-sm text-err">{listError}</p>
              ) : existing === null ? (
                <p className="text-sm text-ink-soft">Reading attachments…</p>
              ) : existing.length === 0 ? (
                <p className="text-sm text-ink-soft">No embedded files yet.</p>
              ) : (
                <div className="space-y-1">
                  <p className="text-sm text-ink-soft">
                    {existing.length} embedded {existing.length === 1 ? "file" : "files"} — tick to remove:
                  </p>
                  {existing.map((entry) => (
                    <Checkbox
                      key={`${entry.key}-${entry.ref.toString()}`}
                      label={markedForRemoval.has(entry.name) ? `${entry.name} (will be removed)` : entry.name}
                      checked={markedForRemoval.has(entry.name)}
                      onChange={() => toggleRemoval(entry)}
                    />
                  ))}
                </div>
              )}
            </OptionsPanel>
          )}

          {pdf && (
            <>
              <FileDropZone
                accept={[]}
                multiple
                maxFiles={20}
                maxSizeMb={100}
                onFiles={attachQueue.addFiles}
                existingCount={attachQueue.files.length}
                hint="Any file type can be attached — images, ZIPs, CSVs, fonts…"
              />
              <FileList
                files={attachQueue.files}
                onRemove={attachQueue.removeAt}
                onUndo={attachQueue.undoRemove}
                undoLabel={attachQueue.lastRemoved}
              />
            </>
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

          <div className="flex items-center justify-between gap-4">
            <p className="text-sm text-ink-soft">
              Removed attachments are purged from the saved file, not just hidden.
            </p>
            <Button size="lg" disabled={!pdf || !changed} onClick={apply}>
              Update Attachments
            </Button>
          </div>
        </div>
      )}
    </ToolWidget>
  );
}
