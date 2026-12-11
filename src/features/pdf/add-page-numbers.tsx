"use client";

import { useState } from "react";
import { FileDropZone } from "@/components/tools/file-dropzone";
import { FileList } from "@/components/tools/file-list";
import { useFileQueue } from "@/components/tools/file-queue";
import { useHandoffFile } from "@/components/tools/use-handoff";
import { JobError, JobProgress, OptionsPanel, ToolWidget } from "@/components/tools/job-ui";
import { Results } from "@/components/tools/results";
import { useJob } from "@/components/tools/use-job";
import { Button } from "@/components/ui/button";
import { Field, Select, TextInput } from "@/components/ui/form";
import { suffixedName } from "@/lib/utils";
import { sanitize } from "./convert-core";
import { loadPdf, savePdf } from "./pdf-core";

type Position = "bottom-center" | "bottom-right" | "bottom-left" | "top-center" | "top-right" | "top-left";
type NumberFormat = "plain" | "n-of-total" | "page-n-of-total";
type Mode = "numbers" | "bates" | "date";

const MODE_SUFFIX: Record<Mode, string> = {
  numbers: "-numbered",
  bates: "-bates",
  date: "-dated",
};

const MODE_ACTION: Record<Mode, string> = {
  numbers: "Add Page Numbers",
  bates: "Add Bates Numbers",
  date: "Stamp Date",
};

const MODE_BUSY: Record<Mode, string> = {
  numbers: "Adding page numbers…",
  bates: "Adding Bates numbers…",
  date: "Stamping the date…",
};

/** Local (not UTC) YYYY-MM-DD so the date input shows today where the user is. */
function todayIso(): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export default function AddPageNumbersTool() {
  const queue = useFileQueue({ accept: ["pdf"], multiple: false, maxFiles: 1, maxSizeMb: 100 });
  const { state, start, reset, retry } = useJob();

  useHandoffFile(queue, queue.files.length > 0);
  const [mode, setMode] = useState<Mode>("numbers");
  const [position, setPosition] = useState<Position>("bottom-center");
  const [format, setFormat] = useState<NumberFormat>("n-of-total");
  const [startNumber, setStartNumber] = useState(1);
  const [firstPage, setFirstPage] = useState(1);
  const [fontSize, setFontSize] = useState(11);
  const [batesPrefix, setBatesPrefix] = useState("");
  const [batesPadding, setBatesPadding] = useState(6);
  const [stampDate, setStampDate] = useState(todayIso);

  const file = queue.files[0];

  async function stamp() {
    const source = file!;
    await start(async ({ report }) => {
      const { StandardFonts, rgb } = await import("pdf-lib");
      const doc = await loadPdf(source);
      const font = await doc.embedFont(StandardFonts.Helvetica);
      const pageCount = doc.getPageCount();

      const first = mode === "numbers" ? Math.min(Math.max(1, Math.round(firstPage)), pageCount) : 1;
      const stampedPages = pageCount - first + 1;
      const dateText = stampDate || todayIso();
      const prefix = sanitize(batesPrefix);

      report(`Stamping ${stampedPages} ${stampedPages === 1 ? "page" : "pages"}…`, 0.7);
      for (let index = first - 1; index < pageCount; index++) {
        const page = doc.getPage(index);
        const offset = index - (first - 1);
        const number = startNumber + offset;
        const text =
          mode === "numbers"
            ? format === "plain"
              ? String(number)
              : format === "n-of-total"
                ? `${number} / ${startNumber + stampedPages - 1}`
                : `Page ${number} of ${startNumber + stampedPages - 1}`
            : mode === "bates"
              ? `${prefix}${String(number).padStart(batesPadding, "0")}`
              : dateText;

        const { width, height } = page.getSize();
        const textWidth = font.widthOfTextAtSize(text, fontSize);
        const margin = 28;
        const isTop = position.startsWith("top");
        const y = isTop ? height - margin - fontSize : margin;
        const x = position.endsWith("left")
          ? margin
          : position.endsWith("right")
            ? width - margin - textWidth
            : (width - textWidth) / 2;

        page.drawText(text, { x, y, size: fontSize, font, color: rgb(0.25, 0.25, 0.25) });
      }
      return [await savePdf(doc, suffixedName(source.name, MODE_SUFFIX[mode]))];
    }, MODE_BUSY[mode]);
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
          <FileDropZone accept={["pdf"]} multiple={false} maxFiles={1} maxSizeMb={100} onFiles={queue.addFiles} existingCount={queue.files.length} />
          <FileList files={queue.files} onRemove={queue.removeAt} onUndo={queue.undoRemove} undoLabel={queue.lastRemoved} />

          {file && (
            <OptionsPanel title="Stamping">
              <Field label="Mode">
                <Select value={mode} onChange={(event) => setMode(event.target.value as Mode)} aria-label="Stamp mode">
                  <option value="numbers">Page numbers</option>
                  <option value="bates">Bates numbering</option>
                  <option value="date">Date stamp</option>
                </Select>
              </Field>

              <Field label="Position">
                <Select value={position} onChange={(event) => setPosition(event.target.value as Position)} aria-label="Stamp position">
                  <option value="bottom-center">Bottom center</option>
                  <option value="bottom-right">Bottom right</option>
                  <option value="bottom-left">Bottom left</option>
                  <option value="top-center">Top center</option>
                  <option value="top-right">Top right</option>
                  <option value="top-left">Top left</option>
                </Select>
              </Field>

              {mode === "numbers" && (
                <>
                  <Field label="Format">
                    <Select value={format} onChange={(event) => setFormat(event.target.value as NumberFormat)} aria-label="Number format">
                      <option value="plain">1, 2, 3…</option>
                      <option value="n-of-total">1 / 12</option>
                      <option value="page-n-of-total">Page 1 of 12</option>
                    </Select>
                  </Field>
                  <Field label="First numbered page" hint="Use 2 to skip the cover; values past the end clamp to the last page">
                    <TextInput
                      type="number"
                      min={1}
                      value={firstPage}
                      onChange={(event) => setFirstPage(Number(event.target.value) || 1)}
                      aria-label="First numbered page"
                    />
                  </Field>
                  <Field label="Start numbering at" hint="Shown on the first numbered page">
                    <TextInput
                      type="number"
                      min={1}
                      value={startNumber}
                      onChange={(event) => setStartNumber(Number(event.target.value) || 1)}
                      aria-label="Start numbering at"
                    />
                  </Field>
                </>
              )}

              {mode === "bates" && (
                <>
                  <Field label="Prefix" hint="Printed before the counter, e.g. DEF000123">
                    <TextInput
                      value={batesPrefix}
                      onChange={(event) => setBatesPrefix(event.target.value)}
                      placeholder="DEF"
                      aria-label="Bates prefix"
                    />
                  </Field>
                  <Field label="Start number" hint="Counts up once per page">
                    <TextInput
                      type="number"
                      min={1}
                      value={startNumber}
                      onChange={(event) => setStartNumber(Number(event.target.value) || 1)}
                      aria-label="Bates start number"
                    />
                  </Field>
                  <Field label={`Digit padding — ${batesPadding}`} hint="1–10 digits; the counter is zero-padded to this width">
                    <TextInput
                      type="number"
                      min={1}
                      max={10}
                      value={batesPadding}
                      onChange={(event) =>
                        setBatesPadding(Math.min(10, Math.max(1, Math.round(Number(event.target.value) || 1))))
                      }
                      aria-label="Bates digit padding"
                    />
                  </Field>
                </>
              )}

              {mode === "date" && (
                <Field label="Date" hint="Stamped as YYYY-MM-DD on every page">
                  <TextInput
                    type="date"
                    value={stampDate}
                    onChange={(event) => setStampDate(event.target.value)}
                    aria-label="Stamp date"
                  />
                </Field>
              )}

              <Field label={`Font size — ${fontSize}pt`}>
                <TextInput
                  type="number"
                  min={6}
                  max={36}
                  value={fontSize}
                  onChange={(event) => setFontSize(Math.min(36, Math.max(6, Number(event.target.value) || 11)))}
                  aria-label="Font size"
                />
              </Field>
            </OptionsPanel>
          )}

          {state.phase === "error" && <JobError error={state.error} detail={state.errorDetail} kind={state.errorKind} onRetry={retry} onDismiss={reset} />}

          <div className="flex items-center justify-between gap-4">
            <p className="text-sm text-ink-soft">
              {mode === "numbers"
                ? "Numbers are drawn in dark gray so they stay readable without shouting."
                : mode === "bates"
                  ? "Bates stamps count up page by page: prefix plus a zero-padded number."
                  : "The same YYYY-MM-DD date is stamped on every page."}
            </p>
            <Button size="lg" disabled={!file} onClick={stamp}>
              {MODE_ACTION[mode]}
            </Button>
          </div>
        </div>
      )}
    </ToolWidget>
  );
}
