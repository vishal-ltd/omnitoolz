"use client";

import { useState } from "react";
import { ToolWidget } from "@/components/tools/job-ui";
import { Button } from "@/components/ui/button";
import { Field, Select, TextArea } from "@/components/ui/form";
import { formatYaml, jsonToYaml, parseYamlToJson } from "@/lib/yaml-convert";

type Mode = "yaml-to-json" | "json-to-yaml" | "format-yaml";

const MODES: Array<{
  value: Mode;
  label: string;
  hint: string;
  inputLabel: string;
  placeholder: string;
}> = [
  {
    value: "yaml-to-json",
    label: "YAML → JSON",
    hint: "Parses YAML and pretty-prints JSON. Anchors and aliases resolve, block scalars stay strings.",
    inputLabel: "YAML input",
    placeholder: "name: Ada\nroles:\n  - admin\n  - editor\nactive: true",
  },
  {
    value: "json-to-yaml",
    label: "JSON → YAML",
    hint: "Parses JSON and emits YAML with 2-space indentation, keeping key order.",
    inputLabel: "JSON input",
    placeholder: '{"name": "Ada", "roles": ["admin", "editor"], "active": true}',
  },
  {
    value: "format-yaml",
    label: "Format YAML",
    hint: "Reindents YAML with 2 spaces. Key order, comments, anchors and block scalars are preserved.",
    inputLabel: "YAML input",
    placeholder: "name:   Ada\nroles:\n    - admin\n    - editor",
  },
];

/** JSON.stringify throws on cycles (recursive YAML anchors) and skips undefined. */
function toJsonText(value: unknown): string {
  try {
    const text = JSON.stringify(value, null, 2);
    return text === undefined ? String(value) : text;
  } catch {
    return String(value);
  }
}

export default function YamlTool() {
  const [mode, setMode] = useState<Mode>("yaml-to-json");
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");
  const [error, setError] = useState<string | null>(null);

  const info = MODES.find((entry) => entry.value === mode) ?? MODES[0];

  function run() {
    setError(null);
    setOutput("");
    if (!input.trim()) {
      setError(`Paste some ${mode === "json-to-yaml" ? "JSON" : "YAML"} first, then try again.`);
      return;
    }
    if (mode === "yaml-to-json") {
      const result = parseYamlToJson(input);
      if (result.error) {
        setError(result.error);
        return;
      }
      setOutput(toJsonText(result.value));
      return;
    }
    const result = mode === "json-to-yaml" ? jsonToYaml(input) : formatYaml(input);
    if (result.error) {
      setError(result.error);
      return;
    }
    setOutput(result.value);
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
    setOutput("");
    setError(null);
  }

  return (
    <ToolWidget>
      <div className="space-y-4">
        <Field label="Operation" hint={info.hint}>
          <Select
            value={mode}
            onChange={(event) => {
              setMode(event.target.value as Mode);
              setOutput("");
              setError(null);
            }}
            aria-label="YAML operation"
          >
            {MODES.map((entry) => (
              <option key={entry.value} value={entry.value}>
                {entry.label}
              </option>
            ))}
          </Select>
        </Field>

        <Field label={info.inputLabel}>
          <TextArea
            value={input}
            onChange={(event) => {
              setInput(event.target.value);
              setError(null);
            }}
            placeholder={info.placeholder}
            className="code-area min-h-44"
            spellCheck={false}
            aria-label="Input"
          />
        </Field>

        <div className="flex flex-wrap gap-2">
          <Button onClick={run}>Run</Button>
          <Button variant="secondary" onClick={copy} disabled={!output}>
            Copy result
          </Button>
          <Button variant="ghost" onClick={reset} disabled={!input && !output && !error}>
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
            placeholder="Converted output appears here…"
            className="code-area min-h-44 bg-canvas"
            spellCheck={false}
            aria-label="Output"
          />
        </Field>
      </div>
    </ToolWidget>
  );
}
