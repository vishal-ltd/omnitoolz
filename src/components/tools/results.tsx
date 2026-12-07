"use client";

import { useEffect, useState } from "react";
import { ChromeIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { downloadBlob, formatBytes, formatDuration, isImageBlob, type ResultFile } from "@/lib/utils";

export interface ResultsProps {
  results: ResultFile[];
  elapsedMs: number | null;
  /** Base name for the ZIP when several results are downloaded together. */
  zipBaseName?: string;
  onReset: () => void;
  resetLabel?: string;
  /** Optional context line, e.g. total savings for compression tools. */
  note?: string;
}

/**
 * Success panel: result summary, per-file downloads, a ZIP for batches and a
 * "start over" action (plan §7 items 10-12).
 */
export function Results({ results, elapsedMs, zipBaseName = "omnitoolz", onReset, resetLabel = "Start over", note }: ResultsProps) {
  const [zipping, setZipping] = useState(false);
  const [zipError, setZipError] = useState<string | null>(null);
  const totalSize = results.reduce((sum, file) => sum + file.blob.size, 0);

  // Object URLs are created in an effect (not during render) so discarded
  // renders and StrictMode double-invokes can't leak unrevokeable blobs.
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  useEffect(() => {
    const urls = results.map((file) => (isImageBlob(file.blob) ? URL.createObjectURL(file.blob) : ""));
    setPreviewUrls(urls);
    return () => {
      for (const url of urls) if (url) URL.revokeObjectURL(url);
    };
  }, [results]);

  async function downloadAll() {
    setZipping(true);
    setZipError(null);
    try {
      // Async zip: zipSync holds ~3x the batch bytes on the main thread.
      const { zip } = await import("fflate");
      const entries: Record<string, Uint8Array> = {};
      const used = new Set<string>();
      for (const file of results) {
        let name = file.name;
        let n = 2;
        while (used.has(name)) {
          const dot = file.name.lastIndexOf(".");
          name = dot > 0 ? `${file.name.slice(0, dot)}-${n}${file.name.slice(dot)}` : `${file.name}-${n}`;
          n++;
        }
        used.add(name);
        entries[name] = new Uint8Array(await file.blob.arrayBuffer());
      }
      const zipped = await new Promise<Uint8Array>((resolve, reject) =>
        zip(entries, { level: 6 }, (error, data) => (error ? reject(error) : resolve(data))),
      );
      downloadBlob(new Blob([zipped.slice().buffer], { type: "application/zip" }), `${zipBaseName}.zip`);
    } catch {
      setZipError("Couldn't build the ZIP — try saving the files individually instead.");
    } finally {
      setZipping(false);
    }
  }

  return (
    <div className="animate-pixel-in space-y-4">
      <div className="border-[3px] border-ok bg-ok-soft p-4 shadow-pixel" role="status">
        <p className="flex items-center gap-2.5 font-display text-display-xs leading-relaxed text-ok uppercase">
          <ChromeIcon name="check" className="size-5 shrink-0" />
          Done — {results.length === 1 ? "file ready" : `${results.length} files ready`}
        </p>
        <p className="mt-2 font-body text-lg text-ink-soft">
          {formatBytes(totalSize)} total
          {elapsedMs !== null && ` · took ${formatDuration(elapsedMs)}`}
        </p>
        {/* The claim every page makes, shown at the moment it is actually true. */}
        <p className="mt-1 flex flex-wrap items-center gap-x-2 font-body text-lg text-ink-soft">
          <span className="border-[3px] border-edge bg-ok-soft px-1.5 font-display text-display-xs text-ink">0 B uploaded</span>
          read and written on this device
        </p>
        {note && <p className="mt-1 font-body text-lg font-medium text-ok">{note}</p>}
      </div>

      {results.length === 1 && previewUrls[0] && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={previewUrls[0]}
          alt={`Preview of ${results[0].name}`}
          className="max-h-72 w-auto border-[3px] border-edge bg-[repeating-conic-gradient(var(--color-line)_0%_25%,var(--color-card)_0%_50%)] bg-[length:16px_16px] object-contain shadow-pixel"
        />
      )}

      <ul className="divide-y-[3px] divide-line overflow-hidden border-[3px] border-edge bg-card shadow-pixel">
        {results.map((file, index) => (
          <li
            key={`${file.name}-${index}`}
            className="flex animate-pixel-in items-center gap-3 px-4 py-3"
            style={{ animationDelay: `${Math.min(index, 6) * 50}ms` }}
          >
            {previewUrls[index] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={previewUrls[index]} alt="" className="size-10 border-[3px] border-edge object-cover" />
            ) : (
              <span className="flex size-10 items-center justify-center border-[3px] border-edge bg-canvas font-display text-display-xs text-ink-soft">
                {file.name.split(".").pop()?.slice(0, 4).toUpperCase()}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate font-body text-lg leading-tight text-ink" title={file.name}>
                {file.name}
              </p>
              <p className="font-body text-sm text-ink-soft">{formatBytes(file.blob.size)}</p>
            </div>
            <Button variant="secondary" size="sm" onClick={() => downloadBlob(file.blob, file.name)}>
              <ChromeIcon name="download" className="size-4" />
              Save
            </Button>
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap gap-3">
        {results.length > 1 && (
          <Button onClick={downloadAll} loading={zipping}>
            <ChromeIcon name="download" className="size-4" />
            Download all (ZIP)
          </Button>
        )}
        <Button variant="secondary" onClick={onReset}>
          <ChromeIcon name="restart" className="size-4" />
          {resetLabel}
        </Button>
      </div>
      {zipError && (
        <p role="alert" className="border-[3px] border-err bg-err-soft px-3 py-2 font-body text-base text-err">
          {zipError}
        </p>
      )}
    </div>
  );
}
