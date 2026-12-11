"use client";

import { useEffect, useRef, useState } from "react";
import { FileDropZone } from "@/components/tools/file-dropzone";
import { FileList } from "@/components/tools/file-list";
import { useFileQueue } from "@/components/tools/file-queue";
import { OptionsPanel, ToolWidget } from "@/components/tools/job-ui";
import { Button } from "@/components/ui/button";
import { Field, RangeInput, SegmentedControl } from "@/components/ui/form";
import { baseName, downloadBlob } from "@/lib/utils";
import { comparePixels, differenceImage, type DiffStats } from "./compare-core";
import { canvasToBlob, decodeToCanvas } from "./image-core";

type Mode = "side" | "overlay" | "difference";

const MODES: Array<{ value: Mode; label: string }> = [
  { value: "side", label: "Side by side" },
  { value: "overlay", label: "Overlay slider" },
  { value: "difference", label: "Difference" },
];

const ACCEPT = ["jpg", "jpeg", "png", "webp", "bmp", "gif"];
const MAX_SIZE_MB = 30;
/** Difference pixels are amplified so small deltas stay visible. */
const DIFF_AMPLIFY = 2;

interface Pair {
  name: string;
  width: number;
  height: number;
  first: HTMLCanvasElement;
  /** The second image redrawn at the first image's size, so grids line up. */
  second: HTMLCanvasElement;
  difference: Uint8ClampedArray;
  stats: DiffStats;
}

export default function ImageCompareTool() {
  const queue = useFileQueue({
    accept: ACCEPT,
    multiple: true,
    maxFiles: 2,
    maxSizeMb: MAX_SIZE_MB,
  });
  const [mode, setMode] = useState<Mode>("overlay");
  const [reveal, setReveal] = useState(50);
  const [pair, setPair] = useState<Pair | null>(null);
  const [decoding, setDecoding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const sideFirstRef = useRef<HTMLCanvasElement>(null);
  const sideSecondRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const differenceRef = useRef<HTMLCanvasElement>(null);

  const files = queue.files;

  useEffect(() => {
    setPair(null);
    setError(null);
    if (files.length < 2) {
      setDecoding(false);
      return;
    }
    let cancelled = false;
    setDecoding(true);
    void (async () => {
      try {
        const [first, second] = await Promise.all([
          decodeToCanvas(files[0]),
          decodeToCanvas(files[1]),
        ]);
        if (cancelled) return;

        // Normalize the second image onto the first image's pixel grid.
        const aligned = document.createElement("canvas");
        aligned.width = first.width;
        aligned.height = first.height;
        const context = aligned.getContext("2d");
        if (!context) throw new Error("Your browser blocked canvas rendering — try another browser.");
        context.imageSmoothingQuality = "high";
        context.drawImage(second.canvas, 0, 0, first.width, first.height);

        const firstData = first.ctx.getImageData(0, 0, first.width, first.height).data;
        const secondData = context.getImageData(0, 0, first.width, first.height).data;
        setPair({
          name: baseName(files[0].name),
          width: first.width,
          height: first.height,
          first: first.canvas,
          second: aligned,
          difference: differenceImage(firstData, secondData, DIFF_AMPLIFY),
          stats: comparePixels(firstData, secondData),
        });
      } catch (cause) {
        if (!cancelled) {
          setError(cause instanceof Error ? cause.message : "These images couldn't be compared.");
        }
      } finally {
        if (!cancelled) setDecoding(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [files]);

  useEffect(() => {
    if (!pair || mode !== "side") return;
    for (const [ref, source] of [
      [sideFirstRef, pair.first],
      [sideSecondRef, pair.second],
    ] as const) {
      const canvas = ref.current;
      if (!canvas) continue;
      canvas.width = pair.width;
      canvas.height = pair.height;
      canvas.getContext("2d")?.drawImage(source, 0, 0);
    }
  }, [pair, mode]);

  useEffect(() => {
    const canvas = overlayRef.current;
    if (!pair || mode !== "overlay" || !canvas) return;
    canvas.width = pair.width;
    canvas.height = pair.height;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.drawImage(pair.second, 0, 0);
    const cut = Math.round((reveal / 100) * pair.width);
    context.save();
    context.beginPath();
    context.rect(0, 0, cut, pair.height);
    context.clip();
    context.drawImage(pair.first, 0, 0);
    context.restore();
    context.fillStyle = "rgba(255, 255, 255, 0.85)";
    context.fillRect(Math.max(0, cut - 1), 0, 2, pair.height);
  }, [pair, mode, reveal]);

  useEffect(() => {
    const canvas = differenceRef.current;
    if (!pair || mode !== "difference" || !canvas) return;
    canvas.width = pair.width;
    canvas.height = pair.height;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.putImageData(
      new ImageData(new Uint8ClampedArray(pair.difference), pair.width, pair.height),
      0,
      0,
    );
  }, [pair, mode]);

  async function downloadDifference() {
    if (!pair || downloading) return;
    setDownloading(true);
    setError(null);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = pair.width;
      canvas.height = pair.height;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Your browser blocked canvas rendering — try another browser.");
      context.putImageData(
        new ImageData(new Uint8ClampedArray(pair.difference), pair.width, pair.height),
        0,
        0,
      );
      const blob = await canvasToBlob(canvas, "png");
      downloadBlob(blob, `${pair.name}-difference.png`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The difference image couldn't be exported.");
    } finally {
      setDownloading(false);
    }
  }

  const stats: Array<[string, string]> = pair
    ? [
        ["Dimensions", `${pair.width} × ${pair.height} px`],
        [
          "Changed pixels",
          `${(pair.stats.changedShare * 100).toFixed(2)}% (${pair.stats.changedPixels.toLocaleString()} of ${pair.stats.pixels.toLocaleString()})`,
        ],
        ["Mean channel delta", pair.stats.meanDelta.toFixed(2)],
        ["Max channel delta", String(pair.stats.maxDelta)],
        ["Identical", pair.stats.changedPixels === 0 ? "Yes" : "No"],
      ]
    : [];

  return (
    <ToolWidget>
      <div className="space-y-4">
        <FileDropZone
          accept={ACCEPT}
          multiple
          maxFiles={2}
          maxSizeMb={MAX_SIZE_MB}
          onFiles={queue.addFiles}
          existingCount={files.length}
          hint="the first image is the reference"
        />
        <FileList
          files={files}
          onRemove={queue.removeAt}
          onMove={queue.move}
          onUndo={queue.undoRemove}
          undoLabel={queue.lastRemoved}
          thumbnails
        />

        {files.length === 1 && (
          <p className="text-sm text-ink-soft">Add a second image to compare.</p>
        )}

        {decoding && (
          <p role="status" className="border-[3px] border-edge bg-brand-soft px-4 py-2.5 font-body text-lg text-ink shadow-pixel-sm">
            Decoding both images…
          </p>
        )}

        {error && (
          <p role="alert" className="border-[3px] border-err bg-err-soft px-4 py-2.5 font-body text-lg text-ink shadow-pixel-sm">
            {error}
          </p>
        )}

        {pair && (
          <>
            <SegmentedControl<Mode>
              options={MODES}
              value={mode}
              onChange={setMode}
              ariaLabel="Comparison mode"
            />

            {mode === "side" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <figure className="overflow-hidden border-[3px] border-edge bg-[repeating-conic-gradient(var(--color-line)_0%_25%,var(--color-card)_0%_50%)] bg-[length:16px_16px] shadow-pixel-sm">
                  <canvas ref={sideFirstRef} className="block w-full" aria-label="First image" />
                  <figcaption className="border-t-[3px] border-edge bg-card px-3 py-1.5 font-display text-display-xs uppercase text-ink-soft">
                    First image
                  </figcaption>
                </figure>
                <figure className="overflow-hidden border-[3px] border-edge bg-[repeating-conic-gradient(var(--color-line)_0%_25%,var(--color-card)_0%_50%)] bg-[length:16px_16px] shadow-pixel-sm">
                  <canvas ref={sideSecondRef} className="block w-full" aria-label="Second image" />
                  <figcaption className="border-t-[3px] border-edge bg-card px-3 py-1.5 font-display text-display-xs uppercase text-ink-soft">
                    Second image
                  </figcaption>
                </figure>
              </div>
            )}

            {mode === "overlay" && (
              <div className="space-y-3">
                <div className="overflow-hidden border-[3px] border-edge bg-canvas shadow-pixel">
                  <canvas ref={overlayRef} className="block w-full" aria-label="Overlay comparison" />
                </div>
                <Field label={`Reveal first image — ${reveal}%`}>
                  <RangeInput value={reveal} min={0} max={100} onChange={setReveal} suffix="%" />
                </Field>
              </div>
            )}

            {mode === "difference" && (
              <div className="overflow-hidden border-[3px] border-edge bg-black shadow-pixel">
                <canvas ref={differenceRef} className="block w-full" aria-label="Difference image" />
              </div>
            )}

            <OptionsPanel title="Difference stats">
              <dl className="divide-y-[3px] divide-line overflow-hidden border-[3px] border-edge bg-card sm:col-span-2">
                {stats.map(([label, value]) => (
                  <div key={label} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
                    <dt className="font-display text-display-xs tracking-wide text-ink-soft uppercase">
                      {label}
                    </dt>
                    <dd className="font-body text-lg text-ink tabular-nums">{value}</dd>
                  </div>
                ))}
              </dl>
              <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
                <Button variant="secondary" size="sm" onClick={downloadDifference} loading={downloading}>
                  Download difference PNG
                </Button>
                <p className="text-sm text-ink-soft">
                  The second image is scaled to the first image&apos;s size for a pixel-for-pixel
                  comparison. Difference pixels are amplified {DIFF_AMPLIFY}× for visibility.
                </p>
              </div>
            </OptionsPanel>
          </>
        )}
      </div>
    </ToolWidget>
  );
}
