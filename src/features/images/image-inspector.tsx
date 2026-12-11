"use client";

import { useEffect, useState } from "react";
import { FileDropZone } from "@/components/tools/file-dropzone";
import { FileList } from "@/components/tools/file-list";
import { useFileQueue } from "@/components/tools/file-queue";
import { ToolWidget } from "@/components/tools/job-ui";
import { Button } from "@/components/ui/button";
import { baseName, downloadBlob, formatBytes } from "@/lib/utils";
import { parseExif, type ExifData } from "./exif-core";
import { canvasToBlob, decodeToCanvas, sameFamilyFormat } from "./image-core";
import { averageColor, extractPalette, hasTransparency, type PaletteColor } from "./palette-core";

interface ImageInfo {
  name: string;
  type: string;
  size: number;
  width: number;
  height: number;
  jpeg: boolean;
  exif: ExifData | null;
  palette: PaletteColor[];
  average: { hex: string; rgb: [number, number, number] };
  transparent: boolean;
}

export default function ImageInspectorTool() {
  const queue = useFileQueue({
    accept: ["jpg", "jpeg", "png", "webp", "bmp", "gif"],
    multiple: false,
    maxFiles: 1,
    maxSizeMb: 50,
  });
  const [info, setInfo] = useState<ImageInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [cleaning, setCleaning] = useState(false);
  const [cleanError, setCleanError] = useState<string | null>(null);
  const file = queue.files[0];

  useEffect(() => {
    if (!file) {
      setInfo(null);
      setError(null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setInfo(null);
    setError(null);
    setCleanError(null);
    setLoading(true);
    (async () => {
      try {
        const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
        const width = bitmap.width;
        const height = bitmap.height;
        bitmap.close();
        // Palette analysis is capped: a full-resolution scan of a huge photo
        // would allocate hundreds of megabytes for marginal accuracy.
        const prepared = await decodeToCanvas(file, { maxLongEdge: 1200 });
        const image = prepared.ctx.getImageData(0, 0, prepared.width, prepared.height);
        // EXIF only exists in JPEG streams; other formats skip the byte read.
        const jpeg = file.type === "image/jpeg" || /\.jpe?g$/i.test(file.name);
        const exif = jpeg ? parseExif(new Uint8Array(await file.arrayBuffer())) : null;
        if (cancelled) return;
        setInfo({
          name: file.name,
          type: file.type || "unknown",
          size: file.size,
          width,
          height,
          jpeg,
          exif,
          palette: extractPalette(image.data, 8),
          average: averageColor(image.data),
          transparent: hasTransparency(image.data),
        });
      } catch (cause) {
        if (!cancelled) {
          setError(cause instanceof Error ? cause.message : "That file couldn't be read as an image.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [file]);

  async function downloadCleanCopy() {
    if (!file || cleaning) return;
    setCleaning(true);
    setCleanError(null);
    try {
      // Drawing through canvas drops every metadata block (EXIF, GPS, XMP…).
      const prepared = await decodeToCanvas(file);
      const format = sameFamilyFormat(file.name);
      const blob = await canvasToBlob(prepared.canvas, format);
      downloadBlob(blob, `${baseName(file.name)}-no-metadata.${format}`);
    } catch (cause) {
      setCleanError(cause instanceof Error ? cause.message : "That image couldn't be re-encoded.");
    } finally {
      setCleaning(false);
    }
  }

  const stats: Array<[string, string]> = info
    ? [
        ["Dimensions", `${info.width} × ${info.height}px`],
        ["Megapixels", ((info.width * info.height) / 1e6).toFixed(2)],
        ["Aspect ratio", (() => {
          const divisor = (a: number, b: number): number => (b ? divisor(b, a % b) : a);
          const d = divisor(info.width, info.height) || 1;
          return `${info.width / d} : ${info.height / d}`;
        })()],
        ["File size", formatBytes(info.size)],
        ["Type", info.type],
        ["Transparency", info.transparent ? "Yes (alpha channel in use)" : "No (fully opaque)"],
        ["Average color", info.average.hex],
      ]
    : [];

  return (
    <ToolWidget>
      <div className="space-y-4">
        <FileDropZone
          accept={["jpg", "jpeg", "png", "webp", "bmp", "gif"]}
          multiple={false}
          maxFiles={1}
          maxSizeMb={50}
          onFiles={queue.addFiles}
          existingCount={queue.files.length}
        />
        <FileList files={queue.files} onRemove={queue.removeAt} onUndo={queue.undoRemove} undoLabel={queue.lastRemoved} />

        {loading && (
          <p role="status" className="border-[3px] border-edge bg-brand-soft px-4 py-2.5 font-body text-lg text-ink shadow-pixel-sm">
            Reading image pixels…
          </p>
        )}

        {error && (
          <p role="alert" className="border-[3px] border-err bg-err-soft px-4 py-2.5 font-body text-lg text-ink shadow-pixel-sm">
            {error}
          </p>
        )}

        {info && (
          <>
            <dl className="divide-y-[3px] divide-line overflow-hidden border-[3px] border-edge bg-card shadow-pixel-sm">
              {stats.map(([label, value]) => (
                <div key={label} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
                  <dt className="font-display text-display-xs tracking-wide text-ink-soft uppercase">{label}</dt>
                  <dd className="flex items-center gap-2 font-body text-lg text-ink tabular-nums">
                    {label === "Average color" && (
                      <span aria-hidden className="size-5 border-2 border-edge" style={{ background: value }} />
                    )}
                    {value}
                  </dd>
                </div>
              ))}
            </dl>

            {info.jpeg && (
              <div className="border-[3px] border-edge bg-card p-4 shadow-pixel-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-display text-display-xs tracking-wide text-ink-soft uppercase">
                    EXIF metadata
                  </p>
                  {info.exif?.gps && (
                    <span className="border-[3px] border-warn bg-warn-soft px-2 py-1 font-display text-display-xs text-ink uppercase">
                      GPS location embedded
                    </span>
                  )}
                </div>

                {info.exif && info.exif.tags.length > 0 ? (
                  <dl className="mt-3 divide-y-[3px] divide-line overflow-hidden border-[3px] border-edge">
                    {info.exif.tags.map((tag) => (
                      <div key={tag.name} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                        <dt className="font-display text-display-xs tracking-wide text-ink-soft uppercase">
                          {tag.name}
                        </dt>
                        <dd className="font-body text-lg text-ink">{tag.value}</dd>
                      </div>
                    ))}
                  </dl>
                ) : (
                  <p className="mt-2 text-sm text-ink-soft">No EXIF metadata found in this JPEG.</p>
                )}

                <div className="mt-3">
                  <Button variant="secondary" size="sm" onClick={downloadCleanCopy} loading={cleaning}>
                    Download without metadata
                  </Button>
                </div>
                <p className="mt-2 text-sm text-ink-soft">
                  Re-encodes through canvas, which strips EXIF, GPS and other embedded metadata
                  (JPEG is recompressed slightly). The cleaned copy is written on your device and
                  never uploaded.
                </p>
                {cleanError && (
                  <p role="alert" className="mt-2 border-[3px] border-err bg-err-soft px-3 py-2 font-body text-base text-ink">
                    {cleanError}
                  </p>
                )}
              </div>
            )}

            <div className="border-[3px] border-edge bg-card p-4 shadow-pixel-sm">
              <p className="font-display text-display-xs tracking-wide text-ink-soft uppercase">
                Dominant colors ({info.palette.length})
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {info.palette.map((color, index) => (
                  <div
                    key={`${color.hex}-${index}`}
                    className="flex items-center gap-2 border-[3px] border-edge bg-canvas px-2 py-1.5"
                    title={`${(color.share * 100).toFixed(1)}% of pixels`}
                  >
                    <span aria-hidden className="size-6 border-2 border-edge" style={{ background: color.hex }} />
                    <span className="font-body text-base text-ink">{color.hex}</span>
                    <span className="font-display text-display-xs text-ink-soft">{(color.share * 100).toFixed(1)}%</span>
                  </div>
                ))}
              </div>
            </div>

            <p className="text-sm text-ink-soft">
              Palette and transparency come from a downscaled sample (up to 1200px); dimensions and file facts are exact. Nothing left your device.
            </p>
          </>
        )}
      </div>
    </ToolWidget>
  );
}
