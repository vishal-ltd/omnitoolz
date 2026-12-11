"use client";

import { useEffect, useMemo, useState } from "react";
import { FileDropZone } from "@/components/tools/file-dropzone";
import { FileList } from "@/components/tools/file-list";
import { useFileQueue } from "@/components/tools/file-queue";
import { OptionsPanel, ToolWidget } from "@/components/tools/job-ui";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, SegmentedControl, TextArea, TextInput } from "@/components/ui/form";
import { minifySvg, optimizeSvg, parseSvgInfo, sizeOf } from "@/lib/svg-toolkit";
import { downloadBlob, formatBytes } from "@/lib/utils";

type OutputMode = "optimized" | "minified";
type BackgroundMode = "transparent" | "color";

const MAX_PNG_SIZE = 4096;

function clampDimension(value: string): number {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) return 512;
  return Math.min(MAX_PNG_SIZE, Math.max(1, parsed));
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("The SVG couldn't be decoded."));
    image.src = src;
  });
}

function InfoCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-[3px] border-edge bg-canvas px-3 py-2 shadow-pixel-sm">
      <p className="font-display text-display-xs uppercase text-ink-soft">{label}</p>
      <p className="mt-1 break-all font-body text-lg text-ink">{value}</p>
    </div>
  );
}

function ColorSwatches({ colors }: { colors: string[] }) {
  return (
    <div className="border-[3px] border-edge bg-canvas px-3 py-2 shadow-pixel-sm sm:col-span-2 lg:col-span-3">
      <p className="font-display text-display-xs uppercase text-ink-soft">
        Colors{colors.length > 0 ? ` · ${colors.length}` : ""}
      </p>
      {colors.length === 0 ? (
        <p className="mt-1 font-body text-lg text-ink-soft">No fill, stroke or stop colors found.</p>
      ) : (
        <ul className="mt-2 flex flex-wrap gap-2">
          {colors.map((color) => (
            <li
              key={color}
              className="flex items-center gap-2 border-[3px] border-edge bg-card px-2 py-1"
            >
              <span
                className="size-5 shrink-0 border-2 border-edge"
                style={{ backgroundColor: color }}
                aria-hidden
              />
              <code className="font-body text-base text-ink">{color}</code>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function SvgToolkitTool() {
  const queue = useFileQueue({ accept: ["svg"], multiple: false, maxFiles: 1, maxSizeMb: 5 });
  const [input, setInput] = useState("");
  const [outputMode, setOutputMode] = useState<OutputMode>("optimized");
  const [backgroundMode, setBackgroundMode] = useState<BackgroundMode>("transparent");
  const [background, setBackground] = useState("#ffffff");
  const [width, setWidth] = useState("512");
  const [height, setHeight] = useState("512");
  const [pngError, setPngError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const file = queue.files[0];

  useEffect(() => {
    if (!file) return;
    let cancelled = false;
    file
      .text()
      .then((text) => {
        if (!cancelled) setInput(text);
      })
      .catch(() => {
        if (!cancelled) setInput("");
      });
    return () => {
      cancelled = true;
    };
  }, [file]);

  const info = useMemo(() => parseSvgInfo(input), [input]);
  const optimized = useMemo(() => (input.trim() ? optimizeSvg(input) : ""), [input]);
  const minified = useMemo(() => (input.trim() ? minifySvg(input) : ""), [input]);
  const output = outputMode === "optimized" ? optimized : minified;
  const originalBytes = sizeOf(input);
  const outputBytes = sizeOf(output);
  const savedPercent =
    originalBytes > 0 ? Math.max(0, Math.round((1 - outputBytes / originalBytes) * 100)) : 0;
  const hasInput = input.trim().length > 0;
  const viewBox = info?.viewBox ?? null;

  // A new document's viewBox is the best default render size; typing in the
  // width/height fields doesn't change the viewBox, so edits stick.
  useEffect(() => {
    if (!viewBox) return;
    const parts = viewBox.trim().split(/[\s,]+/).map(Number);
    if (parts.length === 4 && parts.every((part) => Number.isFinite(part)) && parts[2] > 0 && parts[3] > 0) {
      setWidth(String(Math.round(parts[2])));
      setHeight(String(Math.round(parts[3])));
    }
  }, [viewBox]);

  async function copyOutput() {
    if (!output) return;
    try {
      await navigator.clipboard.writeText(output);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard may be blocked — the output textarea remains selectable.
    }
  }

  async function downloadPng() {
    if (!info) return;
    setPngError(null);
    const blobUrl = URL.createObjectURL(new Blob([input], { type: "image/svg+xml" }));
    try {
      const image = await loadImage(blobUrl);
      const canvas = document.createElement("canvas");
      canvas.width = clampDimension(width);
      canvas.height = clampDimension(height);
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas isn't supported in this browser.");
      if (backgroundMode === "color") {
        context.fillStyle = background;
        context.fillRect(0, 0, canvas.width, canvas.height);
      }
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!png) throw new Error("The browser couldn't encode the PNG.");
      downloadBlob(png, "svg-render.png");
    } catch {
      setPngError("That SVG couldn't be rendered to a PNG. Check that it's valid SVG and try again.");
    } finally {
      URL.revokeObjectURL(blobUrl);
    }
  }

  return (
    <ToolWidget>
      <div className="space-y-5">
        <FileDropZone
          accept={["svg"]}
          multiple={false}
          maxFiles={1}
          maxSizeMb={5}
          onFiles={queue.addFiles}
          existingCount={queue.files.length}
          hint="the markup lands in the box below"
        />
        <FileList
          files={queue.files}
          onRemove={queue.removeAt}
          onUndo={queue.undoRemove}
          undoLabel={queue.lastRemoved}
        />

        <Field label="SVG markup" hint="Paste an SVG document, or drop a .svg file above.">
          <TextArea
            value={input}
            onChange={(event) => {
              setInput(event.target.value);
              setPngError(null);
            }}
            placeholder={'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">…</svg>'}
            className="code-area min-h-44"
            spellCheck={false}
            aria-label="SVG markup"
          />
        </Field>

        {hasInput && !info && (
          <p
            role="alert"
            className="border-[3px] border-err bg-err-soft px-4 py-2.5 font-body text-lg text-ink shadow-pixel-sm"
          >
            That doesn&apos;t look like SVG yet — paste a document with an &lt;svg&gt; root.
          </p>
        )}

        {info && (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <InfoCard label="viewBox" value={info.viewBox ?? "not set"} />
            <InfoCard
              label="Width × height"
              value={
                info.width || info.height
                  ? `${info.width ?? "auto"} × ${info.height ?? "auto"}`
                  : "not set"
              }
            />
            <InfoCard label="Elements" value={info.elementCount.toLocaleString()} />
            <InfoCard label="Paths" value={info.pathCount.toLocaleString()} />
            <InfoCard label="Text nodes" value={info.textCount.toLocaleString()} />
            <ColorSwatches colors={info.colors} />
          </div>
        )}

        {hasInput && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <SegmentedControl
                options={[
                  { value: "optimized", label: "Optimized" },
                  { value: "minified", label: "Minified" },
                ]}
                value={outputMode}
                onChange={setOutputMode}
                ariaLabel="Output style"
              />
              <p className="font-body text-lg text-ink-soft tabular-nums">
                {formatBytes(originalBytes)} → {formatBytes(outputBytes)} ·{" "}
                <span className="text-ok">{savedPercent}% saved</span>
              </p>
            </div>
            <Field label="Processed SVG">
              <TextArea
                value={output}
                readOnly
                className="code-area min-h-44 bg-canvas"
                spellCheck={false}
                aria-label="Processed SVG"
              />
            </Field>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => void copyOutput()} disabled={!output}>
                {copied ? "Copied" : "Copy output"}
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setInput("");
                  setPngError(null);
                  queue.clear();
                }}
                disabled={!input}
              >
                Clear
              </Button>
            </div>
          </div>
        )}

        <OptionsPanel title="Render to PNG">
          <Field label="Width (px)">
            <TextInput
              type="number"
              min={1}
              max={MAX_PNG_SIZE}
              value={width}
              onChange={(event) => setWidth(event.target.value)}
              aria-label="PNG width in pixels"
            />
          </Field>
          <Field label="Height (px)">
            <TextInput
              type="number"
              min={1}
              max={MAX_PNG_SIZE}
              value={height}
              onChange={(event) => setHeight(event.target.value)}
              aria-label="PNG height in pixels"
            />
          </Field>
          <FieldGroup label="Background">
            <SegmentedControl
              options={[
                { value: "transparent", label: "Transparent" },
                { value: "color", label: "Color" },
              ]}
              value={backgroundMode}
              onChange={setBackgroundMode}
              ariaLabel="PNG background"
            />
          </FieldGroup>
          {backgroundMode === "color" && (
            <Field label="Background color">
              <input
                type="color"
                value={background}
                onChange={(event) => setBackground(event.target.value)}
                aria-label="Background color"
                className="h-11 w-full cursor-pointer border-[3px] border-edge bg-card p-1"
              />
            </Field>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
            <p className="font-body text-base text-ink-soft">
              Rendered locally at {clampDimension(width)} × {clampDimension(height)} px.
            </p>
            <Button onClick={() => void downloadPng()} disabled={!info}>
              Download PNG
            </Button>
          </div>
        </OptionsPanel>

        {pngError && (
          <p
            role="alert"
            className="border-[3px] border-err bg-err-soft px-4 py-2.5 font-body text-lg text-ink shadow-pixel-sm"
          >
            {pngError}
          </p>
        )}
      </div>
    </ToolWidget>
  );
}
