"use client";

import { useState } from "react";
import { OptionsPanel, ToolWidget } from "@/components/tools/job-ui";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, SegmentedControl, Select, TextArea } from "@/components/ui/form";
import { csvToJson, jsonToCsv, type CsvDelimiter } from "@/lib/csv";

type Direction = "csv-to-json" | "json-to-csv";

const DELIMITERS: Array<{ value: CsvDelimiter; label: string }> = [
  { value: ",", label: "Comma ( , )" },
  { value: ";", label: "Semicolon ( ; )" },
  { value: "\t", label: "Tab" },
  { value: "|", label: "Pipe ( | )" },
];

export default function CsvJsonTool() {
  const [direction, setDirection] = useState<Direction>("csv-to-json");
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const [delimiter, setDelimiter] = useState<CsvDelimiter>(",");
  const [header, setHeader] = useState(true);

  function convert() {
    setError(null);
    setSummary(null);
    if (!input.trim()) {
      setOutput("");
      return;
    }
    try {
      if (direction === "csv-to-json") {
        const json = csvToJson(input, { delimiter, header });
        const parsed: unknown = JSON.parse(json);
        const count = Array.isArray(parsed) ? parsed.length : 0;
        setOutput(json);
        setSummary(`${count.toLocaleString()} row${count === 1 ? "" : "s"} → JSON`);
      } else {
        const { csv, rows, columns } = jsonToCsv(input, delimiter);
        setOutput(csv);
        setSummary(
          `${rows.toLocaleString()} row${rows === 1 ? "" : "s"} · ${columns.toLocaleString()} column${columns === 1 ? "" : "s"} → CSV`,
        );
      }
    } catch (cause) {
      setOutput("");
      setError(
        cause instanceof SyntaxError
          ? `That isn't valid JSON: ${cause.message}`
          : "Couldn't convert this input — check the format and try again.",
      );
    }
  }

  async function copy() {
    if (!output) return;
    try {
      await navigator.clipboard.writeText(output);
    } catch {
      // Clipboard may be blocked — the output textarea remains selectable.
    }
  }

  function swap() {
    if (!output) return;
    setInput(output);
    setOutput("");
    setSummary(null);
    setError(null);
    setDirection((current) => (current === "csv-to-json" ? "json-to-csv" : "csv-to-json"));
  }

  return (
    <ToolWidget>
      <div className="space-y-4">
        <SegmentedControl<Direction>
          ariaLabel="Conversion direction"
          value={direction}
          onChange={(value) => {
            setDirection(value);
            setOutput("");
            setSummary(null);
            setError(null);
          }}
          options={[
            { value: "csv-to-json", label: "CSV → JSON" },
            { value: "json-to-csv", label: "JSON → CSV" },
          ]}
        />

        <Field label={direction === "csv-to-json" ? "CSV input" : "JSON input"}>
          <TextArea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder={
              direction === "csv-to-json"
                ? "name,role\nAda,Engineer\nLinus,Maintainer"
                : '[{ "name": "Ada", "role": "Engineer" }]'
            }
            className="code-area min-h-44"
            spellCheck={false}
            aria-label={direction === "csv-to-json" ? "CSV input" : "JSON input"}
          />
        </Field>

        <div className="flex flex-wrap gap-2">
          <Button onClick={convert}>Convert</Button>
          <Button variant="secondary" onClick={swap} disabled={!output}>
            Use result as input
          </Button>
          <Button variant="secondary" onClick={copy} disabled={!output}>
            Copy result
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              setInput("");
              setOutput("");
              setSummary(null);
              setError(null);
            }}
            disabled={!input && !output}
          >
            Clear
          </Button>
        </div>

        {error && (
          <p role="alert" className="border-[3px] border-err bg-err-soft px-4 py-2.5 font-body text-lg text-ink shadow-pixel-sm">
            {error}
          </p>
        )}
        {summary && (
          <p className="border-[3px] border-ok bg-ok-soft px-4 py-2.5 font-body text-lg text-ink shadow-pixel-sm">
            {summary}
          </p>
        )}

        <Field label="Output">
          <TextArea value={output} readOnly placeholder="Converted output appears here…" className="code-area min-h-44 bg-canvas" spellCheck={false} aria-label="Output" />
        </Field>

        <OptionsPanel title="Options">
          <Field label="CSV delimiter">
            <Select value={delimiter} onChange={(event) => setDelimiter(event.target.value as CsvDelimiter)} aria-label="CSV delimiter">
              {DELIMITERS.map((entry) => (
                <option key={entry.label} value={entry.value}>
                  {entry.label}
                </option>
              ))}
            </Select>
          </Field>
          <div className="flex items-end pb-2">
            <Checkbox
              checked={header}
              onChange={setHeader}
              label="First CSV row is a header (CSV → JSON)"
            />
          </div>
        </OptionsPanel>
      </div>
    </ToolWidget>
  );
}
