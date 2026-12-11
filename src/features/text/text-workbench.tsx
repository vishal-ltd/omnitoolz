"use client";

import { useMemo, useState } from "react";
import { ToolWidget } from "@/components/tools/job-ui";
import { Button } from "@/components/ui/button";
import {
  Checkbox,
  Field,
  FieldGroup,
  SegmentedControl,
  Select,
  TextArea,
  TextInput,
} from "@/components/ui/form";
import {
  analyzeTextDetailed,
  duplicateLines,
  duplicateWords,
  escapeRegExp,
  extractMatches,
  findReplace,
  slugify,
  type ExtractKind,
} from "@/lib/text-workbench";
import { minutesLabel } from "@/lib/utils";

type Mode = "extract" | "replace" | "duplicates" | "analyze" | "slug" | "regex";

const MODES: Array<{ value: Mode; label: string }> = [
  { value: "extract", label: "Extract" },
  { value: "replace", label: "Find & replace" },
  { value: "duplicates", label: "Duplicates" },
  { value: "analyze", label: "Analyze" },
  { value: "slug", label: "Slug" },
  { value: "regex", label: "Regex escape" },
];

const EXTRACT_KINDS: Array<{ value: ExtractKind; label: string }> = [
  { value: "emails", label: "Emails" },
  { value: "urls", label: "URLs" },
  { value: "numbers", label: "Numbers" },
  { value: "phones", label: "Phone numbers" },
  { value: "hashtags", label: "Hashtags" },
  { value: "mentions", label: "Mentions" },
  { value: "dates", label: "Dates" },
];

const STATUS_CLASSES =
  "border-[3px] border-edge bg-brand-soft px-4 py-2.5 font-body text-lg text-ink shadow-pixel-sm";
const CARD_CLASSES = "border-[3px] border-edge bg-canvas px-4 py-3 shadow-pixel-sm";

export default function TextWorkbenchTool() {
  const [mode, setMode] = useState<Mode>("extract");
  const [input, setInput] = useState("");
  const [kind, setKind] = useState<ExtractKind>("emails");
  const [find, setFind] = useState("");
  const [replacement, setReplacement] = useState("");
  const [regex, setRegex] = useState(false);
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [separator, setSeparator] = useState("-");
  const [copied, setCopied] = useState<string | null>(null);

  const matches = useMemo(() => extractMatches(input, kind), [input, kind]);
  const slug = useMemo(() => slugify(input, separator), [input, separator]);
  const escaped = useMemo(() => escapeRegExp(input), [input]);

  const replaceState = useMemo(() => {
    try {
      return {
        ...findReplace(input, find, replacement, { regex, caseSensitive }),
        error: null as string | null,
      };
    } catch (error) {
      return {
        result: input,
        count: 0,
        error: error instanceof Error ? error.message : "The pattern could not be applied.",
      };
    }
  }, [input, find, replacement, regex, caseSensitive]);

  const duplicatedLines = useMemo(() => duplicateLines(input), [input]);
  const duplicatedWords = useMemo(() => duplicateWords(input), [input]);
  const stats = useMemo(() => analyzeTextDetailed(input), [input]);

  const statCards = [
    { label: "Characters", value: stats.characters.toLocaleString() },
    { label: "Words", value: stats.words.toLocaleString() },
    { label: "Sentences", value: stats.sentences.toLocaleString() },
    { label: "Paragraphs", value: stats.paragraphs.toLocaleString() },
    { label: "Lines", value: stats.lines.toLocaleString() },
    { label: "Unique words", value: stats.uniqueWords.toLocaleString() },
  ];

  async function copy(value: string, key: string) {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      window.setTimeout(() => setCopied((current) => (current === key ? null : current)), 1500);
    } catch {
      // Clipboard may be blocked; the text stays selectable in the fields.
    }
  }

  return (
    <ToolWidget>
      <div className="space-y-4">
        <SegmentedControl
          options={MODES}
          value={mode}
          onChange={setMode}
          ariaLabel="Workbench mode"
        />

        <Field label="Text">
          <TextArea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Paste or type text here…"
            className="min-h-44"
          />
        </Field>

        {mode === "extract" && (
          <section aria-label="Extract matches" className="space-y-4">
            <Field label="Extract">
              <Select
                value={kind}
                onChange={(event) => setKind(event.target.value as ExtractKind)}
              >
                {EXTRACT_KINDS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </Field>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p role="status" className={STATUS_CLASSES}>
                {matches.length.toLocaleString()} match{matches.length === 1 ? "" : "es"}
              </p>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => copy(matches.join("\n"), "extract")}
                disabled={matches.length === 0}
              >
                {copied === "extract" ? "Copied" : "Copy all"}
              </Button>
            </div>

            {matches.length > 0 ? (
              <ul aria-label="Extracted matches" className="flex flex-wrap gap-2">
                {matches.map((match) => (
                  <li
                    key={match}
                    className="max-w-full break-all border-[3px] border-edge bg-brand-soft px-2.5 py-1 font-body text-base text-brand shadow-pixel-sm"
                  >
                    {match}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-soft">
                {input.trim()
                  ? "No matches found in this text."
                  : "Paste text above to start extracting."}
              </p>
            )}
          </section>
        )}

        {mode === "replace" && (
          <section aria-label="Find and replace" className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Find">
                <TextInput
                  value={find}
                  onChange={(event) => setFind(event.target.value)}
                  placeholder="Text or pattern…"
                />
              </Field>
              <Field label="Replace with">
                <TextInput
                  value={replacement}
                  onChange={(event) => setReplacement(event.target.value)}
                  placeholder="Replacement…"
                />
              </Field>
            </div>

            <FieldGroup label="Options">
              <div className="flex flex-col gap-2 sm:flex-row sm:gap-6">
                <Checkbox
                  checked={regex}
                  onChange={setRegex}
                  label="Regular expression"
                />
                <Checkbox
                  checked={caseSensitive}
                  onChange={setCaseSensitive}
                  label="Case sensitive"
                />
              </div>
            </FieldGroup>

            {replaceState.error ? (
              <p
                role="alert"
                className="border-[3px] border-err bg-err-soft p-3 font-body text-base text-ink shadow-pixel-sm"
              >
                {replaceState.error}
              </p>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p role="status" className={STATUS_CLASSES}>
                    {replaceState.count.toLocaleString()} replacement
                    {replaceState.count === 1 ? "" : "s"}
                  </p>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => copy(replaceState.result, "replace")}
                    disabled={!input || !find}
                  >
                    {copied === "replace" ? "Copied" : "Copy result"}
                  </Button>
                </div>

                <Field label="Preview">
                  <TextArea
                    value={replaceState.result}
                    readOnly
                    placeholder="The replaced text appears here…"
                    className="min-h-40 bg-canvas"
                    aria-label="Replace preview"
                  />
                </Field>
              </>
            )}
          </section>
        )}

        {mode === "duplicates" && (
          <div className="grid gap-4 lg:grid-cols-2">
            <DuplicateTable
              title="Duplicate lines"
              caption="Lines that appear more than once, most frequent first"
              empty="No duplicate lines."
              rows={duplicatedLines.map((entry) => ({
                key: entry.line,
                label: entry.line,
                count: entry.count,
              }))}
            />
            <DuplicateTable
              title="Duplicate words"
              caption="Words that appear more than once (case-insensitive), most frequent first"
              empty="No duplicate words."
              rows={duplicatedWords.map((entry) => ({
                key: entry.word,
                label: entry.word,
                count: entry.count,
              }))}
            />
          </div>
        )}

        {mode === "analyze" && (
          <div className="space-y-4">
            <div
              role="status"
              aria-live="polite"
              aria-label="Text statistics"
              className="grid grid-cols-2 gap-[3px] border-[3px] border-edge bg-line p-[3px] shadow-pixel-sm sm:grid-cols-3"
            >
              {statCards.map((card) => (
                <div key={card.label} className="bg-canvas px-3 py-3 text-center">
                  <p className="font-body text-2xl text-ink tabular-nums">{card.value}</p>
                  <p className="mt-1 font-display text-display-xs tracking-wide text-ink-soft uppercase">
                    {card.label}
                  </p>
                </div>
              ))}
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className={CARD_CLASSES}>
                <p className="font-display text-display-xs tracking-wide text-ink-soft uppercase">
                  Longest word
                </p>
                <p className="mt-1 break-all font-body text-2xl text-ink">
                  {stats.longestWord || "—"}
                </p>
              </div>
              <div className={CARD_CLASSES}>
                <p className="font-display text-display-xs tracking-wide text-ink-soft uppercase">
                  Reading time
                </p>
                <p className="mt-1 font-body text-2xl text-ink">
                  {minutesLabel(stats.readingMinutes)}
                </p>
                <p className="font-body text-sm text-ink-soft">at 200 words per minute</p>
              </div>
              <div className={CARD_CLASSES}>
                <p className="font-display text-display-xs tracking-wide text-ink-soft uppercase">
                  Speaking time
                </p>
                <p className="mt-1 font-body text-2xl text-ink">
                  {minutesLabel(stats.speakingMinutes)}
                </p>
                <p className="font-body text-sm text-ink-soft">at 130 words per minute</p>
              </div>
            </div>
          </div>
        )}

        {mode === "slug" && (
          <section aria-label="Slug generator" className="space-y-4">
            <Field label="Separator" hint="Placed between words: - _ . or even a space">
              <TextInput
                value={separator}
                onChange={(event) => setSeparator(event.target.value)}
                maxLength={3}
                placeholder="-"
                aria-label="Slug separator"
              />
            </Field>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p role="status" className={STATUS_CLASSES}>
                {slug || "Nothing to slugify yet"}
              </p>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => copy(slug, "slug")}
                disabled={!slug}
              >
                {copied === "slug" ? "Copied" : "Copy slug"}
              </Button>
            </div>

            <Field label="Preview">
              <TextArea
                value={slug}
                readOnly
                placeholder="your-slug-appears-here"
                className="min-h-20 bg-canvas"
                aria-label="Slug preview"
              />
            </Field>
          </section>
        )}

        {mode === "regex" && (
          <section aria-label="Regex escape" className="space-y-4">
            <p className="text-sm text-ink-soft">
              Escapes every regular-expression metacharacter so the text matches literally.
            </p>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p role="status" className={STATUS_CLASSES}>
                {escaped ? "Ready to paste into a RegExp" : "Paste text above to escape it"}
              </p>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => copy(escaped, "regex")}
                disabled={!escaped}
              >
                {copied === "regex" ? "Copied" : "Copy escaped"}
              </Button>
            </div>

            <Field label="Escaped pattern">
              <TextArea
                value={escaped}
                readOnly
                placeholder="Escaped text appears here…"
                className="min-h-40 bg-canvas"
                aria-label="Escaped regex"
              />
            </Field>
          </section>
        )}
      </div>
    </ToolWidget>
  );
}

function DuplicateTable({
  title,
  caption,
  empty,
  rows,
}: {
  title: string;
  caption: string;
  empty: string;
  rows: Array<{ key: string; label: string; count: number }>;
}) {
  return (
    <section className="border-[3px] border-edge bg-canvas/60 p-4">
      <h3 className="font-display text-display-xs tracking-wide text-ink-soft uppercase">
        {title}
      </h3>
      {rows.length === 0 ? (
        <p className="mt-2 text-sm text-ink-soft">{empty}</p>
      ) : (
        <div className="mt-2 max-h-80 overflow-auto">
          <table className="w-full border-collapse text-left">
            <caption className="sr-only">{caption}</caption>
            <thead>
              <tr className="border-b-[3px] border-edge">
                <th
                  scope="col"
                  className="py-1.5 pr-3 font-display text-display-xs uppercase text-ink-soft"
                >
                  Value
                </th>
                <th
                  scope="col"
                  className="py-1.5 text-right font-display text-display-xs uppercase text-ink-soft"
                >
                  Count
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.key} className="border-b border-line">
                  <td className="break-all py-1.5 pr-3 font-body text-base text-ink">
                    {row.label}
                  </td>
                  <td className="py-1.5 text-right font-body text-base text-ink tabular-nums">
                    {row.count}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
