"use client";

import { useMemo, useState } from "react";
import { OptionsPanel, ToolWidget } from "@/components/tools/job-ui";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Select, TextArea } from "@/components/ui/form";
import { LINE_DEFAULTS, processLines, type LineAction, type LineOptions } from "@/lib/line-tools";

const ACTIONS: Array<{ value: LineAction; label: string }> = [
  { value: "none", label: "Keep order" },
  { value: "sort-asc", label: "Sort A → Z" },
  { value: "sort-desc", label: "Sort Z → A" },
  { value: "sort-length", label: "Sort by length" },
  { value: "shuffle", label: "Shuffle" },
  { value: "reverse", label: "Reverse" },
];

export default function LineToolsTool() {
  const [input, setInput] = useState("");
  const [options, setOptions] = useState<LineOptions>(LINE_DEFAULTS);

  // Shuffle only re-runs when the input or options change, not on every render.
  const output = useMemo(() => processLines(input, options), [input, options]);
  const lineCount = output === "" ? 0 : output.split("\n").length;

  function patch(next: Partial<LineOptions>) {
    setOptions((current) => ({ ...current, ...next }));
  }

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
            placeholder={"Paste lines here…\nbanana\napple\ncherry"}
            className="min-h-44"
          />
        </Field>

        <OptionsPanel title="Line operations">
          <Field label="Order">
            <Select
              value={options.action}
              onChange={(event) => patch({ action: event.target.value as LineAction })}
              aria-label="Line order"
            >
              {ACTIONS.map((action) => (
                <option key={action.value} value={action.value}>
                  {action.label}
                </option>
              ))}
            </Select>
          </Field>
          <div className="flex flex-col gap-2 sm:col-span-2 sm:flex-row sm:flex-wrap sm:gap-x-6">
            <Checkbox checked={options.unique} onChange={(unique) => patch({ unique })} label="Remove duplicates" />
            <Checkbox checked={options.removeEmpty} onChange={(removeEmpty) => patch({ removeEmpty })} label="Remove empty lines" />
            <Checkbox checked={options.trim} onChange={(trim) => patch({ trim })} label="Trim whitespace" />
            <Checkbox checked={options.numberLines} onChange={(numberLines) => patch({ numberLines })} label="Number lines" />
          </div>
          <div className="sm:col-span-2">
            <Button variant="ghost" size="sm" onClick={() => setOptions(LINE_DEFAULTS)}>
              Reset options
            </Button>
          </div>
        </OptionsPanel>

        {input.length > 0 && (
          <p
            role="status"
            className="border-[3px] border-edge bg-brand-soft px-4 py-2.5 font-body text-lg text-ink shadow-pixel-sm"
          >
            {lineCount.toLocaleString()} line{lineCount === 1 ? "" : "s"} out ·{" "}
            {output.length.toLocaleString()} characters
          </p>
        )}

        <Field label="Output">
          <TextArea value={output} readOnly placeholder="Processed lines appear here…" className="min-h-44 bg-canvas" aria-label="Output" />
        </Field>

        <div className="flex gap-3">
          <Button onClick={copy} disabled={!output}>
            Copy result
          </Button>
          <Button variant="secondary" onClick={() => setInput("")} disabled={!input}>
            Clear
          </Button>
        </div>
      </div>
    </ToolWidget>
  );
}
