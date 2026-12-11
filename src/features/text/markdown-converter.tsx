"use client";

import { useMemo, useState } from "react";
import { ToolWidget } from "@/components/tools/job-ui";
import { Button } from "@/components/ui/button";
import { Field, SegmentedControl, TextArea } from "@/components/ui/form";
import {
  extractMarkdownLinks,
  htmlToMarkdown,
  markdownToc,
  markdownToHtml,
} from "@/lib/markdown-convert";

type Mode = "md-to-html" | "html-to-md" | "toc" | "links";

const MODES: Array<{ value: Mode; label: string }> = [
  { value: "md-to-html", label: "MD → HTML" },
  { value: "html-to-md", label: "HTML → MD" },
  { value: "toc", label: "Table of contents" },
  { value: "links", label: "Links" },
];

const INPUT_LABELS: Record<Mode, string> = {
  "md-to-html": "Markdown",
  "html-to-md": "HTML",
  toc: "Markdown",
  links: "Markdown",
};

const INPUT_PLACEHOLDERS: Record<Mode, string> = {
  "md-to-html": "# Hello\n\nSome **bold** text, `code` and a [link](https://example.com).",
  "html-to-md": '<h1>Hello</h1>\n<p>Some <strong>bold</strong> text.</p>',
  toc: "# Title\n\n## Section one\n\n## Section two",
  links: "[Docs](https://example.com) and ![Logo](/logo.png)",
};

const STATUS_CLASSES =
  "border-[3px] border-edge bg-brand-soft px-4 py-2.5 font-body text-lg text-ink shadow-pixel-sm";
const BADGE_CLASSES =
  "border-[3px] border-edge bg-brand-soft px-1.5 font-display text-display-xs uppercase text-brand";
const LIST_ITEM_CLASSES =
  "border-[3px] border-edge bg-canvas px-3 py-2 shadow-pixel-sm";

export default function MarkdownConverterTool() {
  const [mode, setMode] = useState<Mode>("md-to-html");
  const [input, setInput] = useState("");
  const [copied, setCopied] = useState<Mode | null>(null);

  const html = useMemo(() => markdownToHtml(input), [input]);
  const markdown = useMemo(() => htmlToMarkdown(input), [input]);
  const toc = useMemo(() => markdownToc(input), [input]);
  const links = useMemo(() => extractMarkdownLinks(input), [input]);

  const tocText = useMemo(
    () =>
      toc
        .map((entry) => `${"  ".repeat(entry.level - 1)}- [${entry.text}](#${entry.anchor})`)
        .join("\n"),
    [toc],
  );

  const linksText = useMemo(
    () => links.map((link) => `${link.isImage ? "!" : ""}[${link.text}](${link.url})`).join("\n"),
    [links],
  );

  const output = mode === "md-to-html" ? html : mode === "html-to-md" ? markdown : "";

  async function copy(value: string, key: Mode) {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      window.setTimeout(() => setCopied((current) => (current === key ? null : current)), 1500);
    } catch {
      // Clipboard may be blocked; the text stays selectable.
    }
  }

  const countLabel =
    mode === "toc"
      ? `${toc.length.toLocaleString()} heading${toc.length === 1 ? "" : "s"}`
      : `${links.length.toLocaleString()} link${links.length === 1 ? "" : "s"}`;

  return (
    <ToolWidget>
      <div className="space-y-4">
        <SegmentedControl
          options={MODES}
          value={mode}
          onChange={setMode}
          ariaLabel="Conversion mode"
        />

        <Field label={INPUT_LABELS[mode]}>
          <TextArea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder={INPUT_PLACEHOLDERS[mode]}
            className="min-h-44"
            aria-label={`${INPUT_LABELS[mode]} input`}
          />
        </Field>

        {(mode === "md-to-html" || mode === "html-to-md") && (
          <>
            <Field label={mode === "md-to-html" ? "HTML output" : "Markdown output"}>
              <TextArea
                value={output}
                readOnly
                placeholder="Converted output appears here…"
                className="min-h-44 bg-canvas"
                aria-label="Converted output"
              />
            </Field>
            <div className="flex flex-wrap gap-3">
              <Button onClick={() => copy(output, mode)} disabled={!output}>
                {copied === mode ? "Copied" : "Copy output"}
              </Button>
              <Button variant="secondary" onClick={() => setInput("")} disabled={!input}>
                Clear
              </Button>
            </div>
          </>
        )}

        {mode === "toc" && (
          <section aria-label="Table of contents" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p role="status" className={STATUS_CLASSES}>
                {countLabel}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => copy(tocText, "toc")}
                  disabled={toc.length === 0}
                >
                  {copied === "toc" ? "Copied" : "Copy all"}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setInput("")} disabled={!input}>
                  Clear
                </Button>
              </div>
            </div>

            {toc.length > 0 ? (
              <ul aria-label="Extracted headings" className="space-y-2">
                {toc.map((entry) => (
                  <li key={entry.anchor} className={`${LIST_ITEM_CLASSES} flex flex-wrap items-center gap-2`}>
                    <span className={BADGE_CLASSES}>H{entry.level}</span>
                    <span className="min-w-0 break-words font-body text-lg text-ink">
                      {entry.text}
                    </span>
                    <code className="ml-auto break-all font-mono text-sm text-ink-soft">
                      #{entry.anchor}
                    </code>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-soft">
                {input.trim()
                  ? "No headings found in this Markdown."
                  : "Paste Markdown above to build a table of contents."}
              </p>
            )}
          </section>
        )}

        {mode === "links" && (
          <section aria-label="Extracted links" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p role="status" className={STATUS_CLASSES}>
                {countLabel}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => copy(linksText, "links")}
                  disabled={links.length === 0}
                >
                  {copied === "links" ? "Copied" : "Copy all"}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setInput("")} disabled={!input}>
                  Clear
                </Button>
              </div>
            </div>

            {links.length > 0 ? (
              <ul aria-label="Extracted links" className="space-y-2">
                {links.map((link) => (
                  <li key={link.url} className={`${LIST_ITEM_CLASSES} space-y-1`}>
                    <div className="flex flex-wrap items-center gap-2">
                      {link.isImage && <span className={BADGE_CLASSES}>Image</span>}
                      <span className="min-w-0 break-words font-body text-lg text-ink">
                        {link.text || "(no text)"}
                      </span>
                    </div>
                    <code className="block break-all font-mono text-sm text-ink-soft">
                      {link.url}
                    </code>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-soft">
                {input.trim()
                  ? "No links found in this Markdown."
                  : "Paste Markdown above to list its links."}
              </p>
            )}
          </section>
        )}
      </div>
    </ToolWidget>
  );
}
