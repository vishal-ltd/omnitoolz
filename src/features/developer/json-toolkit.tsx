"use client";

import { useState } from "react";
import { ToolWidget } from "@/components/tools/job-ui";
import { Button } from "@/components/ui/button";
import { Field, Select, TextArea, TextInput } from "@/components/ui/form";
import {
  diffJson,
  escapeJson,
  evaluateJsonPath,
  extractJsonPath,
  flattenJson,
  generateMockData,
  jsonToTypescript,
  sortKeys,
  unescapeJson,
  unflattenJson,
  type JsonDiffEntry,
} from "@/lib/json-toolkit";

type Mode =
  | "sort"
  | "flatten"
  | "unflatten"
  | "escape"
  | "unescape"
  | "typescript"
  | "path"
  | "jsonpath"
  | "diff"
  | "mock";

const MODES: Array<{ value: Mode; label: string; hint: string }> = [
  { value: "sort", label: "Sort keys", hint: "Recursively alphabetize every object key." },
  { value: "flatten", label: "Flatten", hint: "Turn nested values into dot-path keys." },
  { value: "unflatten", label: "Unflatten", hint: "Rebuild the tree from dot-path keys." },
  { value: "escape", label: "Escape string", hint: "Escape text for embedding in JSON." },
  { value: "unescape", label: "Unescape string", hint: "Turn JSON escapes back into text." },
  { value: "typescript", label: "To TypeScript", hint: "Generate interfaces from a JSON sample." },
  { value: "path", label: "Extract path", hint: "Read a value at a dot/bracket path." },
  {
    value: "jsonpath",
    label: "JSON Path",
    hint: 'Query with $.a.b, $["key"], [0] and [*] wildcards.',
  },
  {
    value: "diff",
    label: "JSON Diff",
    hint: "Compare two documents and list added, removed and changed paths.",
  },
  {
    value: "mock",
    label: "Mock Data",
    hint: "Generate rows of fake data from a sample object's field types.",
  },
];

function diffLine(entry: JsonDiffEntry): string {
  const before = entry.before === undefined ? "" : JSON.stringify(entry.before);
  const after = entry.after === undefined ? "" : JSON.stringify(entry.after);
  if (entry.kind === "added") return `+ ${entry.path} = ${after}`;
  if (entry.kind === "removed") return `- ${entry.path} = ${before}`;
  return `~ ${entry.path}: ${before} → ${after}`;
}

export default function JsonToolkitTool() {
  const [mode, setMode] = useState<Mode>("sort");
  const [input, setInput] = useState("");
  const [secondInput, setSecondInput] = useState("");
  const [path, setPath] = useState("a.b[0].c");
  const [jsonPath, setJsonPath] = useState("$.items[*].name");
  const [mockRows, setMockRows] = useState("5");
  const [mockSeed, setMockSeed] = useState("1");
  const [mockFormat, setMockFormat] = useState<"json" | "csv">("json");
  const [output, setOutput] = useState("");
  const [error, setError] = useState<string | null>(null);

  const info = MODES.find((entry) => entry.value === mode) ?? MODES[0];

  function run() {
    setError(null);
    setOutput("");
    if (!input.trim()) return;
    try {
      if (mode === "escape") {
        setOutput(escapeJson(input));
        return;
      }
      if (mode === "unescape") {
        setOutput(unescapeJson(input));
        return;
      }
      const parsed: unknown = JSON.parse(input);
      switch (mode) {
        case "sort":
          setOutput(JSON.stringify(sortKeys(parsed), null, 2));
          break;
        case "flatten":
          setOutput(JSON.stringify(flattenJson(parsed), null, 2));
          break;
        case "unflatten":
          setOutput(JSON.stringify(unflattenJson(parsed as Record<string, unknown>), null, 2));
          break;
        case "typescript":
          setOutput(jsonToTypescript(parsed));
          break;
        case "path": {
          const value = extractJsonPath(parsed, path);
          setOutput(
            value === undefined ? "undefined (path not found)" : JSON.stringify(value, null, 2),
          );
          break;
        }
        case "jsonpath": {
          const matches = evaluateJsonPath(parsed, jsonPath);
          setOutput(
            matches.length === 0
              ? "No matches."
              : JSON.stringify(matches.length === 1 ? matches[0] : matches, null, 2),
          );
          break;
        }
        case "diff": {
          if (!secondInput.trim()) {
            throw new Error("Paste the second JSON document to compare.");
          }
          let after: unknown;
          try {
            after = JSON.parse(secondInput);
          } catch {
            throw new Error("The second document isn't valid JSON.");
          }
          const entries = diffJson(parsed, after);
          setOutput(entries.length === 0 ? "No differences." : entries.map(diffLine).join("\n"));
          break;
        }
        case "mock": {
          const rows = Math.max(1, Math.min(200, Math.floor(Number(mockRows) || 5)));
          const seed = Math.floor(Number(mockSeed) || 1);
          setOutput(generateMockData(parsed, { rows, seed, format: mockFormat }));
          break;
        }
      }
    } catch (cause) {
      setError(
        cause instanceof SyntaxError
          ? `That isn't valid JSON: ${cause.message}`
          : cause instanceof Error
            ? cause.message
            : "Couldn't process this input.",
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

  function reset() {
    setInput("");
    setSecondInput("");
    setOutput("");
    setError(null);
  }

  return (
    <ToolWidget>
      <div className="space-y-4">
        <Field label="Operation">
          <Select
            value={mode}
            onChange={(event) => {
              setMode(event.target.value as Mode);
              setOutput("");
              setError(null);
            }}
            aria-label="JSON operation"
          >
            {MODES.map((entry) => (
              <option key={entry.value} value={entry.value}>
                {entry.label}
              </option>
            ))}
          </Select>
        </Field>
        <p className="-mt-2 font-body text-lg text-ink-soft">{info.hint}</p>

        {mode === "path" && (
          <Field label="Path" hint="e.g. user.roles[0] or user.roles.0">
            <TextInput
              value={path}
              onChange={(event) => setPath(event.target.value)}
              placeholder="a.b[0].c"
              aria-label="JSON path"
            />
          </Field>
        )}

        {mode === "jsonpath" && (
          <Field label="JSON Path" hint='Must start with $. Supports $.a.b, ["key"], [0] and [*].'>
            <TextInput
              value={jsonPath}
              onChange={(event) => setJsonPath(event.target.value)}
              placeholder="$.items[*].name"
              className="code-area"
              aria-label="JSON Path query"
            />
          </Field>
        )}

        {mode === "mock" && (
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Rows" hint="1–200">
              <TextInput
                type="number"
                min={1}
                max={200}
                value={mockRows}
                onChange={(event) => setMockRows(event.target.value)}
                aria-label="Mock rows"
              />
            </Field>
            <Field label="Seed" hint="Same seed, same data">
              <TextInput
                type="number"
                value={mockSeed}
                onChange={(event) => setMockSeed(event.target.value)}
                aria-label="Mock seed"
              />
            </Field>
            <Field label="Format">
              <Select
                value={mockFormat}
                onChange={(event) => setMockFormat(event.target.value as "json" | "csv")}
                aria-label="Mock output format"
              >
                <option value="json">JSON</option>
                <option value="csv">CSV</option>
              </Select>
            </Field>
          </div>
        )}

        <Field
          label={
            mode === "escape" || mode === "unescape"
              ? "Text"
              : mode === "diff"
                ? "JSON before"
                : mode === "mock"
                  ? "Sample JSON"
                  : "JSON input"
          }
        >
          <TextArea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder={
              mode === "escape" || mode === "unescape"
                ? 'He said "hi"\\nand left'
                : mode === "mock"
                  ? '{"id": 1, "name": "Ada", "email": "ada@example.com", "active": true}'
                  : '{"b": 1, "a": {"d": 2, "c": 3}}'
            }
            className="code-area min-h-40"
            spellCheck={false}
            aria-label="Input"
          />
        </Field>

        {mode === "diff" && (
          <Field label="JSON after">
            <TextArea
              value={secondInput}
              onChange={(event) => setSecondInput(event.target.value)}
              placeholder='{"b": 1, "a": {"d": 2, "c": 4}}'
              className="code-area min-h-40"
              spellCheck={false}
              aria-label="Second JSON document"
            />
          </Field>
        )}

        <div className="flex flex-wrap gap-2">
          <Button onClick={run}>Run</Button>
          <Button variant="secondary" onClick={copy} disabled={!output}>
            Copy result
          </Button>
          <Button
            variant="ghost"
            onClick={reset}
            disabled={!input && !secondInput && !output}
          >
            Clear
          </Button>
        </div>

        {error && (
          <p
            role="alert"
            className="border-[3px] border-err bg-err-soft px-4 py-2.5 font-body text-lg text-ink shadow-pixel-sm"
          >
            {error}
          </p>
        )}

        <Field label="Output">
          <TextArea
            value={output}
            readOnly
            placeholder="Result appears here…"
            className="code-area min-h-40 bg-canvas"
            spellCheck={false}
            aria-label="Output"
          />
        </Field>
      </div>
    </ToolWidget>
  );
}
