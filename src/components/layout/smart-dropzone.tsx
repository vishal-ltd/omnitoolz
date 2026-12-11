"use client";

import { useRef, useState, type DragEvent, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { ChromeIcon, PixelIcon } from "@/components/icons";
import { IconBox } from "@/components/ui/icon-box";
import { setPendingFile } from "@/lib/file-handoff";
import { routeFile, routedExtensions } from "@/lib/route-file";
import { getTool, toolRoute } from "@/lib/tools/registry";
import { cn } from "@/lib/utils";
import { openSearch } from "./search-dialog";

/**
 * Jellykit-style smart dropzone: drop any supported file and the matching tool
 * opens with it already queued (through the in-memory file handoff). Unknown
 * formats fall back to search instead of silently doing nothing.
 */
export function SmartDropZone() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  function handleFile(file: File | undefined) {
    if (!file) return;
    setMessage(null);
    const match = routeFile(file.name, file.type);
    const tool = match ? getTool(match.toolId) : undefined;
    if (!match || !tool || tool.status !== "live") {
      setMessage(`No automatic match for “${file.name}” yet.`);
      return;
    }
    setPendingFile(file);
    router.push(toolRoute(tool));
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    handleFile(event.dataTransfer.files?.[0]);
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      inputRef.current?.click();
    }
  }

  return (
    <section className="mt-10" aria-labelledby="smart-drop-heading">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2 id="smart-drop-heading" className="text-display-sm text-ink sm:text-display-md">
          Drop it. We pick the tool.
        </h2>
        <p className="font-body text-lg text-ink-soft">
          PDF · images · ZIP · audio · video · Office docs
        </p>
      </div>

      <div
        role="button"
        tabIndex={0}
        data-dropzone
        aria-label="Drop a file here to open the matching tool"
        onClick={() => inputRef.current?.click()}
        onKeyDown={onKeyDown}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
        }}
        onDrop={onDrop}
        className={cn(
          "mt-3 flex cursor-pointer flex-wrap items-center gap-x-4 gap-y-2 border-[3px] border-dashed px-4 py-4 sm:px-5",
          "transition-[transform,box-shadow,background-color,border-color] duration-100",
          "hover:-translate-y-0.5 hover:border-solid hover:shadow-pixel",
          dragging
            ? "border-brand border-solid bg-brand-soft shadow-pixel"
            : "border-line-strong bg-canvas/60",
        )}
      >
        <IconBox tone="brand" className="size-11 shrink-0">
          <ChromeIcon name="upload" className="size-5" />
        </IconBox>
        <div className="min-w-0 flex-1">
          <p className="font-display text-display-sm leading-relaxed text-ink uppercase">
            Drop a file here
          </p>
          <p className="font-body text-lg text-ink-soft">
            or click to browse — the right tool opens with it
          </p>
        </div>
        <PixelIcon name="chevron" className="size-4 shrink-0 text-ink-soft" />
        <input
          ref={inputRef}
          type="file"
          className="hidden"
          accept={routedExtensions().map((extension) => `.${extension}`).join(",")}
          aria-label="Choose a file"
          onChange={(event) => {
            handleFile(event.target.files?.[0] ?? undefined);
            event.target.value = "";
          }}
        />
      </div>

      {message && (
        <div
          role="alert"
          className="mt-3 flex flex-wrap items-center gap-3 border-[3px] border-err bg-err-soft px-4 py-2.5 font-body text-lg text-ink"
        >
          <span className="min-w-0 flex-1">{message}</span>
          <button
            type="button"
            onClick={() => openSearch()}
            className="border-[3px] border-edge bg-card px-3 py-1 font-display text-display-xs uppercase shadow-pixel-sm transition-colors hover:bg-brand-soft"
          >
            Search tools
          </button>
        </div>
      )}
    </section>
  );
}
