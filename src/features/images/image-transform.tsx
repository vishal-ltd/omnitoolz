"use client";

import { useEffect, useRef, useState } from "react";
import { FileDropZone } from "@/components/tools/file-dropzone";
import { FileList } from "@/components/tools/file-list";
import { useFileQueue } from "@/components/tools/file-queue";
import { useHandoffFile } from "@/components/tools/use-handoff";
import { JobError, JobProgress, OptionsPanel, ToolWidget } from "@/components/tools/job-ui";
import { Results } from "@/components/tools/results";
import { useJob } from "@/components/tools/use-job";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, RangeInput, Select } from "@/components/ui/form";
import { suffixedName } from "@/lib/utils";
import { canvasToBlob, decodeToCanvas, imageResult } from "./image-core";
import { rotatedSize, type Rotation } from "./transform-core";

type Shape = "none" | "rounded" | "circle";

interface TransformOptions {
  rotation: Rotation;
  flipH: boolean;
  flipV: boolean;
  shape: Shape;
  radius: number;
  borderWidth: number;
  borderColor: string;
}

const DEFAULTS: TransformOptions = {
  rotation: 0,
  flipH: false,
  flipV: false,
  shape: "none",
  radius: 24,
  borderWidth: 0,
  borderColor: "#23242f",
};

function roundedRectPath(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.max(0, Math.min(radius, Math.min(width, height) / 2));
  context.moveTo(x + r, y);
  context.lineTo(x + width - r, y);
  context.arcTo(x + width, y, x + width, y + r, r);
  context.lineTo(x + width, y + height - r);
  context.arcTo(x + width, y + height, x + width - r, y + height, r);
  context.lineTo(x + r, y + height);
  context.arcTo(x, y + height, x, y + height - r, r);
  context.lineTo(x, y + r);
  context.arcTo(x, y, x + r, y, r);
  context.closePath();
}

function shapePath(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  options: TransformOptions,
): void {
  context.beginPath();
  if (options.shape === "circle") {
    context.ellipse(width / 2, height / 2, width / 2, height / 2, 0, 0, Math.PI * 2);
  } else if (options.shape === "rounded") {
    roundedRectPath(context, 0, 0, width, height, options.radius);
  } else {
    context.rect(0, 0, width, height);
  }
}

/** Draws `source` rotated/flipped/clipped into a `width × height` context. */
function drawTransformed(
  context: CanvasRenderingContext2D,
  source: CanvasImageSource,
  sourceWidth: number,
  sourceHeight: number,
  width: number,
  height: number,
  options: TransformOptions,
): void {
  context.save();
  shapePath(context, width, height, options);
  context.clip();
  context.translate(width / 2, height / 2);
  context.rotate((options.rotation * Math.PI) / 180);
  context.scale(options.flipH ? -1 : 1, options.flipV ? -1 : 1);
  context.imageSmoothingQuality = "high";
  context.drawImage(source, -sourceWidth / 2, -sourceHeight / 2, sourceWidth, sourceHeight);
  context.restore();

  if (options.borderWidth > 0) {
    context.save();
    shapePath(context, width, height, options);
    context.lineWidth = options.borderWidth;
    context.strokeStyle = options.borderColor;
    context.stroke();
    context.restore();
  }
}

export default function ImageTransformTool() {
  const queue = useFileQueue({
    accept: ["jpg", "jpeg", "png", "webp", "bmp"],
    multiple: false,
    maxFiles: 1,
    maxSizeMb: 30,
  });
  useHandoffFile(queue, queue.files.length > 0);
  const { state, start, reset, retry } = useJob();
  const [options, setOptions] = useState<TransformOptions>(DEFAULTS);
  const [bitmap, setBitmap] = useState<ImageBitmap | null>(null);
  const [decodeError, setDecodeError] = useState<string | null>(null);
  const previewRef = useRef<HTMLCanvasElement>(null);
  const bitmapRef = useRef<ImageBitmap | null>(null);

  const file = queue.files[0];
  const outputSize = bitmap ? rotatedSize(bitmap.width, bitmap.height, options.rotation) : null;

  function patch(next: Partial<TransformOptions>) {
    setOptions((current) => ({ ...current, ...next }));
  }

  useEffect(() => {
    if (!file) {
      setDecodeError(null);
      setBitmap((previous) => {
        previous?.close();
        return null;
      });
      return;
    }
    let cancelled = false;
    setDecodeError(null);
    createImageBitmap(file, { imageOrientation: "from-image" })
      .then((decoded) => {
        if (cancelled) {
          decoded.close();
          return;
        }
        setBitmap((previous) => {
          previous?.close();
          return decoded;
        });
      })
      .catch(() => {
        if (cancelled) return;
        setBitmap((previous) => {
          previous?.close();
          return null;
        });
        setDecodeError(`“${file.name}” couldn't be decoded as an image in this browser.`);
      });
    return () => {
      cancelled = true;
    };
  }, [file]);

  useEffect(() => {
    bitmapRef.current = bitmap;
  }, [bitmap]);

  useEffect(() => {
    return () => bitmapRef.current?.close();
  }, []);

  useEffect(() => {
    const canvas = previewRef.current;
    if (!bitmap || !canvas || !outputSize) return;
    const scale = Math.min(640 / outputSize.width, 420 / outputSize.height, 1);
    const width = Math.max(1, Math.round(outputSize.width * scale));
    const height = Math.max(1, Math.round(outputSize.height * scale));
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.clearRect(0, 0, width, height);
    drawTransformed(
      context,
      bitmap,
      bitmap.width * scale,
      bitmap.height * scale,
      width,
      height,
      {
        ...options,
        radius: options.radius * scale,
        borderWidth: options.borderWidth * scale,
      },
    );
  }, [bitmap, options, outputSize]);

  async function transformAndDownload() {
    const source = file!;
    const active = options;
    await start(async ({ report }) => {
      report("Decoding the image…", 0.2);
      const prepared = await decodeToCanvas(source);
      const size = rotatedSize(prepared.width, prepared.height, active.rotation);
      const canvas = document.createElement("canvas");
      canvas.width = size.width;
      canvas.height = size.height;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Your browser blocked canvas rendering — try another browser.");
      report("Transforming…", 0.6);
      drawTransformed(context, prepared.canvas, prepared.width, prepared.height, size.width, size.height, active);
      const blob = await canvasToBlob(canvas, "png");
      const named = { ...source, name: suffixedName(source.name, "-transformed") };
      return [imageResult(named, blob, "png")];
    }, "Transforming the image…");
  }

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
            accept={["jpg", "jpeg", "png", "webp", "bmp"]}
            multiple={false}
            maxFiles={1}
            maxSizeMb={30}
            onFiles={queue.addFiles}
            existingCount={queue.files.length}
          />
          <FileList files={queue.files} onRemove={queue.removeAt} onUndo={queue.undoRemove} undoLabel={queue.lastRemoved} />

          {file && bitmap && (
            <>
              <div className="overflow-hidden border-[3px] border-edge bg-[repeating-conic-gradient(var(--color-line)_0%_25%,var(--color-card)_0%_50%)] bg-[length:16px_16px] shadow-pixel">
                <canvas ref={previewRef} className="mx-auto block" aria-label="Transform preview" />
              </div>

              <OptionsPanel title="Transform">
                <Field label="Rotation">
                  <Select
                    value={options.rotation}
                    onChange={(event) => patch({ rotation: Number(event.target.value) as Rotation })}
                    aria-label="Rotation"
                  >
                    <option value={0}>None</option>
                    <option value={90}>90° clockwise</option>
                    <option value={180}>180°</option>
                    <option value={270}>270° clockwise</option>
                  </Select>
                </Field>
                <Field label="Shape">
                  <Select
                    value={options.shape}
                    onChange={(event) => patch({ shape: event.target.value as Shape })}
                    aria-label="Shape"
                  >
                    <option value="none">Rectangle</option>
                    <option value="rounded">Rounded corners</option>
                    <option value="circle">Circle / ellipse</option>
                  </Select>
                </Field>
                <div className="flex flex-col gap-2 sm:col-span-2 sm:flex-row sm:gap-6">
                  <Checkbox checked={options.flipH} onChange={(flipH) => patch({ flipH })} label="Flip horizontal" />
                  <Checkbox checked={options.flipV} onChange={(flipV) => patch({ flipV })} label="Flip vertical" />
                </div>
                {options.shape === "rounded" && (
                  <Field label={`Corner radius — ${options.radius}px`}>
                    <RangeInput
                      value={options.radius}
                      min={0}
                      max={200}
                      onChange={(radius) => patch({ radius })}
                      suffix="px"
                    />
                  </Field>
                )}
                <Field label={`Border width — ${options.borderWidth}px`}>
                  <RangeInput
                    value={options.borderWidth}
                    min={0}
                    max={40}
                    onChange={(borderWidth) => patch({ borderWidth })}
                    suffix="px"
                  />
                </Field>
                {options.borderWidth > 0 && (
                  <Field label={`Border color — ${options.borderColor}`}>
                    <input
                      type="color"
                      value={options.borderColor}
                      onChange={(event) => patch({ borderColor: event.target.value })}
                      aria-label="Border color"
                      className="h-11 w-full cursor-pointer border-[3px] border-edge bg-card p-1"
                    />
                  </Field>
                )}
              </OptionsPanel>
            </>
          )}

          {state.phase === "error" && (
            <JobError error={state.error} detail={state.errorDetail} kind={state.errorKind} onRetry={retry} onDismiss={reset} />
          )}

          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-ink-soft">
              {file
                ? bitmap
                  ? `Output ${outputSize?.width} × ${outputSize?.height}px PNG`
                  : (decodeError ?? "Decoding the image…")
                : "Add an image to transform"}
            </p>
            <Button size="lg" disabled={!file || !bitmap} onClick={transformAndDownload}>
              Transform & Download
            </Button>
          </div>
        </div>
      )}
    </ToolWidget>
  );
}
