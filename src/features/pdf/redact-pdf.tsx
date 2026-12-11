"use client";

import { useEffect, useState } from "react";
import { SearchCheck, ShieldCheck } from "lucide-react";
import type { PDFPageProxy } from "pdfjs-dist";
import { FileDropZone } from "@/components/tools/file-dropzone";
import { FileList } from "@/components/tools/file-list";
import { useFileQueue } from "@/components/tools/file-queue";
import { useHandoffFile } from "@/components/tools/use-handoff";
import { JobError, JobProgress, OptionsPanel, ToolWidget } from "@/components/tools/job-ui";
import { Results } from "@/components/tools/results";
import { useJob } from "@/components/tools/use-job";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, TextInput } from "@/components/ui/form";
import { suffixedName } from "@/lib/utils";
import { savePdf, yieldToUi } from "./pdf-core";
import { loadPdfjs } from "./pdfjs";
import { findMatches, mergeRects, type RedactMatch, type RedactTextItem } from "./redact-core";

/** Render at 2× (capped for huge pages) so the rebuilt pages stay crisp. */
const RENDER_SCALE = 2;
const MAX_CANVAS_DIMENSION = 8192;

function renderScale(width: number, height: number): number {
  const cap = MAX_CANVAS_DIMENSION / Math.max(width, height);
  return Math.max(0.5, Math.min(RENDER_SCALE, cap));
}

/** Text runs in canvas pixel space, ready for the matching core. */
async function pageTextItems(page: PDFPageProxy, scale: number): Promise<RedactTextItem[]> {
  const viewport = page.getViewport({ scale });
  const content = await page.getTextContent();
  const items: RedactTextItem[] = [];
  for (const entry of content.items) {
    if (!("str" in entry) || entry.str.length === 0) continue;
    const [, , , , x, y] = entry.transform;
    // Two corners of the run's box, converted through the viewport so page
    // rotation and the y-flip are handled by pdf.js itself.
    const [left, top] = viewport.convertToViewportPoint(x, y + entry.height);
    const [right, bottom] = viewport.convertToViewportPoint(x + entry.width, y);
    const width = Math.abs(right - left);
    const height = Math.abs(bottom - top);
    if (width <= 0 || height <= 0) continue;
    items.push({
      text: entry.str,
      x: Math.min(left, right),
      y: Math.min(top, bottom),
      width,
      height,
    });
  }
  return items;
}

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const binary = atob(dataUrl.slice(dataUrl.indexOf(",") + 1));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

interface ScanResult {
  total: number;
  perPage: number[];
  rects: RedactMatch[][];
}

export default function RedactPdfTool() {
  const queue = useFileQueue({ accept: ["pdf"], multiple: false, maxFiles: 1, maxSizeMb: 100 });
  const { state, start, reset, retry } = useJob();
  const [termsText, setTermsText] = useState("");
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [padding, setPadding] = useState(2);
  const [scan, setScan] = useState<ScanResult | null>(null);
  const [rebuilt, setRebuilt] = useState(false);

  useHandoffFile(queue, queue.files.length > 0);
  const file = queue.files[0];
  const terms = termsText.split(",").map((term) => term.trim()).filter(Boolean);
  const canScan = Boolean(file) && terms.length > 0;

  // Any change to the document or the needle invalidates a previous scan.
  useEffect(() => {
    setScan(null);
    setRebuilt(false);
  }, [file, termsText, caseSensitive]);

  async function scanDocument() {
    const source = file;
    if (!source) return;
    const needles = terms;
    setRebuilt(false);
    await start(async ({ report }) => {
      const pdfjs = await loadPdfjs();
      report(`Reading “${source.name}”…`, 0);
      const bytes = new Uint8Array(await source.arrayBuffer());
      const doc = await pdfjs.getDocument({ data: bytes }).promise;
      const perPage: number[] = [];
      const rects: RedactMatch[][] = [];
      try {
        for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber++) {
          const page = await doc.getPage(pageNumber);
          const base = page.getViewport({ scale: 1 });
          const scale = renderScale(base.width, base.height);
          const items = await pageTextItems(page, scale);
          const pageRects = mergeRects(
            findMatches(items, needles, { caseSensitive, pageIndex: pageNumber - 1 }),
          );
          rects.push(pageRects);
          perPage.push(pageRects.length);
          page.cleanup();
          report(`Scanning page ${pageNumber} of ${doc.numPages}…`, pageNumber / doc.numPages);
          await yieldToUi();
        }
      } finally {
        await doc.destroy();
      }
      setScan({ total: perPage.reduce((sum, count) => sum + count, 0), perPage, rects });
      return [];
    }, "Scanning for matches…");
  }

  async function rebuild() {
    const source = file;
    const scanned = scan;
    if (!source || !scanned) return;
    const paddingPt = Math.max(0, padding);
    await start(async ({ report }) => {
      const { PDFDocument } = await import("pdf-lib");
      const pdfjs = await loadPdfjs();
      const bytes = new Uint8Array(await source.arrayBuffer());
      const doc = await pdfjs.getDocument({ data: bytes }).promise;
      const out = await PDFDocument.create();
      try {
        for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber++) {
          const page = await doc.getPage(pageNumber);
          const base = page.getViewport({ scale: 1 });
          const scale = renderScale(base.width, base.height);
          const viewport = page.getViewport({ scale });
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.floor(viewport.width));
          canvas.height = Math.max(1, Math.floor(viewport.height));
          const context = canvas.getContext("2d", { alpha: false });
          if (!context) throw new Error("Your browser blocked canvas rendering — try another browser.");
          context.fillStyle = "#ffffff";
          context.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({ canvasContext: context, viewport }).promise;

          // Paint the scanned boxes out on the bitmap: what ships is the
          // image, so the original glyphs and their text never carry over.
          context.fillStyle = "#000000";
          const pad = paddingPt * scale;
          for (const rect of scanned.rects[pageNumber - 1] ?? []) {
            context.fillRect(rect.x - pad, rect.y - pad, rect.width + pad * 2, rect.height + pad * 2);
          }
          page.cleanup();

          const jpeg = await out.embedJpg(dataUrlToBytes(canvas.toDataURL("image/jpeg", 0.92)));
          const outPage = out.addPage([base.width, base.height]);
          outPage.drawImage(jpeg, { x: 0, y: 0, width: base.width, height: base.height });

          report(
            `Redacting page ${pageNumber} of ${doc.numPages}…`,
            (pageNumber / doc.numPages) * 0.9,
          );
          await yieldToUi();
        }
      } finally {
        await doc.destroy();
      }
      report("Writing the redacted PDF…", 0.95);
      const result = await savePdf(out, suffixedName(source.name, "-redacted"));
      setRebuilt(true);
      return [result];
    }, "Redacting…");
  }

  const showResults = state.phase === "done" && rebuilt;
  const showScanSummary = state.phase === "done" && scan !== null && !rebuilt;
  const matchingPages = scan?.perPage.filter((count) => count > 0).length ?? 0;

  return (
    <ToolWidget>
      {showResults ? (
        <Results
          results={state.results}
          elapsedMs={state.elapsedMs}
          note={`${scan?.total ?? 0} ${scan?.total === 1 ? "match" : "matches"} painted out; every page was rebuilt as an image.`}
          onReset={() => {
            queue.clear();
            setScan(null);
            setRebuilt(false);
            reset();
          }}
        />
      ) : state.phase === "running" ? (
        <JobProgress state={state} />
      ) : showScanSummary && scan ? (
        <div className="space-y-4">
          <div className="border-[3px] border-edge bg-canvas/60 p-4">
            <p className="font-display text-display-xs uppercase text-ink">
              {scan.total === 0
                ? "No matches found"
                : `${scan.total} ${scan.total === 1 ? "match" : "matches"} on ${matchingPages} ${matchingPages === 1 ? "page" : "pages"}`}
            </p>
            <p className="mt-1 text-sm text-ink-soft">
              {scan.total === 0
                ? "Nothing matched those terms. Try different wording, or turn off case sensitivity."
                : "Nothing has been redacted yet — review the per-page counts, then rebuild."}
            </p>
            <ul className="mt-3 flex max-h-48 flex-wrap gap-2 overflow-y-auto">
              {scan.perPage.map((count, index) => (
                <li
                  key={index}
                  className={`border-[3px] px-2 py-1 font-body text-sm tabular-nums ${
                    count > 0 ? "border-err bg-err-soft text-ink" : "border-line bg-card text-ink-soft"
                  }`}
                >
                  Page {index + 1} · {count} {count === 1 ? "match" : "matches"}
                </li>
              ))}
            </ul>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button
              variant="secondary"
              onClick={() => {
                setScan(null);
                reset();
              }}
            >
              Change terms
            </Button>
            <Button size="lg" disabled={scan.total === 0} onClick={rebuild}>
              Redact &amp; Rebuild PDF
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <FileDropZone accept={["pdf"]} multiple={false} maxFiles={1} maxSizeMb={100} onFiles={queue.addFiles} existingCount={queue.files.length} />
          <FileList files={queue.files} onRemove={queue.removeAt} onUndo={queue.undoRemove} undoLabel={queue.lastRemoved} />

          {file && (
            <OptionsPanel title="Find & redact">
              <Field
                label="Search terms"
                hint="Separate terms with commas. Every occurrence of every term is redacted."
                className="sm:col-span-2"
              >
                <TextInput
                  value={termsText}
                  onChange={(event) => setTermsText(event.target.value)}
                  placeholder="e.g. John Doe, 123-45-6789"
                  aria-label="Search terms"
                />
              </Field>
              <Field label="Box padding (points)" hint="Grows each black box so thin strokes can't peek out.">
                <TextInput
                  type="number"
                  min={0}
                  max={24}
                  value={padding}
                  onChange={(event) =>
                    setPadding(Math.min(24, Math.max(0, Number(event.target.value) || 0)))
                  }
                  aria-label="Redaction padding in points"
                />
              </Field>
              <div className="flex items-end">
                <Checkbox
                  checked={caseSensitive}
                  onChange={setCaseSensitive}
                  label="Case-sensitive matching"
                />
              </div>
            </OptionsPanel>
          )}

          <p className="flex items-start gap-2 border-[3px] border-edge bg-ok-soft p-3 text-sm text-ink">
            <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>
              True redaction: each page is rendered, the matches are painted out, and the PDF is
              rebuilt from those images. The underlying text is removed, not just covered. The
              output is image-only, so its links, forms and selectable text are gone too.
            </span>
          </p>

          {state.phase === "error" && <JobError error={state.error} detail={state.errorDetail} kind={state.errorKind} onRetry={retry} onDismiss={reset} />}

          <div className="flex items-center justify-between gap-4">
            <p className="text-sm text-ink-soft">Scan first to see the match count per page — nothing is rebuilt until you confirm.</p>
            <Button size="lg" disabled={!canScan} onClick={scanDocument}>
              <SearchCheck className="size-4" aria-hidden />
              Scan for Matches
            </Button>
          </div>
        </div>
      )}
    </ToolWidget>
  );
}
