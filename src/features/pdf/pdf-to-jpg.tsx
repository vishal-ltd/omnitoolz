"use client";

import { useState } from "react";
import { FileDropZone } from "@/components/tools/file-dropzone";
import { FileList } from "@/components/tools/file-list";
import { useFileQueue } from "@/components/tools/file-queue";
import { useHandoffFile } from "@/components/tools/use-handoff";
import { JobError, JobProgress, OptionsPanel, ToolWidget } from "@/components/tools/job-ui";
import { Results } from "@/components/tools/results";
import { useJob } from "@/components/tools/use-job";
import { Button } from "@/components/ui/button";
import { Field, RangeInput, Select, TextInput } from "@/components/ui/form";
import { parsePageRanges } from "@/lib/page-ranges";
import { baseName, type ResultFile } from "@/lib/utils";
import { outputBaseName } from "./pdf-core";
import { loadPdfjs } from "./pdfjs";

const IMAGE_FORMATS = {
  jpg: { label: "JPG", mime: "image/jpeg", extension: "jpg", lossy: true },
  png: { label: "PNG", mime: "image/png", extension: "png", lossy: false },
  webp: { label: "WebP", mime: "image/webp", extension: "webp", lossy: true },
} as const;

type ImageFormat = keyof typeof IMAGE_FORMATS;

export default function PdfToJpgTool() {
  const queue = useFileQueue({ accept: ["pdf"], multiple: false, maxFiles: 1, maxSizeMb: 100 });
  const { state, start, reset, retry } = useJob();

  useHandoffFile(queue, queue.files.length > 0);
  const [dpi, setDpi] = useState("150");
  const [quality, setQuality] = useState(85);
  const [format, setFormat] = useState<ImageFormat>("jpg");
  const [pagesInput, setPagesInput] = useState("");

  const file = queue.files[0];
  const target = IMAGE_FORMATS[format];

  async function convert() {
    const source = file!;
    const base = outputBaseName(source);
    await start(async ({ report }) => {
      const pdfjs = await loadPdfjs();
      const bytes = await source.arrayBuffer();
      const doc = await pdfjs.getDocument({ data: bytes }).promise;
      const pageCount = doc.numPages;
      const targets = pagesInput.trim()
        ? parsePageRanges(pagesInput, pageCount)
        : Array.from({ length: pageCount }, (_, i) => i);

      const results: ResultFile[] = [];
      for (const [index, pageIndex] of targets.entries()) {
        report(`Rendering page ${pageIndex + 1} of ${pageCount}…`, (index + 0.4) / targets.length);
        const page = await doc.getPage(pageIndex + 1);
        const viewport = page.getViewport({ scale: Number(dpi) / 72 });
        // Browsers hand back a blank canvas (or crash) past their pixel limit.
        if (viewport.width * viewport.height > 268_435_456) {
          throw new Error(
            `Page ${pageIndex + 1} at ${dpi} DPI would be ${Math.round(viewport.width)}×${Math.round(viewport.height)}px — too large for the browser. Lower the DPI and try again.`,
          );
        }
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.floor(viewport.width));
        canvas.height = Math.max(1, Math.floor(viewport.height));
        const context = canvas.getContext("2d", { alpha: false });
        if (!context) throw new Error("Your browser blocked canvas rendering — try another browser.");
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: context, viewport }).promise;
        page.cleanup();
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, target.mime, target.lossy ? quality / 100 : undefined),
        );
        if (!blob) throw new Error(`Rendering page ${pageIndex + 1} failed. Try a lower DPI.`);
        if (blob.type !== target.mime) {
          throw new Error(`This browser can't export ${target.label} images. Pick another format.`);
        }
        results.push({ name: `${base}-page-${pageIndex + 1}.${target.extension}`, blob });
      }
      await doc.destroy();
      return results;
    }, "Preparing the PDF…");
  }

  return (
    <ToolWidget>
      {state.phase === "done" ? (
        <Results
          results={state.results}
          elapsedMs={state.elapsedMs}
          zipBaseName={baseName(file?.name ?? "document")}
          onReset={() => {
            queue.clear();
            setPagesInput("");
            reset();
          }}
        />
      ) : state.phase === "running" ? (
        <JobProgress state={state} />
      ) : (
        <div className="space-y-4">
          <FileDropZone accept={["pdf"]} multiple={false} maxFiles={1} maxSizeMb={100} onFiles={queue.addFiles} existingCount={queue.files.length} />
          <FileList files={queue.files} onRemove={queue.removeAt} onUndo={queue.undoRemove} undoLabel={queue.lastRemoved} />

          {file && (
            <OptionsPanel title="Image settings">
              <Field label="Format">
                <Select
                  value={format}
                  onChange={(event) => setFormat(event.target.value as ImageFormat)}
                  aria-label="Output image format"
                >
                  <option value="jpg">JPG — smallest photos</option>
                  <option value="png">PNG — lossless, crisp text</option>
                  <option value="webp">WebP — modern and compact</option>
                </Select>
              </Field>
              <Field label="Resolution" hint="96 DPI for screens · 150 balanced · 300 print">
                <Select value={dpi} onChange={(event) => setDpi(event.target.value)} aria-label="Output resolution">
                  <option value="96">96 DPI — screen</option>
                  <option value="150">150 DPI — balanced</option>
                  <option value="300">300 DPI — print</option>
                </Select>
              </Field>
              {target.lossy && (
                <Field label={`${target.label} quality — ${quality}`}>
                  <RangeInput value={quality} min={50} max={100} onChange={setQuality} suffix="%" />
                </Field>
              )}
              <Field
                label="Pages (optional)"
                hint="Leave empty to convert every page — e.g. 1-5"
                className={target.lossy ? "sm:col-span-2" : undefined}
              >
                <TextInput
                  value={pagesInput}
                  onChange={(event) => setPagesInput(event.target.value)}
                  placeholder="All pages"
                  aria-label="Pages to convert"
                />
              </Field>
            </OptionsPanel>
          )}

          {state.phase === "error" && <JobError error={state.error} detail={state.errorDetail} kind={state.errorKind} onRetry={retry} onDismiss={reset} />}

          <div className="flex items-center justify-between gap-4">
            <p className="text-sm text-ink-soft">
              Multi-page PDFs download as a ZIP of {target.label} images.
            </p>
            <Button size="lg" disabled={!file} onClick={convert}>
              Convert to {target.label}
            </Button>
          </div>
        </div>
      )}
    </ToolWidget>
  );
}
