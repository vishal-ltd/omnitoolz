"use client";

import { useEffect, useRef, useState } from "react";
import { FileDropZone } from "@/components/tools/file-dropzone";
import { FileList } from "@/components/tools/file-list";
import { useFileQueue } from "@/components/tools/file-queue";
import { JobError, JobProgress, OptionsPanel, ToolWidget } from "@/components/tools/job-ui";
import { Results } from "@/components/tools/results";
import { useJob } from "@/components/tools/use-job";
import { Button } from "@/components/ui/button";
import { Field, RangeInput, SegmentedControl, Select } from "@/components/ui/form";
import { baseName, type ResultFile } from "@/lib/utils";
import { canvasToBlob, checkCanvasSize, decodeToCanvas, imageResult } from "./image-core";
import {
  gridDimensions,
  scaleToFit,
  splitCells,
  stitchDimensions,
  type LayoutSize,
} from "./layout-core";

type Mode = "stitch" | "grid" | "split";
type Direction = "vertical" | "horizontal";

const MODES: Array<{ value: Mode; label: string }> = [
  { value: "stitch", label: "Stitch" },
  { value: "grid", label: "Grid" },
  { value: "split", label: "Split" },
];

const ACCEPT = ["jpg", "jpeg", "png", "webp"];
const MAX_FILES = 20;
const MAX_SIZE_MB = 30;
/** Preview canvases are downscaled: at most 640px wide, and never huge. */
const PREVIEW_MAX_WIDTH = 640;
const PREVIEW_MAX_HEIGHT = 4096;

interface GridMetrics {
  columns: number;
  columnWidths: number[];
  columnOffsets: number[];
  rowHeights: number[];
  rowOffsets: number[];
}

/** Mirrors gridDimensions but also exposes each row/column offset for drawing. */
function gridMetrics(sizes: LayoutSize[], requestedColumns: number, gap: number): GridMetrics {
  const columns = Math.max(
    1,
    Math.min(Math.floor(requestedColumns) || 1, Math.max(1, sizes.length)),
  );
  const columnWidths = new Array<number>(columns).fill(0);
  const rowHeights: number[] = [];
  sizes.forEach((size, index) => {
    const column = index % columns;
    const row = Math.floor(index / columns);
    columnWidths[column] = Math.max(columnWidths[column], size.width);
    rowHeights[row] = Math.max(rowHeights[row] ?? 0, size.height);
  });
  const columnOffsets: number[] = [];
  let x = 0;
  for (const width of columnWidths) {
    columnOffsets.push(x);
    x += width + gap;
  }
  const rowOffsets: number[] = [];
  let y = 0;
  for (const height of rowHeights) {
    rowOffsets.push(y);
    y += height + gap;
  }
  return { columns, columnWidths, columnOffsets, rowHeights, rowOffsets };
}

/** Measure images without keeping them in memory (the bitmap is closed at once). */
async function measureSizes(
  files: File[],
  report: (message: string, progress?: number) => void,
): Promise<LayoutSize[]> {
  const sizes: LayoutSize[] = [];
  for (const [index, file] of files.entries()) {
    report(`Measuring ${index + 1}/${files.length}…`, (index / files.length) * 0.25);
    let bitmap: ImageBitmap;
    try {
      bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch {
      throw new Error(`“${file.name}” couldn't be decoded as an image in this browser.`);
    }
    sizes.push({ width: bitmap.width, height: bitmap.height });
    bitmap.close();
  }
  return sizes;
}

function createOutputCanvas(width: number, height: number, background: string) {
  checkCanvasSize(width, height);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Your browser blocked canvas rendering — try another browser.");
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingQuality = "high";
  return { canvas, ctx };
}

export default function ImageLayoutTool() {
  const [mode, setMode] = useState<Mode>("stitch");
  const [direction, setDirection] = useState<Direction>("vertical");
  const [gap, setGap] = useState(8);
  const [background, setBackground] = useState("#ffffff");
  const [columns, setColumns] = useState(2);
  const [rows, setRows] = useState(2);
  const [splitColumns, setSplitColumns] = useState(2);

  const multiQueue = useFileQueue({
    accept: ACCEPT,
    multiple: true,
    maxFiles: MAX_FILES,
    maxSizeMb: MAX_SIZE_MB,
  });
  const splitQueue = useFileQueue({
    accept: ACCEPT,
    multiple: false,
    maxFiles: 1,
    maxSizeMb: MAX_SIZE_MB,
  });
  const activeQueue = mode === "split" ? splitQueue : multiQueue;

  const { state, start, reset, retry } = useJob();

  // Decoded preview bitmaps are tagged with the exact File[] they came from, so
  // a stale preview is never drawn against a newer queue.
  const [preview, setPreview] = useState<{ files: File[]; bitmaps: ImageBitmap[] } | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const previewRef = useRef<HTMLCanvasElement>(null);
  const previewStateRef = useRef<typeof preview>(null);

  useEffect(() => {
    const files = multiQueue.files;
    setPreviewError(null);
    if (files.length === 0) return;
    let cancelled = false;
    const decoded: ImageBitmap[] = [];
    void (async () => {
      try {
        for (const file of files) {
          const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
          if (cancelled) {
            bitmap.close();
            decoded.forEach((entry) => entry.close());
            return;
          }
          decoded.push(bitmap);
        }
        if (cancelled) {
          decoded.forEach((entry) => entry.close());
          return;
        }
        setPreview((previous) => {
          previous?.bitmaps.forEach((entry) => entry.close());
          return { files, bitmaps: decoded };
        });
      } catch {
        decoded.forEach((entry) => entry.close());
        if (!cancelled) {
          setPreviewError("One of the images couldn't be decoded in this browser.");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [multiQueue.files]);

  useEffect(() => {
    previewStateRef.current = preview;
  }, [preview]);

  useEffect(() => {
    return () => {
      previewStateRef.current?.bitmaps.forEach((entry) => entry.close());
    };
  }, []);

  const previewBitmaps =
    preview && preview.files === multiQueue.files ? preview.bitmaps : null;

  // Live preview for Stitch/Grid: the same placement math as the real run,
  // drawn from the decoded bitmaps at a downscaled size.
  useEffect(() => {
    const canvas = previewRef.current;
    if (!canvas || !previewBitmaps || previewBitmaps.length === 0) return;
    const sizes: LayoutSize[] = previewBitmaps.map((bitmap) => ({
      width: bitmap.width,
      height: bitmap.height,
    }));
    const dimensions =
      mode === "grid"
        ? gridDimensions(sizes, columns, gap)
        : stitchDimensions(sizes, direction, gap);
    if (dimensions.width <= 0 || dimensions.height <= 0) return;
    const fit = scaleToFit(dimensions.width, dimensions.height, PREVIEW_MAX_WIDTH, PREVIEW_MAX_HEIGHT);
    if (fit.width <= 0 || fit.height <= 0) return;
    canvas.width = fit.width;
    canvas.height = fit.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, fit.width, fit.height);

    const scale = fit.scale;
    const drawScaled = (bitmap: ImageBitmap, x: number, y: number) => {
      ctx.drawImage(
        bitmap,
        Math.round(x * scale),
        Math.round(y * scale),
        Math.max(1, Math.round(bitmap.width * scale)),
        Math.max(1, Math.round(bitmap.height * scale)),
      );
    };

    if (mode === "stitch") {
      let offset = 0;
      for (const bitmap of previewBitmaps) {
        if (direction === "vertical") {
          drawScaled(bitmap, (dimensions.width - bitmap.width) / 2, offset);
          offset += bitmap.height + gap;
        } else {
          drawScaled(bitmap, offset, (dimensions.height - bitmap.height) / 2);
          offset += bitmap.width + gap;
        }
      }
    } else {
      const metrics = gridMetrics(sizes, columns, gap);
      sizes.forEach((size, index) => {
        const column = index % metrics.columns;
        const row = Math.floor(index / metrics.columns);
        drawScaled(
          previewBitmaps[index],
          metrics.columnOffsets[column] + (metrics.columnWidths[column] - size.width) / 2,
          metrics.rowOffsets[row] + (metrics.rowHeights[row] - size.height) / 2,
        );
      });
    }
  }, [previewBitmaps, mode, direction, gap, background, columns]);

  function changeMode(next: Mode) {
    if (next === mode) return;
    setMode(next);
    reset();
  }

  async function stitchImages() {
    const files = [...multiQueue.files];
    if (files.length === 0) return;
    const activeDirection = direction;
    const activeGap = gap;
    const activeBackground = background;
    await start(async ({ report }) => {
      const sizes = await measureSizes(files, report);
      const dimensions = stitchDimensions(sizes, activeDirection, activeGap);
      report("Composing the layout…", 0.3);
      const { canvas, ctx } = createOutputCanvas(
        dimensions.width,
        dimensions.height,
        activeBackground,
      );
      let offset = 0;
      for (const [index, file] of files.entries()) {
        report(`Composing ${index + 1}/${files.length}…`, 0.3 + (index / files.length) * 0.6);
        const prepared = await decodeToCanvas(file);
        const size = sizes[index];
        if (activeDirection === "vertical") {
          ctx.drawImage(
            prepared.canvas,
            Math.round((dimensions.width - size.width) / 2),
            Math.round(offset),
          );
          offset += size.height + activeGap;
        } else {
          ctx.drawImage(
            prepared.canvas,
            Math.round(offset),
            Math.round((dimensions.height - size.height) / 2),
          );
          offset += size.width + activeGap;
        }
      }
      report("Encoding the PNG…", 0.95);
      const blob = await canvasToBlob(canvas, "png");
      const named = { ...files[0], name: `${baseName(files[0].name)}-stitched.png` };
      return [imageResult(named, blob, "png")];
    }, "Stitching the images…");
  }

  async function buildGrid() {
    const files = [...multiQueue.files];
    if (files.length === 0) return;
    const activeColumns = columns;
    const activeGap = gap;
    const activeBackground = background;
    await start(async ({ report }) => {
      const sizes = await measureSizes(files, report);
      const dimensions = gridDimensions(sizes, activeColumns, activeGap);
      const metrics = gridMetrics(sizes, activeColumns, activeGap);
      report("Composing the contact sheet…", 0.3);
      const { canvas, ctx } = createOutputCanvas(
        dimensions.width,
        dimensions.height,
        activeBackground,
      );
      for (const [index, file] of files.entries()) {
        report(`Placing ${index + 1}/${files.length}…`, 0.3 + (index / files.length) * 0.6);
        const prepared = await decodeToCanvas(file);
        const size = sizes[index];
        const column = index % metrics.columns;
        const row = Math.floor(index / metrics.columns);
        ctx.drawImage(
          prepared.canvas,
          Math.round(metrics.columnOffsets[column] + (metrics.columnWidths[column] - size.width) / 2),
          Math.round(metrics.rowOffsets[row] + (metrics.rowHeights[row] - size.height) / 2),
        );
      }
      report("Encoding the PNG…", 0.95);
      const blob = await canvasToBlob(canvas, "png");
      const named = { ...files[0], name: `${baseName(files[0].name)}-grid.png` };
      return [imageResult(named, blob, "png")];
    }, "Building the contact sheet…");
  }

  async function splitImage() {
    const file = splitQueue.files[0];
    if (!file) return;
    const activeRows = rows;
    const activeColumns = splitColumns;
    await start(async ({ report }) => {
      report("Decoding the image…", 0.1);
      const prepared = await decodeToCanvas(file);
      const cells = splitCells(prepared.width, prepared.height, activeRows, activeColumns);
      const base = baseName(file.name);
      const results: ResultFile[] = [];
      for (const [index, cell] of cells.entries()) {
        // A grid finer than the image leaves empty cells; nothing to encode there.
        if (cell.width === 0 || cell.height === 0) continue;
        const row = Math.floor(index / activeColumns) + 1;
        const column = (index % activeColumns) + 1;
        report(`Cutting row ${row}, column ${column}…`, 0.1 + ((index + 1) / cells.length) * 0.8);
        const canvas = document.createElement("canvas");
        canvas.width = cell.width;
        canvas.height = cell.height;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("Your browser blocked canvas rendering — try another browser.");
        ctx.drawImage(
          prepared.canvas,
          cell.x,
          cell.y,
          cell.width,
          cell.height,
          0,
          0,
          cell.width,
          cell.height,
        );
        const blob = await canvasToBlob(canvas, "png");
        results.push({ name: `${base}-r${row}-c${column}.png`, blob });
      }
      if (results.length === 0) {
        throw new Error("The grid was finer than the image, so there was nothing to split.");
      }
      return results;
    }, "Splitting the image…");
  }

  const ready = mode === "split" ? splitQueue.files.length > 0 : multiQueue.files.length > 0;

  const previewSizes: LayoutSize[] | null = previewBitmaps?.map((bitmap) => ({
    width: bitmap.width,
    height: bitmap.height,
  })) ?? null;
  const previewDimensions =
    previewSizes && mode !== "split"
      ? mode === "grid"
        ? gridDimensions(previewSizes, columns, gap)
        : stitchDimensions(previewSizes, direction, gap)
      : null;

  const summary = (() => {
    if (mode === "split") {
      const file = splitQueue.files[0];
      return file
        ? `${file.name} · ${rows} × ${splitColumns} grid`
        : "Add an image to split into cells";
    }
    const count = multiQueue.files.length;
    if (count === 0) {
      return mode === "stitch"
        ? "Add images to stitch together"
        : "Add images to build a contact sheet";
    }
    const output = previewDimensions
      ? ` · ${previewDimensions.width} × ${previewDimensions.height}px output`
      : "";
    if (mode === "stitch") {
      return `${count} image${count === 1 ? "" : "s"} · ${direction === "vertical" ? "stacked" : "side by side"}${output}`;
    }
    const effectiveColumns = Math.min(columns, count);
    return `${count} image${count === 1 ? "" : "s"} · ${effectiveColumns} column${effectiveColumns === 1 ? "" : "s"}${output}`;
  })();

  const zipBaseName =
    mode === "split"
      ? `${baseName(splitQueue.files[0]?.name ?? "image")}-cells`
      : `${baseName(multiQueue.files[0]?.name ?? "images")}-${mode === "grid" ? "grid" : "stitched"}`;

  return (
    <ToolWidget>
      {state.phase === "done" ? (
        <Results
          results={state.results}
          elapsedMs={state.elapsedMs}
          zipBaseName={zipBaseName}
          onReset={() => {
            activeQueue.clear();
            reset();
          }}
        />
      ) : state.phase === "running" ? (
        <JobProgress state={state} />
      ) : (
        <div className="space-y-4">
          <SegmentedControl<Mode>
            options={MODES}
            value={mode}
            onChange={changeMode}
            ariaLabel="Layout mode"
          />

          {mode === "split" ? (
            <FileDropZone
              accept={ACCEPT}
              multiple={false}
              maxFiles={1}
              maxSizeMb={MAX_SIZE_MB}
              onFiles={splitQueue.addFiles}
              existingCount={splitQueue.files.length}
            />
          ) : (
            <FileDropZone
              accept={ACCEPT}
              multiple
              maxFiles={MAX_FILES}
              maxSizeMb={MAX_SIZE_MB}
              onFiles={multiQueue.addFiles}
              existingCount={multiQueue.files.length}
            />
          )}

          {mode === "split" ? (
            <FileList
              files={splitQueue.files}
              onRemove={splitQueue.removeAt}
              onUndo={splitQueue.undoRemove}
              undoLabel={splitQueue.lastRemoved}
              thumbnails
            />
          ) : (
            <FileList
              files={multiQueue.files}
              onRemove={multiQueue.removeAt}
              onMove={multiQueue.move}
              onUndo={multiQueue.undoRemove}
              undoLabel={multiQueue.lastRemoved}
              thumbnails
            />
          )}

          {mode !== "split" && multiQueue.files.length > 0 && (
            previewBitmaps ? (
              <div className="overflow-hidden border-[3px] border-edge bg-canvas shadow-pixel">
                <canvas
                  ref={previewRef}
                  className="block w-full"
                  aria-label={`${mode === "stitch" ? "Stitch" : "Grid"} preview`}
                />
              </div>
            ) : (
              <p className="text-sm text-ink-soft">
                {previewError ?? "Decoding images for the preview…"}
              </p>
            )
          )}

          {ready && (
            <OptionsPanel
              title={mode === "stitch" ? "Stitch layout" : mode === "grid" ? "Contact sheet" : "Split cells"}
            >
              {mode === "stitch" && (
                <>
                  <Field label="Direction">
                    <Select
                      value={direction}
                      onChange={(event) => setDirection(event.target.value as Direction)}
                      aria-label="Stitch direction"
                    >
                      <option value="vertical">Vertical (stack)</option>
                      <option value="horizontal">Horizontal (row)</option>
                    </Select>
                  </Field>
                  <Field label={`Gap — ${gap}px`}>
                    <RangeInput value={gap} min={0} max={64} onChange={setGap} suffix="px" />
                  </Field>
                  <Field label="Background" hint="Fills the space around images" className="sm:col-span-2">
                    <input
                      type="color"
                      value={background}
                      onChange={(event) => setBackground(event.target.value)}
                      className="h-11 w-full cursor-pointer border-[3px] border-edge bg-card p-1 shadow-pixel-sm"
                      aria-label="Background color"
                    />
                  </Field>
                </>
              )}
              {mode === "grid" && (
                <>
                  <Field label={`Columns — ${columns}`}>
                    <RangeInput value={columns} min={1} max={8} onChange={setColumns} />
                  </Field>
                  <Field label={`Gap — ${gap}px`}>
                    <RangeInput value={gap} min={0} max={64} onChange={setGap} suffix="px" />
                  </Field>
                  <Field label="Background" hint="Fills the space around images" className="sm:col-span-2">
                    <input
                      type="color"
                      value={background}
                      onChange={(event) => setBackground(event.target.value)}
                      className="h-11 w-full cursor-pointer border-[3px] border-edge bg-card p-1 shadow-pixel-sm"
                      aria-label="Background color"
                    />
                  </Field>
                </>
              )}
              {mode === "split" && (
                <>
                  <Field label={`Rows — ${rows}`}>
                    <RangeInput value={rows} min={1} max={8} onChange={setRows} />
                  </Field>
                  <Field label={`Columns — ${splitColumns}`}>
                    <RangeInput
                      value={splitColumns}
                      min={1}
                      max={8}
                      onChange={setSplitColumns}
                    />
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

          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-ink-soft">{summary}</p>
            <Button
              size="lg"
              disabled={!ready}
              onClick={mode === "split" ? splitImage : mode === "grid" ? buildGrid : stitchImages}
            >
              {mode === "split" ? "Split & Download" : mode === "grid" ? "Build Grid & Download" : "Stitch & Download"}
            </Button>
          </div>
        </div>
      )}
    </ToolWidget>
  );
}
