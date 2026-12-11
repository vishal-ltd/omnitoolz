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
import { Field, Select, TextArea } from "@/components/ui/form";
import { baseName } from "@/lib/utils";
import { sanitize } from "./convert-core";
import { savePdf, yieldToUi } from "./pdf-core";
import {
  PAGE_SIZES,
  layoutDocument,
  parseMarkdownBlocks,
  type FontKind,
  type PageSizeId,
} from "./text-layout-core";

const PAGE_IDS = Object.keys(PAGE_SIZES) as PageSizeId[];

export default function TextToPdfTool() {
  const queue = useFileQueue({ accept: ["txt", "md"], multiple: false, maxFiles: 1, maxSizeMb: 20 });
  const { state, start, reset, retry } = useJob();
  const [pasted, setPasted] = useState("");
  const [pageSize, setPageSize] = useState<PageSizeId>("a4");

  useHandoffFile(queue, queue.files.length > 0);

  const file = queue.files[0];
  const ready = Boolean(file) || pasted.trim().length > 0;

  async function convert() {
    const source = file;
    await start(async ({ report }) => {
      report("Reading the text…", 0.1);
      const text = source ? await source.text() : pasted;
      if (!text.trim()) {
        throw new Error("There's no text to convert yet — paste some text or add a .txt / .md file.");
      }

      // Standard PDF fonts only cover WinAnsi, so normalize before measuring.
      const blocks = parseMarkdownBlocks(text).map((block) => ({
        ...block,
        text: sanitize(block.text),
      }));
      if (blocks.length === 0) throw new Error("Nothing readable was found in that text.");

      report("Laying out pages…", 0.25);
      const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
      const doc = await PDFDocument.create();
      const fonts = {
        regular: await doc.embedFont(StandardFonts.Helvetica),
        bold: await doc.embedFont(StandardFonts.HelveticaBold),
        code: await doc.embedFont(StandardFonts.Courier),
      };
      const measure = (value: string, font: FontKind, size: number) =>
        fonts[font].widthOfTextAtSize(value, size);

      const layout = layoutDocument(blocks, { pageSize }, measure);
      const page = PAGE_SIZES[pageSize];
      const sheets = Array.from({ length: layout.pageCount }, () =>
        doc.addPage([page.width, page.height]),
      );

      let lastPage = -1;
      for (const [index, line] of layout.lines.entries()) {
        const sheet = sheets[line.page];
        if (!sheet) continue;
        if (line.page !== lastPage) {
          lastPage = line.page;
          report(
            `Rendering page ${line.page + 1} of ${layout.pageCount}…`,
            0.25 + ((line.page + 1) / layout.pageCount) * 0.7,
          );
        }
        if (line.ruleWidth !== undefined) {
          sheet.drawLine({
            start: { x: line.x, y: line.y },
            end: { x: line.x + line.ruleWidth, y: line.y },
            thickness: 1,
            color: rgb(0.55, 0.56, 0.62),
          });
        } else if (line.text) {
          sheet.drawText(line.text, {
            x: line.x,
            y: line.y,
            size: line.size,
            font: fonts[line.font],
            color: rgb(0.12, 0.13, 0.18),
          });
        }
        if (index % 200 === 0) await yieldToUi();
      }

      report("Writing the PDF…", 1);
      const name = source ? `${baseName(source.name)}-pdf.pdf` : "pasted-text-pdf.pdf";
      return [await savePdf(doc, name)];
    }, "Preparing the text…");
  }

  return (
    <ToolWidget>
      {state.phase === "done" ? (
        <Results
          results={state.results}
          elapsedMs={state.elapsedMs}
          zipBaseName={file ? baseName(file.name) : "pasted-text"}
          onReset={() => {
            queue.clear();
            setPasted("");
            reset();
          }}
        />
      ) : state.phase === "running" ? (
        <JobProgress state={state} />
      ) : (
        <div className="space-y-4">
          <FileDropZone
            accept={["txt", "md"]}
            multiple={false}
            maxFiles={1}
            maxSizeMb={20}
            onFiles={queue.addFiles}
            existingCount={queue.files.length}
            hint="or paste text below"
          />
          <FileList files={queue.files} onRemove={queue.removeAt} onUndo={queue.undoRemove} undoLabel={queue.lastRemoved} />

          <Field
            label="Text / Markdown"
            hint={
              file
                ? `“${file.name}” will be converted instead of this text. Remove it to paste text instead.`
                : "Paste plain text or Markdown here."
            }
          >
            <TextArea
              value={pasted}
              onChange={(event) => setPasted(event.target.value)}
              placeholder={"# Title\n\nSome **bold** text and a list:\n\n- one\n- two"}
              className="min-h-44"
              disabled={Boolean(file)}
              aria-label="Text or Markdown to convert"
            />
          </Field>

          <OptionsPanel title="Output" columns={1}>
            <Field label="Page size">
              <Select
                value={pageSize}
                onChange={(event) => setPageSize(event.target.value as PageSizeId)}
                aria-label="PDF page size"
              >
                {PAGE_IDS.map((id) => (
                  <option key={id} value={id}>
                    {PAGE_SIZES[id].label}
                  </option>
                ))}
              </Select>
            </Field>
          </OptionsPanel>

          {state.phase === "error" && (
            <JobError
              error={state.error}
              detail={state.errorDetail}
              kind={state.errorKind}
              onRetry={retry}
              onDismiss={reset}
            />
          )}

          <div className="flex items-center justify-between gap-4">
            <p className="text-sm text-ink-soft">
              Headings, lists, quotes and code blocks are typeset — everything stays on this device.
            </p>
            <Button size="lg" disabled={!ready} onClick={convert}>
              Create PDF
            </Button>
          </div>
        </div>
      )}
    </ToolWidget>
  );
}
