"use client";

import { useEffect, useRef, useState } from "react";
import { FileDropZone } from "@/components/tools/file-dropzone";
import { FileList } from "@/components/tools/file-list";
import { useFileQueue } from "@/components/tools/file-queue";
import { useHandoffFile } from "@/components/tools/use-handoff";
import { ToolWidget } from "@/components/tools/job-ui";
import { Button } from "@/components/ui/button";
import { Field, TextInput } from "@/components/ui/form";
import { baseName, downloadBlob, formatBytes } from "@/lib/utils";

const ACCEPT = ["mp4", "webm", "mov", "m4v", "ogv"];

function clock(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds)) return "00:00.0";
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.floor(totalSeconds % 60);
  const tenths = Math.floor((totalSeconds % 1) * 10);
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${tenths}`;
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

/** "1920 × 1080" reads as "16:9 (1.78)" instead of a meaningless fraction. */
function aspectRatio(width: number, height: number): string {
  if (width <= 0 || height <= 0) return "—";
  const divisor = gcd(width, height);
  return `${width / divisor}:${height / divisor} (${(width / height).toFixed(2)})`;
}

function InfoCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-canvas px-3 py-3">
      <p className="font-display text-display-xs tracking-wide text-ink-soft uppercase">{label}</p>
      <p className="mt-1 break-words font-body text-xl text-ink tabular-nums">{value}</p>
    </div>
  );
}

/** Resolves once the video has decoded the frame at `target`. */
function seekTo(video: HTMLVideoElement, target: number): Promise<void> {
  return new Promise((resolve) => {
    const clamped = Math.min(Math.max(0, target), Math.max(0, (video.duration || 0) - 0.05));
    if (Math.abs(video.currentTime - clamped) < 0.01) {
      resolve();
      return;
    }
    const done = () => {
      video.removeEventListener("seeked", done);
      resolve();
    };
    video.addEventListener("seeked", done);
    video.currentTime = clamped;
  });
}

export default function VideoFrameCaptureTool() {
  const queue = useFileQueue({ accept: ACCEPT, multiple: false, maxFiles: 1, maxSizeMb: 300 });
  useHandoffFile(queue, queue.files.length > 0);
  const file = queue.files[0];
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [duration, setDuration] = useState(0);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const [fpsInput, setFpsInput] = useState("30");
  const [time, setTime] = useState(0);
  const [capturing, setCapturing] = useState(false);
  const [frameReady, setFrameReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setVideoUrl(null);
      setDuration(0);
      setDimensions({ width: 0, height: 0 });
      setTime(0);
      setFrameReady(false);
      return;
    }
    const url = URL.createObjectURL(file);
    setVideoUrl(url);
    setDuration(0);
    setDimensions({ width: 0, height: 0 });
    setTime(0);
    setFrameReady(false);
    setError(null);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  async function capture() {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    setCapturing(true);
    setError(null);
    try {
      await seekTo(video, time);
      if (!video.videoWidth || !video.videoHeight) {
        throw new Error("No decoded frame yet.");
      }
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas unavailable.");
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      setFrameReady(true);
    } catch {
      setError("Couldn't capture this frame — press play for a moment (so the video decodes), then try again.");
    } finally {
      setCapturing(false);
    }
  }

  function saveFrame() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (blob) downloadBlob(blob, `${baseName(file?.name ?? "video")}-frame-${time.toFixed(2)}s.png`);
    }, "image/png");
  }

  const fps = Number(fpsInput);
  const estimatedFrames =
    Number.isFinite(fps) && fps > 0 && duration > 0 ? Math.round(duration * fps) : null;

  return (
    <ToolWidget>
      <div className="space-y-4">
        <FileDropZone
          accept={ACCEPT}
          multiple={false}
          maxFiles={1}
          maxSizeMb={300}
          onFiles={queue.addFiles}
          existingCount={queue.files.length}
          hint="mp4 · webm · mov · m4v · ogv"
        />
        <FileList files={queue.files} onRemove={queue.removeAt} onUndo={queue.undoRemove} undoLabel={queue.lastRemoved} />

        {error && <p className="border-[3px] border-err bg-err-soft p-3 font-body text-lg text-ink">{error}</p>}

        {videoUrl && (
          <>
            <video
              ref={videoRef}
              src={videoUrl}
              controls
              playsInline
              preload="metadata"
              className="w-full border-[3px] border-edge bg-black shadow-pixel"
              onLoadedMetadata={(event) => {
                const video = event.currentTarget;
                setDuration(video.duration);
                setDimensions({ width: video.videoWidth, height: video.videoHeight });
              }}
              onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
            />

            {duration > 0 && (
              <div className="grid gap-[3px] border-[3px] border-edge bg-line p-[3px] shadow-pixel-sm sm:grid-cols-3">
                <InfoCell label="Duration" value={clock(duration)} />
                <InfoCell
                  label="Resolution"
                  value={
                    dimensions.width > 0 ? `${dimensions.width} × ${dimensions.height}px` : "—"
                  }
                />
                <InfoCell
                  label="Aspect ratio"
                  value={aspectRatio(dimensions.width, dimensions.height)}
                />
                <InfoCell label="File size" value={file ? formatBytes(file.size) : "—"} />
                <InfoCell
                  label="Estimated frames"
                  value={
                    estimatedFrames === null
                      ? "Enter an FPS above 0"
                      : estimatedFrames.toLocaleString()
                  }
                />
                <div className="bg-canvas px-3 py-3">
                  <Field label="FPS" hint="Used for the frame estimate only">
                    <TextInput
                      type="number"
                      min={1}
                      step={1}
                      value={fpsInput}
                      onChange={(event) => setFpsInput(event.target.value)}
                      aria-label="Frames per second"
                    />
                  </Field>
                </div>
              </div>
            )}

            <Field label={`Frame time — ${clock(time)} / ${clock(duration)}`}>
              <input
                type="range"
                min={0}
                max={Math.max(0.1, duration)}
                step={0.05}
                value={Math.min(time, Math.max(0.1, duration))}
                onChange={(event) => {
                  const value = Number(event.target.value);
                  setTime(value);
                  setFrameReady(false);
                  if (videoRef.current) videoRef.current.currentTime = value;
                }}
                className="h-8 w-full cursor-pointer"
                aria-label="Frame time"
              />
            </Field>

            <div className="flex flex-wrap gap-3">
              <Button onClick={capture} loading={capturing}>
                Capture frame
              </Button>
              <Button variant="secondary" onClick={saveFrame} disabled={!frameReady}>
                Save PNG
              </Button>
            </div>

            <canvas
              ref={canvasRef}
              className={frameReady ? "max-h-96 w-auto max-w-full border-[3px] border-edge bg-[repeating-conic-gradient(var(--color-line)_0%_25%,var(--color-card)_0%_50%)] bg-[length:16px_16px] shadow-pixel" : "hidden"}
              aria-label="Captured frame preview"
            />
          </>
        )}

        <p className="text-sm text-ink-soft">
          The frame is drawn from your local video onto a canvas and saved as a lossless PNG — nothing
          is uploaded. Which codecs play depends on your browser.
        </p>
      </div>
    </ToolWidget>
  );
}
