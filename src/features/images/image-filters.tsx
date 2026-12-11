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
import { Field, RangeInput, Select } from "@/components/ui/form";
import { suffixedName } from "@/lib/utils";
import { canvasToBlob, decodeToCanvas, imageResult, sameFamilyFormat } from "./image-core";
import {
  applyFilter,
  DEFAULT_FILTER_SETTINGS,
  type FilterId,
  type FilterSettings,
} from "./filter-core";

const FILTERS: Array<{ id: FilterId; label: string; hint: string }> = [
  { id: "grayscale", label: "Grayscale", hint: "Black and white by perceived brightness." },
  { id: "sepia", label: "Sepia", hint: "Warm, antique tone." },
  { id: "invert", label: "Invert", hint: "Photographic negative." },
  { id: "blur", label: "Blur", hint: "Soft box blur with a radius you control." },
  { id: "sharpen", label: "Sharpen", hint: "Crisper local contrast without shifting colors." },
  { id: "emboss", label: "Emboss", hint: "Raised, stamped relief." },
  { id: "edge", label: "Edge detection", hint: "Sobel outlines drawn in white on black." },
  { id: "threshold", label: "Threshold", hint: "Pure black and white at a cutoff." },
  { id: "posterize", label: "Posterize", hint: "Reduce the image to a handful of tones." },
  { id: "duotone", label: "Duotone", hint: "Map shadows and highlights to two colors." },
  { id: "halftone", label: "Halftone", hint: "Print-style dot screen." },
  { id: "vignette", label: "Vignette", hint: "Darken the corners." },
  { id: "grain", label: "Film grain", hint: "Deterministic noise, no upload needed." },
  { id: "hue", label: "Hue shift", hint: "Rotate every hue by degrees." },
  { id: "pixelate", label: "Pixelate", hint: "Chunky low-resolution blocks." },
];

export default function ImageFiltersTool() {
  const queue = useFileQueue({
    accept: ["jpg", "jpeg", "png", "webp", "bmp"],
    multiple: false,
    maxFiles: 1,
    maxSizeMb: 30,
  });
  useHandoffFile(queue, queue.files.length > 0);
  const { state, start, reset, retry } = useJob();
  const [settings, setSettings] = useState<FilterSettings>(DEFAULT_FILTER_SETTINGS);
  const [bitmap, setBitmap] = useState<ImageBitmap | null>(null);
  const [decodeError, setDecodeError] = useState<string | null>(null);
  const previewRef = useRef<HTMLCanvasElement>(null);
  const bitmapRef = useRef<ImageBitmap | null>(null);

  const file = queue.files[0];
  const filterInfo = FILTERS.find((entry) => entry.id === settings.id) ?? FILTERS[0];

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

  // Downscaled live preview: the filter runs on the preview pixels only, so
  // dragging a slider stays fast even for a 30 MP photo.
  useEffect(() => {
    const canvas = previewRef.current;
    if (!bitmap || !canvas) return;
    const scale = Math.min(640 / Math.max(bitmap.width, bitmap.height), 1);
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.clearRect(0, 0, width, height);
    context.drawImage(bitmap, 0, 0, width, height);
    const image = context.getImageData(0, 0, width, height);
    applyFilter(image, settings);
    context.putImageData(image, 0, 0);
  }, [bitmap, settings]);

  async function applyAndDownload() {
    const source = file!;
    const active = settings;
    await start(async ({ report }) => {
      report("Decoding the image…", 0.2);
      const format = sameFamilyFormat(source.name);
      const prepared = await decodeToCanvas(source, {
        background: format === "jpg" ? "#ffffff" : undefined,
      });
      report("Applying the filter…", 0.6);
      const image = prepared.ctx.getImageData(0, 0, prepared.width, prepared.height);
      applyFilter(image, active);
      prepared.ctx.putImageData(image, 0, 0);
      const blob = await canvasToBlob(prepared.canvas, format, 0.92);
      const named = { ...source, name: suffixedName(source.name, `-${active.id}`) };
      return [imageResult(named, blob, format)];
    }, "Applying the filter…");
  }

  const parameterHint = (() => {
    switch (settings.id) {
      case "blur":
        return `Blur radius ${settings.radius}px`;
      case "halftone":
        return `Dot size ${settings.radius}px`;
      case "pixelate":
        return `Block size ${settings.radius}px`;
      case "sharpen":
        return `Amount ${Math.round(settings.strength * 100)}%`;
      case "threshold":
        return `Cutoff ${settings.level}`;
      case "posterize":
        return `${settings.levels} levels`;
      case "vignette":
        return `Strength ${Math.round(settings.strength * 100)}%`;
      case "grain":
        return `Amount ${Math.round(settings.strength * 100)}%`;
      case "hue":
        return `Rotate ${settings.hue}°`;
      case "duotone":
        return `${settings.dark} → ${settings.light}`;
      default:
        return "No options";
    }
  })();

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
              <div className="overflow-hidden border-[3px] border-edge bg-canvas shadow-pixel">
                <canvas ref={previewRef} className="block w-full" aria-label="Filter preview" />
              </div>

              <OptionsPanel title="Filter">
                <Field label="Effect">
                  <Select
                    value={settings.id}
                    onChange={(event) =>
                      setSettings((current) => ({ ...current, id: event.target.value as FilterId }))
                    }
                    aria-label="Filter effect"
                  >
                    {FILTERS.map((entry) => (
                      <option key={entry.id} value={entry.id}>
                        {entry.label}
                      </option>
                    ))}
                  </Select>
                </Field>
                <div className="flex items-end pb-1">
                  <p className="font-body text-lg leading-snug text-ink-soft">{filterInfo.hint}</p>
                </div>

                {(settings.id === "blur" || settings.id === "halftone" || settings.id === "pixelate") && (
                  <Field label={`${settings.id === "blur" ? "Radius" : settings.id === "halftone" ? "Dot size" : "Block size"} — ${settings.radius}px`}>
                    <RangeInput
                      value={settings.radius}
                      min={2}
                      max={settings.id === "blur" ? 12 : 20}
                      onChange={(radius) => setSettings((current) => ({ ...current, radius }))}
                      suffix="px"
                    />
                  </Field>
                )}
                {settings.id === "sharpen" && (
                  <Field label={`Amount — ${Math.round(settings.strength * 100)}%`}>
                    <RangeInput
                      value={Math.round(settings.strength * 100)}
                      min={0}
                      max={100}
                      onChange={(value) => setSettings((current) => ({ ...current, strength: value / 100 }))}
                      suffix="%"
                    />
                  </Field>
                )}
                {settings.id === "threshold" && (
                  <Field label={`Cutoff — ${settings.level}`}>
                    <RangeInput
                      value={settings.level}
                      min={0}
                      max={255}
                      onChange={(level) => setSettings((current) => ({ ...current, level }))}
                    />
                  </Field>
                )}
                {settings.id === "posterize" && (
                  <Field label={`Levels — ${settings.levels}`}>
                    <RangeInput
                      value={settings.levels}
                      min={2}
                      max={16}
                      onChange={(levels) => setSettings((current) => ({ ...current, levels }))}
                    />
                  </Field>
                )}
                {(settings.id === "vignette" || settings.id === "grain") && (
                  <Field label={`Strength — ${Math.round(settings.strength * 100)}%`}>
                    <RangeInput
                      value={Math.round(settings.strength * 100)}
                      min={0}
                      max={100}
                      onChange={(value) => setSettings((current) => ({ ...current, strength: value / 100 }))}
                      suffix="%"
                    />
                  </Field>
                )}
                {settings.id === "hue" && (
                  <Field label={`Rotation — ${settings.hue}°`}>
                    <RangeInput
                      value={settings.hue}
                      min={0}
                      max={360}
                      onChange={(hue) => setSettings((current) => ({ ...current, hue }))}
                      suffix="°"
                    />
                  </Field>
                )}
                {settings.id === "duotone" && (
                  <>
                    <Field label={`Shadows — ${settings.dark}`}>
                      <input
                        type="color"
                        value={settings.dark}
                        onChange={(event) => setSettings((current) => ({ ...current, dark: event.target.value }))}
                        aria-label="Shadow color"
                        className="h-11 w-full cursor-pointer border-[3px] border-edge bg-card p-1"
                      />
                    </Field>
                    <Field label={`Highlights — ${settings.light}`}>
                      <input
                        type="color"
                        value={settings.light}
                        onChange={(event) => setSettings((current) => ({ ...current, light: event.target.value }))}
                        aria-label="Highlight color"
                        className="h-11 w-full cursor-pointer border-[3px] border-edge bg-card p-1"
                      />
                    </Field>
                  </>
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
                  ? `${filterInfo.label} · ${parameterHint} · ${bitmap.width} × ${bitmap.height}px`
                  : (decodeError ?? "Decoding the image…")
                : "Add an image to filter"}
            </p>
            <Button size="lg" disabled={!file || !bitmap} onClick={applyAndDownload}>
              Apply filter & Download
            </Button>
          </div>
        </div>
      )}
    </ToolWidget>
  );
}
