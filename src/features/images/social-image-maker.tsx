"use client";

import { useEffect, useRef, useState } from "react";
import { FileDropZone } from "@/components/tools/file-dropzone";
import { FileList } from "@/components/tools/file-list";
import { useFileQueue } from "@/components/tools/file-queue";
import { OptionsPanel, ToolWidget } from "@/components/tools/job-ui";
import { Button } from "@/components/ui/button";
import {
  Checkbox,
  Field,
  FieldGroup,
  RangeInput,
  SegmentedControl,
  Select,
  TextInput,
} from "@/components/ui/form";
import { downloadBlob } from "@/lib/utils";
import { canvasToBlob } from "./image-core";
import { fitFontSize, SOCIAL_PRESETS, wrapText } from "./social-image-core";

type BackgroundMode = "solid" | "gradient";
type TextAlignment = "left" | "center" | "right";

interface SocialImageSettings {
  presetId: string;
  /** Canvas size in CSS pixels; a preset fills these in. */
  width: number;
  height: number;
  title: string;
  subtitle: string;
  textColor: string;
  backgroundMode: BackgroundMode;
  backgroundColor: string;
  gradientFrom: string;
  gradientTo: string;
  overlay: number;
  fontSize: number;
  autoFit: boolean;
  align: TextAlignment;
}

const DEFAULTS: SocialImageSettings = {
  presetId: SOCIAL_PRESETS[0].id,
  width: SOCIAL_PRESETS[0].width,
  height: SOCIAL_PRESETS[0].height,
  title: "Your big idea",
  subtitle: "A short caption that reads well in every feed",
  textColor: "#ffffff",
  backgroundMode: "gradient",
  backgroundColor: "#23242f",
  gradientFrom: "#6d5ef0",
  gradientTo: "#23242f",
  overlay: 30,
  fontSize: 96,
  autoFit: true,
  align: "left",
};

const FONT_STACK =
  'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
const FONT_MIN = 14;
const FONT_MAX = 160;
const SUBTITLE_SCALE = 0.55;
const TITLE_LINE_HEIGHT = 1.16;
const SUBTITLE_LINE_HEIGHT = 1.3;

interface DrawOptions {
  width: number;
  height: number;
  backgroundMode: BackgroundMode;
  backgroundColor: string;
  gradientFrom: string;
  gradientTo: string;
  backgroundImage: ImageBitmap | null;
  overlay: number;
  title: string;
  subtitle: string;
  textColor: string;
  fontSize: number;
  autoFit: boolean;
  align: TextAlignment;
}

interface TextLayout {
  titleLines: string[];
  subtitleLines: string[];
  titleSize: number;
  subtitleSize: number;
  titleLineHeight: number;
  subtitleLineHeight: number;
  gap: number;
  blockHeight: number;
  blockWidth: number;
}

function titleFont(size: number): string {
  return `700 ${size}px ${FONT_STACK}`;
}

function subtitleFont(size: number): string {
  return `400 ${size}px ${FONT_STACK}`;
}

/** Shared breathing room on every edge, proportional to the short side. */
function marginFor(options: { width: number; height: number }): number {
  return Math.round(Math.min(options.width, options.height) * 0.07);
}

function buildDrawOptions(
  settings: SocialImageSettings,
  backgroundImage: ImageBitmap | null,
): DrawOptions {
  return {
    width: settings.width,
    height: settings.height,
    backgroundMode: settings.backgroundMode,
    backgroundColor: settings.backgroundColor,
    gradientFrom: settings.gradientFrom,
    gradientTo: settings.gradientTo,
    backgroundImage,
    overlay: settings.overlay,
    title: settings.title,
    subtitle: settings.subtitle,
    textColor: settings.textColor,
    fontSize: settings.fontSize,
    autoFit: settings.autoFit,
    align: settings.align,
  };
}

/**
 * Wrap and measure the title/subtitle at a given title size. Both the live
 * preview and the auto-fit search use this, so what fits is what gets drawn.
 */
function layoutText(
  context: CanvasRenderingContext2D,
  options: DrawOptions,
  titleSize: number,
): TextLayout {
  const margin = marginFor(options);
  const maxWidth = Math.max(1, options.width - margin * 2);
  const subtitleSize = Math.max(10, Math.round(titleSize * SUBTITLE_SCALE));
  const titleLineHeight = titleSize * TITLE_LINE_HEIGHT;
  const subtitleLineHeight = subtitleSize * SUBTITLE_LINE_HEIGHT;
  const gap = Math.round(titleSize * 0.3);

  context.font = titleFont(titleSize);
  const titleLines = wrapText(options.title, maxWidth, (candidate) =>
    context.measureText(candidate).width,
  );
  context.font = subtitleFont(subtitleSize);
  const subtitleLines = wrapText(options.subtitle, maxWidth, (candidate) =>
    context.measureText(candidate).width,
  );

  const blockHeight =
    titleLines.length * titleLineHeight +
    (titleLines.length > 0 && subtitleLines.length > 0 ? gap : 0) +
    subtitleLines.length * subtitleLineHeight;

  let blockWidth = 0;
  context.font = titleFont(titleSize);
  for (const line of titleLines) {
    blockWidth = Math.max(blockWidth, context.measureText(line).width);
  }
  context.font = subtitleFont(subtitleSize);
  for (const line of subtitleLines) {
    blockWidth = Math.max(blockWidth, context.measureText(line).width);
  }

  return {
    titleLines,
    subtitleLines,
    titleSize,
    subtitleSize,
    titleLineHeight,
    subtitleLineHeight,
    gap,
    blockHeight,
    blockWidth,
  };
}

/** The title size actually used: the slider value, or the best fit when auto. */
function effectiveFontSize(
  context: CanvasRenderingContext2D,
  options: DrawOptions,
): number {
  if (!options.autoFit) {
    return Math.min(FONT_MAX, Math.max(FONT_MIN, Math.round(options.fontSize)));
  }
  const margin = marginFor(options);
  const maxWidth = Math.max(1, options.width - margin * 2);
  // The caption lives in the lower third; auto-fit keeps it inside that band.
  const maxHeight = Math.max(1, options.height / 3 - margin);
  const text = [options.title, options.subtitle]
    .filter((part) => part.trim().length > 0)
    .join("\n");
  return fitFontSize(
    text,
    maxWidth,
    maxHeight,
    (size) => {
      const layout = layoutText(context, options, size);
      return { width: layout.blockWidth, height: layout.blockHeight };
    },
    FONT_MAX,
    FONT_MIN,
  );
}

/**
 * The one drawing routine: background (solid/gradient/image cover), optional
 * dark overlay, then the wrapped title and subtitle anchored in the lower
 * third. Preview draws it through a scale transform; export draws it 1:1.
 */
function drawSocialImage(context: CanvasRenderingContext2D, options: DrawOptions): void {
  const { width, height } = options;

  if (options.backgroundMode === "gradient") {
    const gradient = context.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, options.gradientFrom);
    gradient.addColorStop(1, options.gradientTo);
    context.fillStyle = gradient;
  } else {
    context.fillStyle = options.backgroundColor;
  }
  context.fillRect(0, 0, width, height);

  const image = options.backgroundImage;
  if (image && image.width > 0 && image.height > 0) {
    // "Cover": fill the canvas, keep the aspect ratio, center-crop the excess.
    const coverScale = Math.max(width / image.width, height / image.height);
    const drawWidth = image.width * coverScale;
    const drawHeight = image.height * coverScale;
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(
      image,
      (width - drawWidth) / 2,
      (height - drawHeight) / 2,
      drawWidth,
      drawHeight,
    );
  }

  if (options.overlay > 0) {
    context.fillStyle = `rgba(0, 0, 0, ${options.overlay / 100})`;
    context.fillRect(0, 0, width, height);
  }

  const layout = layoutText(context, options, effectiveFontSize(context, options));
  const margin = marginFor(options);
  const x =
    options.align === "left"
      ? margin
      : options.align === "right"
        ? width - margin
        : width / 2;

  let y = height - margin - layout.blockHeight;
  context.textAlign = options.align;
  context.textBaseline = "top";
  context.fillStyle = options.textColor;

  context.font = titleFont(layout.titleSize);
  for (const line of layout.titleLines) {
    if (line.length > 0) context.fillText(line, x, y);
    y += layout.titleLineHeight;
  }

  if (layout.subtitleLines.length > 0) {
    if (layout.titleLines.length > 0) y += layout.gap;
    context.font = subtitleFont(layout.subtitleSize);
    for (const line of layout.subtitleLines) {
      if (line.length > 0) context.fillText(line, x, y);
      y += layout.subtitleLineHeight;
    }
  }
}

export default function SocialImageMakerTool() {
  const [settings, setSettings] = useState<SocialImageSettings>(DEFAULTS);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const queue = useFileQueue({
    accept: ["jpg", "jpeg", "png", "webp"],
    multiple: false,
    maxFiles: 1,
    maxSizeMb: 30,
  });
  const [backgroundImage, setBackgroundImage] = useState<ImageBitmap | null>(null);
  const [decodeError, setDecodeError] = useState<string | null>(null);
  const previewRef = useRef<HTMLCanvasElement>(null);
  const backgroundImageRef = useRef<ImageBitmap | null>(null);

  const file = queue.files[0];
  const preset = SOCIAL_PRESETS.find((entry) => entry.id === settings.presetId) ?? null;

  function patch(next: Partial<SocialImageSettings>) {
    setSettings((current) => ({ ...current, ...next }));
  }

  /** A preset is a shortcut that fills the width/height fields in. */
  function applyPreset(id: string) {
    const entry = SOCIAL_PRESETS.find((candidate) => candidate.id === id);
    patch(entry ? { presetId: id, width: entry.width, height: entry.height } : { presetId: id });
  }

  /** Editing a dimension means the size no longer matches a preset. */
  function resize(next: Partial<Pick<SocialImageSettings, "width" | "height">>) {
    patch({ ...next, presetId: "custom" });
  }

  // Optional background image: decode the dropped file and close the old bitmap.
  useEffect(() => {
    if (!file) {
      setDecodeError(null);
      setBackgroundImage((previous) => {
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
        setBackgroundImage((previous) => {
          previous?.close();
          return decoded;
        });
      })
      .catch(() => {
        if (cancelled) return;
        setBackgroundImage((previous) => {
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
    backgroundImageRef.current = backgroundImage;
  }, [backgroundImage]);

  useEffect(() => {
    return () => backgroundImageRef.current?.close();
  }, []);

  // Live preview: same draw routine at full-resolution coordinates, mapped to
  // a canvas at most 640px wide so nothing changes except the scale.
  useEffect(() => {
    const canvas = previewRef.current;
    if (!canvas) return;
    const scale = Math.min(640 / settings.width, 1);
    const width = Math.max(1, Math.round(settings.width * scale));
    const height = Math.max(1, Math.round(settings.height * scale));
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.clearRect(0, 0, width, height);
    context.save();
    context.scale(width / settings.width, height / settings.height);
    drawSocialImage(context, buildDrawOptions(settings, backgroundImage));
    context.restore();
  }, [settings, backgroundImage]);

  async function downloadPng() {
    setExporting(true);
    setExportError(null);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = settings.width;
      canvas.height = settings.height;
      const context = canvas.getContext("2d");
      if (!context) {
        throw new Error("Your browser blocked canvas rendering — try another browser.");
      }
      drawSocialImage(context, buildDrawOptions(settings, backgroundImage));
      const blob = await canvasToBlob(canvas, "png");
      downloadBlob(blob, `${settings.presetId}-${settings.width}x${settings.height}.png`);
    } catch (error) {
      setExportError(
        error instanceof Error ? error.message : "The PNG couldn't be generated.",
      );
    } finally {
      setExporting(false);
    }
  }

  return (
    <ToolWidget>
      <div className="space-y-4">
        <div className="overflow-hidden border-[3px] border-edge bg-canvas shadow-pixel">
          <canvas
            ref={previewRef}
            className="mx-auto block h-auto max-w-full"
            aria-label="Social image preview"
          />
        </div>

        <OptionsPanel title="Canvas">
          <Field label="Preset" hint="Presets just fill in the size below.">
            <Select
              value={settings.presetId}
              onChange={(event) => applyPreset(event.target.value)}
              aria-label="Social image preset"
            >
              {SOCIAL_PRESETS.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.label} · {entry.width}×{entry.height}
                </option>
              ))}
              <option value="custom">Custom size</option>
            </Select>
          </Field>
          <Field label="Alignment">
            <Select
              value={settings.align}
              onChange={(event) => patch({ align: event.target.value as TextAlignment })}
              aria-label="Text alignment"
            >
              <option value="left">Left</option>
              <option value="center">Center</option>
              <option value="right">Right</option>
            </Select>
          </Field>
          <Field label="Width (px)">
            <TextInput
              type="number"
              min={1}
              max={4096}
              value={settings.width}
              onChange={(event) =>
                resize({ width: Math.min(4096, Math.max(1, Math.round(Number(event.target.value) || 1))) })
              }
              aria-label="Canvas width in pixels"
            />
          </Field>
          <Field label="Height (px)">
            <TextInput
              type="number"
              min={1}
              max={4096}
              value={settings.height}
              onChange={(event) =>
                resize({ height: Math.min(4096, Math.max(1, Math.round(Number(event.target.value) || 1))) })
              }
              aria-label="Canvas height in pixels"
            />
          </Field>
        </OptionsPanel>

        <OptionsPanel title="Text">
          <Field label="Title">
            <TextInput
              value={settings.title}
              onChange={(event) => patch({ title: event.target.value })}
              placeholder="Big, bold headline"
            />
          </Field>
          <Field label="Subtitle">
            <TextInput
              value={settings.subtitle}
              onChange={(event) => patch({ subtitle: event.target.value })}
              placeholder="Supporting caption"
            />
          </Field>
          <Field label={`Text color — ${settings.textColor}`}>
            <input
              type="color"
              value={settings.textColor}
              onChange={(event) => patch({ textColor: event.target.value })}
              aria-label="Text color"
              className="h-11 w-full cursor-pointer border-[3px] border-edge bg-card p-1"
            />
          </Field>
          <Field
            label={settings.autoFit ? "Font size (auto-fit)" : `Font size — ${settings.fontSize}px`}
            hint={
              settings.autoFit
                ? "Auto-fit picks the largest size that still fits the lower third."
                : undefined
            }
          >
            <RangeInput
              value={settings.fontSize}
              min={FONT_MIN}
              max={FONT_MAX}
              onChange={(fontSize) => patch({ fontSize })}
              suffix="px"
              disabled={settings.autoFit}
            />
          </Field>
          <div className="flex items-end pb-1">
            <Checkbox
              checked={settings.autoFit}
              onChange={(autoFit) => patch({ autoFit })}
              label="Auto-fit title & subtitle"
            />
          </div>
        </OptionsPanel>

        <OptionsPanel title="Background">
          <FieldGroup label="Style" className="sm:col-span-2">
            <SegmentedControl
              options={[
                { value: "solid", label: "Solid" },
                { value: "gradient", label: "Gradient" },
              ]}
              value={settings.backgroundMode}
              onChange={(backgroundMode) => patch({ backgroundMode })}
              ariaLabel="Background style"
            />
          </FieldGroup>
          {settings.backgroundMode === "solid" ? (
            <Field label={`Color — ${settings.backgroundColor}`} className="sm:col-span-2">
              <input
                type="color"
                value={settings.backgroundColor}
                onChange={(event) => patch({ backgroundColor: event.target.value })}
                aria-label="Background color"
                className="h-11 w-full cursor-pointer border-[3px] border-edge bg-card p-1"
              />
            </Field>
          ) : (
            <>
              <Field label={`From — ${settings.gradientFrom}`}>
                <input
                  type="color"
                  value={settings.gradientFrom}
                  onChange={(event) => patch({ gradientFrom: event.target.value })}
                  aria-label="Gradient start color"
                  className="h-11 w-full cursor-pointer border-[3px] border-edge bg-card p-1"
                />
              </Field>
              <Field label={`To — ${settings.gradientTo}`}>
                <input
                  type="color"
                  value={settings.gradientTo}
                  onChange={(event) => patch({ gradientTo: event.target.value })}
                  aria-label="Gradient end color"
                  className="h-11 w-full cursor-pointer border-[3px] border-edge bg-card p-1"
                />
              </Field>
            </>
          )}
          <Field
            label={`Dark overlay — ${settings.overlay}%`}
            hint="Darkens the background so light text stays readable."
            className="sm:col-span-2"
          >
            <RangeInput
              value={settings.overlay}
              min={0}
              max={90}
              onChange={(overlay) => patch({ overlay })}
              suffix="%"
            />
          </Field>
          <div className="space-y-3 sm:col-span-2">
            <FileDropZone
              accept={["jpg", "jpeg", "png", "webp"]}
              multiple={false}
              maxFiles={1}
              maxSizeMb={30}
              onFiles={queue.addFiles}
              existingCount={queue.files.length}
              hint="Optional background image"
            />
            <FileList
              files={queue.files}
              onRemove={queue.removeAt}
              onUndo={queue.undoRemove}
              undoLabel={queue.lastRemoved}
              thumbnails
            />
            {decodeError && <p className="text-sm text-err">{decodeError}</p>}
          </div>
        </OptionsPanel>

        {exportError && (
          <p
            role="alert"
            className="border-[3px] border-err bg-err-soft px-4 py-2.5 font-body text-lg text-ink shadow-pixel-sm"
          >
            {exportError}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="text-sm text-ink-soft">
            {preset ? preset.label : "Custom size"} · {settings.width} × {settings.height}px · PNG
          </p>
          <Button size="lg" loading={exporting} onClick={() => void downloadPng()}>
            Download PNG
          </Button>
        </div>
      </div>
    </ToolWidget>
  );
}
