"use client";

import { useMemo, useState } from "react";
import { OptionsPanel, ToolWidget } from "@/components/tools/job-ui";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, TextArea } from "@/components/ui/form";
import { CLEAN_DEFAULTS, cleanText, type CleanOptions } from "@/lib/text-clean";

const OPTIONS: Array<{ key: keyof CleanOptions; label: string }> = [
  { key: "trimLines", label: "Trim spaces at the start and end of each line" },
  { key: "collapseSpaces", label: "Collapse repeated spaces into one" },
  { key: "removeBlankLines", label: "Remove empty lines" },
  { key: "joinLines", label: "Join lines into one paragraph" },
  { key: "normalizePunctuation", label: "Normalize smart quotes, dashes and ellipses" },
  { key: "stripInvisible", label: "Strip zero-width and invisible characters" },
  { key: "tabsToSpaces", label: "Convert tabs to spaces" },
];

export default function TextCleanupTool() {
  const [input, setInput] = useState("");
  const [options, setOptions] = useState<CleanOptions>(CLEAN_DEFAULTS);

  const output = useMemo(() => cleanText(input, options), [input, options]);
  const removed = input.length - output.length;

  async function copy() {
    if (!output) return;
    try {
      await navigator.clipboard.writeText(output);
    } catch {
      // Clipboard may be blocked — the output textarea remains selectable.
    }
  }

  return (
    <ToolWidget>
      <div className="space-y-4">
        <Field label="Input">
          <TextArea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder={"Paste messy text here…\n\n  extra   spaces, blank lines, smart “quotes”  "}
            className="min-h-44"
          />
        </Field>

        <OptionsPanel title="Cleanup options">
          {OPTIONS.map((option) => (
            <Checkbox
              key={option.key}
              checked={options[option.key]}
              onChange={(checked) => setOptions((current) => ({ ...current, [option.key]: checked }))}
              label={option.label}
            />
          ))}
          <div className="flex items-end pb-1">
            <Button variant="ghost" size="sm" onClick={() => setOptions(CLEAN_DEFAULTS)}>
              Reset to defaults
            </Button>
          </div>
        </OptionsPanel>

        {input.length > 0 && (
          <p
            role="status"
            className="border-[3px] border-edge bg-brand-soft px-4 py-2.5 font-body text-lg text-ink shadow-pixel-sm"
          >
            {input.length.toLocaleString()} → {output.length.toLocaleString()} characters
            {removed > 0 && ` · ${removed.toLocaleString()} removed`} ·{" "}
            {output === "" ? 0 : output.split("\n").length} line{output.split("\n").length === 1 ? "" : "s"}
          </p>
        )}

        <Field label="Cleaned output">
          <TextArea value={output} readOnly placeholder="Cleaned text appears here…" className="min-h-44 bg-canvas" aria-label="Cleaned output" />
        </Field>

        <div className="flex gap-3">
          <Button onClick={copy} disabled={!output}>
            Copy cleaned text
          </Button>
          <Button variant="secondary" onClick={() => setInput("")} disabled={!input}>
            Clear
          </Button>
        </div>
      </div>
    </ToolWidget>
  );
}
