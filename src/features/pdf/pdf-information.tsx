"use client";

import Link from "next/link";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { FileDropZone } from "@/components/tools/file-dropzone";
import { FileList } from "@/components/tools/file-list";
import { useFileQueue } from "@/components/tools/file-queue";
import { useJob } from "@/components/tools/use-job";
import { useHandoffFile } from "@/components/tools/use-handoff";
import { ToolWidget } from "@/components/tools/job-ui";
import { SegmentedControl } from "@/components/ui/form";
import { analyzeText, formatBytes } from "@/lib/utils";
import { loadPdfjs } from "./pdfjs";
import type { PDFDict as PDFDictInstance, PDFDocument } from "pdf-lib";

interface PageInfo {
  width: number;
  height: number;
}

interface FontInfo {
  page: number;
  fonts: string[];
}

interface InfoReport {
  fileName: string;
  fileSize: number;
  pageCount: number;
  pageSizes: string;
  pages: PageInfo[];
  fonts: FontInfo[];
  uniqueFonts: string[];
  attachments: string[];
  title: string;
  author: string;
  subject: string;
  keywords: string;
  creator: string;
  producer: string;
  created: string;
  modified: string;
}

interface TextStats {
  pageCount: number;
  words: number;
  characters: number;
}

type TextStatsState =
  | { phase: "idle" }
  | { phase: "loading" }
  | { phase: "done"; stats: TextStats }
  | { phase: "error"; message: string };

type Tab = "overview" | "pages" | "fonts" | "attachments" | "text";

const TABS: Array<{ value: Tab; label: string }> = [
  { value: "overview", label: "Overview" },
  { value: "pages", label: "Pages" },
  { value: "fonts", label: "Fonts" },
  { value: "attachments", label: "Attachments" },
  { value: "text", label: "Text stats" },
];

const KNOWN_SIZES: Array<[string, number, number]> = [
  ["A3", 842, 1191],
  ["A4", 595, 842],
  ["A5", 420, 595],
  ["Letter", 612, 792],
  ["Legal", 612, 1008],
];

function describePageSize(width: number, height: number): string {
  const orientation = width > height ? "landscape" : "portrait";
  const match = KNOWN_SIZES.find(
    ([, w, h]) =>
      (Math.abs(width - w) <= 3 && Math.abs(height - h) <= 3) ||
      (Math.abs(width - h) <= 3 && Math.abs(height - w) <= 3),
  );
  const name = match ? ` (${match[0]})` : "";
  return `${Math.round(width)} × ${Math.round(height)} pt${name} ${orientation}`;
}

function formatDate(date: Date | null): string {
  if (!date) return "—";
  return date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

function formatPt(value: number): string {
  return (Math.round(value * 10) / 10).toLocaleString();
}

type PdfLib = typeof import("pdf-lib");

/** Unique BaseFont names referenced by a page's /Resources /Font dictionary. */
function pageFontNames(doc: PDFDocument, lib: PdfLib, pageIndex: number): string[] {
  const { PDFDict, PDFName } = lib;
  const names = new Set<string>();
  try {
    const node = doc.getPage(pageIndex).node;
    let resources = node.Resources();
    if (!resources) {
      const inherited = node.getInheritableAttribute(PDFName.of("Resources"));
      resources = inherited ? doc.context.lookupMaybe(inherited, PDFDict) : undefined;
    }
    if (!resources) return [];
    const fontValue = resources.get(PDFName.of("Font"));
    if (!fontValue) return [];
    const fonts = doc.context.lookupMaybe(fontValue, PDFDict);
    if (!fonts) return [];
    for (const key of fonts.keys()) {
      try {
        const fontDict = doc.context.lookupMaybe(fonts.get(key), PDFDict);
        const baseFont = fontDict?.get(PDFName.of("BaseFont"));
        if (!baseFont) continue;
        const name = doc.context.lookupMaybe(baseFont, PDFName);
        if (!name) continue;
        const label = name.asString().replace(/^\//, "").replace(/^[A-Z]{6}\+/, "");
        if (label) names.add(label);
      } catch {
        // One unreadable font entry shouldn't sink the whole page.
      }
    }
  } catch {
    // Broken resources: report the page as having no readable fonts.
  }
  return [...names].sort((a, b) => a.localeCompare(b));
}

/** Embedded file names from the catalog Names → EmbeddedFiles name tree. */
function collectAttachments(doc: PDFDocument, lib: PdfLib): string[] {
  const { PDFArray, PDFDict, PDFHexString, PDFName, PDFString } = lib;
  const names: string[] = [];
  try {
    const namesValue = doc.catalog.get(PDFName.of("Names"));
    const namesDict = doc.context.lookupMaybe(namesValue, PDFDict);
    const embeddedValue = namesDict?.get(PDFName.of("EmbeddedFiles"));
    const root = doc.context.lookupMaybe(embeddedValue, PDFDict);
    if (!root) return [];

    const visited = new Set<PDFDictInstance>();
    const walk = (node: PDFDictInstance, depth: number) => {
      if (depth > 16 || visited.has(node)) return;
      visited.add(node);
      try {
        const entries = doc.context.lookupMaybe(node.get(PDFName.of("Names")), PDFArray);
        if (entries) {
          for (let index = 0; index + 1 < entries.size(); index += 2) {
            let label = "";
            try {
              const key = doc.context.lookupMaybe(entries.get(index), PDFString, PDFHexString);
              label = key?.decodeText() ?? "";
            } catch {
              // Unreadable key — fall back to the file specification name.
            }
            if (!label) {
              try {
                const spec = doc.context.lookupMaybe(entries.get(index + 1), PDFDict);
                const fallback = spec?.get(PDFName.of("UF")) ?? spec?.get(PDFName.of("F"));
                const text = doc.context.lookupMaybe(fallback, PDFString, PDFHexString);
                label = text?.decodeText() ?? "";
              } catch {
                // Unreadable file spec.
              }
            }
            if (label) names.push(label);
          }
        }
        const kids = doc.context.lookupMaybe(node.get(PDFName.of("Kids")), PDFArray);
        if (kids) {
          for (let index = 0; index < kids.size(); index++) {
            const child = doc.context.lookupMaybe(kids.get(index), PDFDict);
            if (child) walk(child, depth + 1);
          }
        }
      } catch {
        // Skip a malformed name-tree node but keep walking siblings.
      }
    };
    walk(root, 0);
  } catch {
    // A broken catalog just means "no attachments to report".
  }
  return names;
}

/** Word/character totals via pdf.js text extraction. */
async function extractTextStats(file: File): Promise<TextStats> {
  const pdfjs = await loadPdfjs();
  const bytes = new Uint8Array(await file.arrayBuffer());
  const doc = await pdfjs.getDocument({ data: bytes }).promise;
  try {
    let text = "";
    for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber++) {
      const page = await doc.getPage(pageNumber);
      const content = await page.getTextContent();
      page.cleanup();
      for (const item of content.items) {
        if (!("str" in item)) continue;
        text += item.str;
        text += item.hasEOL ? "\n" : " ";
      }
      text += "\n";
    }
    const stats = analyzeText(text);
    return { pageCount: doc.numPages, words: stats.words, characters: stats.characters };
  } finally {
    await doc.destroy();
  }
}

function InfoTile({ label, value, wide }: { label: string; value: string; wide?: boolean }) {
  return (
    <div
      className={`border-[3px] border-edge bg-card p-3 shadow-pixel-sm ${wide ? "sm:col-span-2" : ""}`}
    >
      <p className="font-display text-display-xs text-ink-soft uppercase">{label}</p>
      <p className="mt-1.5 break-words font-body text-lg leading-snug text-ink">{value || "—"}</p>
    </div>
  );
}

function EmptyNote({ children }: { children: ReactNode }) {
  return (
    <p className="border-[3px] border-dashed border-line-strong bg-canvas/60 px-4 py-3 font-body text-lg text-ink-soft">
      {children}
    </p>
  );
}

export default function PdfInformationTool() {
  const queue = useFileQueue({ accept: ["pdf"], multiple: false, maxFiles: 1, maxSizeMb: 100 });
  const { state, start, reset } = useJob();
  const [report, setReport] = useState<InfoReport | null>(null);
  const [encrypted, setEncrypted] = useState(false);
  const [tab, setTab] = useState<Tab>("overview");
  const [textStats, setTextStats] = useState<TextStatsState>({ phase: "idle" });
  // Bumped whenever a new file is inspected so a late text run can't commit.
  const textRun = useRef(0);

  useHandoffFile(queue, queue.files.length > 0);

  const file = queue.files[0];

  const inspect = useCallback(
    (source: File) => {
      setReport(null);
      setEncrypted(false);
      setTab("overview");
      textRun.current += 1;
      setTextStats({ phase: "idle" });
      start(async ({ report: progress }) => {
        progress("Reading document…", 0.8);
        try {
          const lib = await import("pdf-lib");
          const { PDFDocument } = lib;
          const bytes = new Uint8Array(await source.arrayBuffer());
          const doc = await PDFDocument.load(bytes, { updateMetadata: false });
          const pages = doc.getPages();

          const pageEntries: PageInfo[] = pages.map((page) => {
            const { width, height } = page.getSize();
            return { width, height };
          });

          const groups = new Map<string, number>();
          for (const { width, height } of pageEntries) {
            const key = describePageSize(width, height);
            groups.set(key, (groups.get(key) ?? 0) + 1);
          }
          const sizes = [...groups.entries()]
            .map(([size, count]) => `${size}${count > 1 ? ` × ${count}` : ""}`)
            .join("; ");

          const fonts: FontInfo[] = [];
          for (let index = 0; index < pages.length; index++) {
            const names = pageFontNames(doc, lib, index);
            if (names.length > 0) fonts.push({ page: index + 1, fonts: names });
          }
          const uniqueFonts = [...new Set(fonts.flatMap((entry) => entry.fonts))].sort((a, b) =>
            a.localeCompare(b),
          );

          const attachments = collectAttachments(doc, lib);

          let created: Date | null = null;
          let modified: Date | null = null;
          try {
            created = doc.getCreationDate() ?? null;
            modified = doc.getModificationDate() ?? null;
          } catch {
            // Dates are optional — leave them blank.
          }

          const info: InfoReport = {
            fileName: source.name,
            fileSize: source.size,
            pageCount: pages.length,
            pageSizes: sizes,
            pages: pageEntries,
            fonts,
            uniqueFonts,
            attachments,
            title: doc.getTitle() ?? "",
            author: doc.getAuthor() ?? "",
            subject: doc.getSubject() ?? "",
            keywords: doc.getKeywords() ?? "",
            creator: doc.getCreator() ?? "",
            producer: doc.getProducer() ?? "",
            created: formatDate(created),
            modified: formatDate(modified),
          };
          setReport(info);
          return [];
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          if (/encrypt/i.test(message)) {
            setEncrypted(true);
            return [];
          }
          throw error;
        }
      }, "Reading document…");
    },
    [start],
  );

  useEffect(() => {
    if (file && state.phase === "idle") inspect(file);
    // Re-inspect whenever a new file lands while idle.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file]);

  // Text extraction is the expensive part, so it runs only when its tab opens.
  useEffect(() => {
    if (tab !== "text" || !report || !file || textStats.phase !== "idle") return;
    const run = ++textRun.current;
    setTextStats({ phase: "loading" });
    void (async () => {
      try {
        const stats = await extractTextStats(file);
        if (textRun.current === run) setTextStats({ phase: "done", stats });
      } catch (error) {
        if (textRun.current === run) {
          setTextStats({
            phase: "error",
            message: error instanceof Error ? error.message : String(error),
          });
        }
      }
    })();
  }, [tab, report, file, textStats.phase]);

  const totalArea = report
    ? report.pages.reduce((sum, page) => sum + page.width * page.height, 0)
    : 0;

  return (
    <ToolWidget>
      {state.phase === "running" ? (
        <div className="border-[3px] border-edge bg-card p-4 font-body text-lg text-ink-soft shadow-pixel">
          Reading document…
        </div>
      ) : state.phase === "error" ? (
        <div className="space-y-4">
          <div className="border-[3px] border-err bg-err-soft p-4 font-body text-lg text-ink shadow-pixel">
            {state.error}
          </div>
          <button
            className="font-body text-lg text-brand underline"
            onClick={() => {
              queue.clear();
              reset();
            }}
          >
            Try another file
          </button>
        </div>
      ) : encrypted ? (
        <div className="space-y-4">
          <div className="border-[3px] border-warn bg-warn-soft p-4 shadow-pixel">
            <p className="font-display text-display-xs text-warn uppercase">Password-protected</p>
            <p className="mt-2 font-body text-lg text-ink">
              “{file?.name}” is encrypted, so its details can&apos;t be read. Unlock it first — the
              unlocked copy can be inspected here.
            </p>
          </div>
          <Link href="/pdf-tools/unlock-pdf" className="inline-block font-body text-lg text-brand underline">
            Go to Unlock PDF →
          </Link>
        </div>
      ) : report ? (
        <div className="space-y-4">
          <SegmentedControl
            options={TABS}
            value={tab}
            onChange={setTab}
            ariaLabel="Inspection sections"
          />

          {tab === "overview" && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <InfoTile label="File" value={`${report.fileName} · ${formatBytes(report.fileSize)}`} wide />
              <InfoTile label="Pages" value={String(report.pageCount)} />
              <InfoTile label="Page sizes" value={report.pageSizes} />
              <InfoTile label="Title" value={report.title} />
              <InfoTile label="Author" value={report.author} />
              <InfoTile label="Subject" value={report.subject} wide />
              <InfoTile label="Keywords" value={report.keywords} />
              <InfoTile label="Created" value={report.created} />
              <InfoTile label="Modified" value={report.modified} />
              <InfoTile label="Created with" value={report.creator} />
              <InfoTile label="Producer" value={report.producer} />
            </div>
          )}

          {tab === "pages" && (
            <div className="overflow-x-auto border-[3px] border-edge bg-card shadow-pixel-sm">
              <table className="w-full border-collapse font-body text-lg text-ink">
                <caption className="sr-only">Page dimensions of {report.fileName}</caption>
                <thead>
                  <tr className="border-b-[3px] border-edge bg-canvas text-left font-display text-display-xs uppercase text-ink-soft">
                    <th scope="col" className="px-3 py-2">Page</th>
                    <th scope="col" className="px-3 py-2 text-right">Width (pt)</th>
                    <th scope="col" className="px-3 py-2 text-right">Height (pt)</th>
                    <th scope="col" className="px-3 py-2 text-right">Area (pt²)</th>
                  </tr>
                </thead>
                <tbody>
                  {report.pages.map((page, index) => (
                    <tr
                      key={index}
                      className="border-b-[3px] border-line odd:bg-card even:bg-canvas/60"
                    >
                      <th scope="row" className="px-3 py-2 text-left font-normal">{index + 1}</th>
                      <td className="px-3 py-2 text-right tabular-nums">{formatPt(page.width)}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{formatPt(page.height)}</td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {Math.round(page.width * page.height).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-[3px] border-edge bg-brand-soft font-medium">
                    <th scope="row" className="px-3 py-2 text-left">
                      Total · {report.pages.length} {report.pages.length === 1 ? "page" : "pages"}
                    </th>
                    <td colSpan={2} />
                    <td className="px-3 py-2 text-right tabular-nums">
                      {Math.round(totalArea).toLocaleString()} pt²
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}

          {tab === "fonts" && (
            <div className="space-y-3">
              {report.fonts.length === 0 ? (
                <EmptyNote>No fonts were found in this document&apos;s page resources.</EmptyNote>
              ) : (
                <>
                  <div className="flex flex-wrap gap-2" aria-label="Unique fonts">
                    {report.uniqueFonts.map((font) => (
                      <span
                        key={font}
                        className="border-[3px] border-edge bg-brand-soft px-2 py-1 font-body text-base text-ink"
                      >
                        {font}
                      </span>
                    ))}
                  </div>
                  <ul className="divide-y-[3px] divide-line overflow-hidden border-[3px] border-edge bg-card shadow-pixel-sm">
                    {report.fonts.map((entry) => (
                      <li
                        key={entry.page}
                        className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-4 py-2.5"
                      >
                        <span className="font-display text-display-xs uppercase text-ink-soft">
                          Page {entry.page}
                        </span>
                        <span className="min-w-0 break-words font-body text-lg text-ink">
                          {entry.fonts.join(", ")}
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          )}

          {tab === "attachments" && (
            <div className="space-y-3">
              {report.attachments.length === 0 ? (
                <EmptyNote>None — this document has no embedded files.</EmptyNote>
              ) : (
                <ul className="divide-y-[3px] divide-line overflow-hidden border-[3px] border-edge bg-card shadow-pixel-sm">
                  {report.attachments.map((name, index) => (
                    <li
                      key={`${name}-${index}`}
                      className="flex items-center gap-3 px-4 py-2.5 font-body text-lg text-ink"
                    >
                      <span className="border-[3px] border-edge bg-canvas px-1.5 font-display text-display-xs uppercase text-ink-soft">
                        File
                      </span>
                      <span className="min-w-0 break-all">{name}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {tab === "text" && (
            <div className="space-y-3">
              {textStats.phase === "loading" && (
                <p role="status" className="border-[3px] border-edge bg-brand-soft p-4 font-body text-lg text-ink shadow-pixel-sm">
                  Extracting text…
                </p>
              )}
              {textStats.phase === "error" && (
                <div className="border-[3px] border-warn bg-warn-soft p-4 font-body text-lg text-ink shadow-pixel-sm">
                  <p className="font-display text-display-xs text-warn uppercase">Text unavailable</p>
                  <p className="mt-1.5 break-words">{textStats.message}</p>
                </div>
              )}
              {textStats.phase === "done" && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <InfoTile label="Pages" value={String(textStats.stats.pageCount)} />
                  <InfoTile label="Words" value={textStats.stats.words.toLocaleString()} />
                  <InfoTile label="Characters" value={textStats.stats.characters.toLocaleString()} />
                </div>
              )}
              {textStats.phase === "done" && textStats.stats.words === 0 && (
                <EmptyNote>
                  No text layer found — this PDF is probably a scan and needs OCR.
                </EmptyNote>
              )}
            </div>
          )}

          <Link href="/pdf-tools/clean-pdf" className="inline-block font-body text-lg text-brand underline">
            Want these details gone? Clean the PDF →
          </Link>
          <button
            className="block font-body text-lg text-ink-soft underline"
            onClick={() => {
              queue.clear();
              setReport(null);
              reset();
            }}
          >
            Inspect another file
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <FileDropZone accept={["pdf"]} multiple={false} maxFiles={1} maxSizeMb={100} onFiles={queue.addFiles} existingCount={queue.files.length} />
          <FileList files={queue.files} onRemove={queue.removeAt} onUndo={queue.undoRemove} undoLabel={queue.lastRemoved} />
          <p className="text-sm text-ink-soft">
            The report appears instantly — nothing is uploaded anywhere.
          </p>
        </div>
      )}
    </ToolWidget>
  );
}
