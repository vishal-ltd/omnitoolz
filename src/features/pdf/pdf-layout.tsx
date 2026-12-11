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
import { Field, Select, TextInput } from "@/components/ui/form";
import { suffixedName } from "@/lib/utils";
import {
  N_UP_CHOICES,
  SHEET_SIZES,
  bookletSides,
  rotatedPlacement,
  interleaveOrder,
  nUpCells,
  nUpGrid,
  nUpSheetCount,
  repeatEachPage,
  resizeTarget,
  reverseOrder,
  sheetSize,
  type NUpCount,
  type SheetSizeId,
} from "./layout-core";
import { loadPdf, savePdf } from "./pdf-core";

type Mode = "n-up" | "booklet" | "interleave" | "duplicate" | "reverse" | "margins" | "resize";
type Orientation = "auto" | "portrait" | "landscape";
type FitMode = "fit" | "stretch";

const SHEET_IDS = Object.keys(SHEET_SIZES) as SheetSizeId[];

const ACTION_LABELS: Record<Mode, string> = {
  "n-up": "Make N-up Sheets",
  booklet: "Make Booklet",
  interleave: "Interleave PDFs",
  duplicate: "Duplicate Pages",
  reverse: "Reverse Pages",
  margins: "Add Margins",
  resize: "Resize Pages",
};

/** Parse a number input, clamp it and fall back when the field is not a number. */
function toNumber(value: string, fallback: number, min: number, max: number): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

export default function PdfLayoutTool() {
  const queue = useFileQueue({ accept: ["pdf"], multiple: true, maxFiles: 2, maxSizeMb: 100 });
  const { state, start, reset, retry } = useJob();

  useHandoffFile(queue, queue.files.length > 0);

  const [mode, setMode] = useState<Mode>("n-up");
  const [nUp, setNUp] = useState<NUpCount>(4);
  const [nUpSheet, setNUpSheet] = useState<SheetSizeId>("a4");
  const [margin, setMargin] = useState(0);
  const [gap, setGap] = useState(0);
  const [bookletSheet, setBookletSheet] = useState<SheetSizeId>("a4");
  const [copies, setCopies] = useState(2);
  const [pageMargins, setPageMargins] = useState({ top: 24, right: 24, bottom: 24, left: 24 });
  const [resizeSheet, setResizeSheet] = useState<SheetSizeId>("a4");
  const [orientation, setOrientation] = useState<Orientation>("auto");
  const [fitMode, setFitMode] = useState<FitMode>("fit");

  const file = queue.files[0];
  const ready = mode === "interleave" ? queue.files.length === 2 : queue.files.length > 0;

  async function buildLayout(
    files: File[],
    report: (message: string, progress?: number) => void,
  ) {
    const { PDFDocument, degrees } = await import("pdf-lib");

    if (mode === "interleave") {
      const [first, second] = await Promise.all([loadPdf(files[0]), loadPdf(files[1])]);
      const order = interleaveOrder(first.getPageCount(), second.getPageCount());
      const out = await PDFDocument.create();
      report("Copying pages from both files…", 0.15);
      const copiesByDoc = [
        await out.copyPages(first, first.getPageIndices()),
        await out.copyPages(second, second.getPageIndices()),
      ];
      for (const [index, item] of order.entries()) {
        out.addPage(copiesByDoc[item.doc][item.page]);
        if (index % 25 === 0 || index === order.length - 1) {
          report(
            `Interleaving page ${index + 1} of ${order.length}…`,
            0.15 + ((index + 1) / Math.max(1, order.length)) * 0.8,
          );
        }
      }
      return out;
    }

    if (mode === "duplicate") {
      const sourceDoc = await loadPdf(files[0]);
      const order = repeatEachPage(sourceDoc.getPageCount(), copies);
      const out = await PDFDocument.create();
      report(`Copying ${order.length} pages…`, 0.2);
      const copied = await out.copyPages(sourceDoc, order);
      for (const [index, page] of copied.entries()) {
        out.addPage(page);
        if (index % 25 === 0 || index === copied.length - 1) {
          report(
            `Assembling page ${index + 1} of ${copied.length}…`,
            0.2 + ((index + 1) / Math.max(1, copied.length)) * 0.7,
          );
        }
      }
      return out;
    }

    if (mode === "reverse") {
      const sourceDoc = await loadPdf(files[0]);
      const order = reverseOrder(sourceDoc.getPageCount());
      const out = await PDFDocument.create();
      report("Copying pages in reverse…", 0.3);
      const copied = await out.copyPages(sourceDoc, order);
      for (const page of copied) out.addPage(page);
      return out;
    }

    const sourceDoc = await loadPdf(files[0]);
    const pages = sourceDoc.getPages();
    const out = await PDFDocument.create();

    if (mode === "booklet") {
      const sides = bookletSides(pages.length);
      const sheet = sheetSize(bookletSheet, true);
      const cells = nUpCells(sheet, { cols: 2, rows: 1 }, 0, 0);
      for (const [sideIndex, side] of sides.entries()) {
        const outPage = out.addPage([sheet.width, sheet.height]);
        for (const [cellIndex, pageIndex] of side.entries()) {
          if (pageIndex < 0) continue;
          const page = pages[pageIndex];
          const embedded = await out.embedPage(page);
          const placement = rotatedPlacement(cells[cellIndex], page.getSize(), page.getRotation().angle);
          outPage.drawPage(embedded, { ...placement, rotate: degrees(placement.rotate) });
        }
        report(`Building booklet side ${sideIndex + 1} of ${sides.length}…`, (sideIndex + 1) / sides.length);
      }
      return out;
    }

    if (mode === "margins") {
      for (const [index, page] of pages.entries()) {
        const rotation = page.getRotation().angle;
        const size = page.getSize();
        const display =
          Math.abs(rotation % 180) === 90
            ? { width: size.height, height: size.width }
            : size;
        const outPage = out.addPage([
          display.width + pageMargins.left + pageMargins.right,
          display.height + pageMargins.top + pageMargins.bottom,
        ]);
        const embedded = await out.embedPage(page);
        const box = {
          x: pageMargins.left,
          y: pageMargins.bottom,
          width: display.width,
          height: display.height,
        };
        const placement = rotatedPlacement(box, size, rotation, true);
        outPage.drawPage(embedded, { ...placement, rotate: degrees(placement.rotate) });
        report(`Adding margins to page ${index + 1} of ${pages.length}…`, (index + 1) / pages.length);
      }
      return out;
    }

    if (mode === "resize") {
      const target = sheetSize(resizeSheet, false);
      for (const [index, page] of pages.entries()) {
        const size = page.getSize();
        const box = resizeTarget(size, target, orientation);
        const outPage = out.addPage([box.width, box.height]);
        const embedded = await out.embedPage(page);
        const placement = rotatedPlacement(
          { x: 0, y: 0, width: box.width, height: box.height },
          size,
          page.getRotation().angle,
          fitMode === "stretch",
        );
        outPage.drawPage(embedded, { ...placement, rotate: degrees(placement.rotate) });
        report(`Resizing page ${index + 1} of ${pages.length}…`, (index + 1) / pages.length);
      }
      return out;
    }

    // N-up: fill each sheet row-major from the top-left cell.
    const grid = nUpGrid(nUp);
    const sheet = sheetSize(nUpSheet, grid.cols > grid.rows);
    const cells = nUpCells(sheet, grid, margin, gap);
    const sheetCount = nUpSheetCount(pages.length, nUp);
    for (let start = 0; start < pages.length; start += nUp) {
      const outPage = out.addPage([sheet.width, sheet.height]);
      const end = Math.min(start + nUp, pages.length);
      for (let index = start; index < end; index++) {
        const cell = cells[index - start];
        if (cell.width <= 0 || cell.height <= 0) continue;
        const page = pages[index];
        const embedded = await out.embedPage(page);
        const placement = rotatedPlacement(cell, page.getSize(), page.getRotation().angle);
        outPage.drawPage(embedded, { ...placement, rotate: degrees(placement.rotate) });
      }
      report(`Laying out sheet ${start / nUp + 1} of ${sheetCount}…`, end / pages.length);
    }
    return out;
  }

  async function run() {
    const files = queue.files;
    if (files.length === 0) return;
    const source = files[0];
    await start(async ({ report }) => {
      const doc = await buildLayout(files, report);
      report("Writing the PDF…", 1);
      return [await savePdf(doc, suffixedName(source.name, "-layout"))];
    }, "Laying out pages…");
  }

  const hint =
    mode === "interleave"
      ? queue.files.length === 2
        ? "Pages alternate between both files, tails kept"
        : "Add two PDFs to interleave them"
      : mode === "booklet"
        ? "Two pages per side, printed in booklet order"
        : mode === "n-up"
          ? `${nUp} pages per sheet`
          : mode === "duplicate"
            ? `Each page appears ${copies} ${copies === 1 ? "time" : "times"}`
            : mode === "reverse"
              ? "Last page becomes first"
              : mode === "margins"
                ? "Content keeps its original size"
                : "Fit keeps the aspect ratio";

  return (
    <ToolWidget>
      {state.phase === "done" ? (
        <Results
          results={state.results}
          elapsedMs={state.elapsedMs}
          onReset={() => {
            queue.clear();
            reset();
          }}
        />
      ) : state.phase === "running" ? (
        <JobProgress state={state} />
      ) : (
        <div className="space-y-4">
          <FileDropZone
            accept={["pdf"]}
            multiple
            maxFiles={2}
            maxSizeMb={100}
            onFiles={queue.addFiles}
            existingCount={queue.files.length}
            hint={
              mode === "interleave"
                ? "Add the two PDFs to weave together."
                : "One PDF is enough for this mode."
            }
          />
          <FileList
            files={queue.files}
            onRemove={queue.removeAt}
            onUndo={queue.undoRemove}
            undoLabel={queue.lastRemoved}
            onMove={queue.move}
          />
          {mode !== "interleave" && queue.files.length > 1 && (
            <p className="text-sm text-ink-soft">Only the first file is used in this mode.</p>
          )}

          {file && (
            <OptionsPanel title="Layout">
              <Field label="Mode" className="sm:col-span-2">
                <Select
                  value={mode}
                  onChange={(event) => setMode(event.target.value as Mode)}
                  aria-label="Layout mode"
                >
                  <option value="n-up">N-up — pages per sheet</option>
                  <option value="booklet">Booklet — saddle stitch</option>
                  <option value="interleave">Interleave — alternate two PDFs</option>
                  <option value="duplicate">Duplicate — repeat each page</option>
                  <option value="reverse">Reverse — flip page order</option>
                  <option value="margins">Margins — pad every page</option>
                  <option value="resize">Resize — new page size</option>
                </Select>
              </Field>

              {mode === "n-up" && (
                <>
                  <Field label="Pages per sheet">
                    <Select
                      value={String(nUp)}
                      onChange={(event) => setNUp(Number(event.target.value) as NUpCount)}
                      aria-label="Pages per sheet"
                    >
                      {N_UP_CHOICES.map((count) => (
                        <option key={count} value={count}>
                          {count} pages
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Sheet size">
                    <Select
                      value={nUpSheet}
                      onChange={(event) => setNUpSheet(event.target.value as SheetSizeId)}
                      aria-label="Sheet size"
                    >
                      {SHEET_IDS.map((id) => (
                        <option key={id} value={id}>
                          {SHEET_SIZES[id].label}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Margin (pt)" hint="Space around the sheet edge">
                    <TextInput
                      type="number"
                      min={0}
                      max={200}
                      value={margin}
                      onChange={(event) => setMargin(toNumber(event.target.value, 0, 0, 200))}
                      aria-label="Sheet margin in points"
                    />
                  </Field>
                  <Field label="Gap (pt)" hint="Space between cells">
                    <TextInput
                      type="number"
                      min={0}
                      max={100}
                      value={gap}
                      onChange={(event) => setGap(toNumber(event.target.value, 0, 0, 100))}
                      aria-label="Gap between cells in points"
                    />
                  </Field>
                </>
              )}

              {mode === "booklet" && (
                <>
                  <Field label="Sheet size" className="sm:col-span-2">
                    <Select
                      value={bookletSheet}
                      onChange={(event) => setBookletSheet(event.target.value as SheetSizeId)}
                      aria-label="Booklet sheet size"
                    >
                      {SHEET_IDS.map((id) => (
                        <option key={id} value={id}>
                          {SHEET_SIZES[id].label}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <p className="text-sm text-ink-soft sm:col-span-2">
                    Sides print in booklet order: sheet 1 front, sheet 1 back, then the next sheet.
                    Blank filler sides stay empty.
                  </p>
                </>
              )}

              {mode === "interleave" && (
                <p className="text-sm text-ink-soft sm:col-span-2">
                  Pages alternate starting with the first file. Any extra pages of the longer
                  document are kept at the end.
                </p>
              )}

              {mode === "duplicate" && (
                <Field label="Copies of each page" hint="1 to 10">
                  <TextInput
                    type="number"
                    min={1}
                    max={10}
                    value={copies}
                    onChange={(event) =>
                      setCopies(Math.round(toNumber(event.target.value, 1, 1, 10)))
                    }
                    aria-label="Copies of each page"
                  />
                </Field>
              )}

              {mode === "reverse" && (
                <p className="text-sm text-ink-soft sm:col-span-2">
                  Every page is kept; only the order is flipped.
                </p>
              )}

              {mode === "margins" && (
                <>
                  <Field label="Top (pt)">
                    <TextInput
                      type="number"
                      min={0}
                      max={500}
                      value={pageMargins.top}
                      onChange={(event) =>
                        setPageMargins((current) => ({
                          ...current,
                          top: toNumber(event.target.value, 0, 0, 500),
                        }))
                      }
                      aria-label="Top margin in points"
                    />
                  </Field>
                  <Field label="Right (pt)">
                    <TextInput
                      type="number"
                      min={0}
                      max={500}
                      value={pageMargins.right}
                      onChange={(event) =>
                        setPageMargins((current) => ({
                          ...current,
                          right: toNumber(event.target.value, 0, 0, 500),
                        }))
                      }
                      aria-label="Right margin in points"
                    />
                  </Field>
                  <Field label="Bottom (pt)">
                    <TextInput
                      type="number"
                      min={0}
                      max={500}
                      value={pageMargins.bottom}
                      onChange={(event) =>
                        setPageMargins((current) => ({
                          ...current,
                          bottom: toNumber(event.target.value, 0, 0, 500),
                        }))
                      }
                      aria-label="Bottom margin in points"
                    />
                  </Field>
                  <Field label="Left (pt)">
                    <TextInput
                      type="number"
                      min={0}
                      max={500}
                      value={pageMargins.left}
                      onChange={(event) =>
                        setPageMargins((current) => ({
                          ...current,
                          left: toNumber(event.target.value, 0, 0, 500),
                        }))
                      }
                      aria-label="Left margin in points"
                    />
                  </Field>
                </>
              )}

              {mode === "resize" && (
                <>
                  <Field label="Sheet size">
                    <Select
                      value={resizeSheet}
                      onChange={(event) => setResizeSheet(event.target.value as SheetSizeId)}
                      aria-label="Resize sheet size"
                    >
                      {SHEET_IDS.map((id) => (
                        <option key={id} value={id}>
                          {SHEET_SIZES[id].label}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Orientation">
                    <Select
                      value={orientation}
                      onChange={(event) => setOrientation(event.target.value as Orientation)}
                      aria-label="Target orientation"
                    >
                      <option value="auto">Auto — match the page</option>
                      <option value="portrait">Portrait</option>
                      <option value="landscape">Landscape</option>
                    </Select>
                  </Field>
                  <Field label="Fit mode" className="sm:col-span-2">
                    <Select
                      value={fitMode}
                      onChange={(event) => setFitMode(event.target.value as FitMode)}
                      aria-label="Fit mode"
                    >
                      <option value="fit">Fit — keep the aspect ratio</option>
                      <option value="stretch">Stretch — fill the sheet</option>
                    </Select>
                  </Field>
                </>
              )}
            </OptionsPanel>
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
            <p className="text-sm text-ink-soft">{hint}</p>
            <Button size="lg" disabled={!ready} onClick={run}>
              {ACTION_LABELS[mode]}
            </Button>
          </div>
        </div>
      )}
    </ToolWidget>
  );
}
