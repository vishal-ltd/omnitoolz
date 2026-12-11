"use client";

import { useMemo, useState } from "react";
import { OptionsPanel, ToolWidget } from "@/components/tools/job-ui";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, SegmentedControl, TextArea } from "@/components/ui/form";

type Mode = "encode" | "decode";

interface UrlResult {
  output: string;
  error: string | null;
}

function convert(input: string, mode: Mode, keepStructure: boolean): UrlResult {
  if (!input) return { output: "", error: null };
  try {
    if (mode === "encode") {
      return { output: keepStructure ? encodeURI(input) : encodeURIComponent(input), error: null };
    }
    return { output: decodeURIComponent(input), error: null };
  } catch {
    return {
      output: "",
      error:
        mode === "decode"
          ? "That isn't valid percent-encoded text (look for a stray % or broken %XX sequence)."
          : "Couldn't encode this text — it may contain an unpaired surrogate character.",
    };
  }
}

export default function UrlEncoderTool() {
  const [mode, setMode] = useState<Mode>("encode");
  const [input, setInput] = useState("");
  const [keepStructure, setKeepStructure] = useState(false);

  const { output, error } = useMemo(
    () => convert(input, mode, keepStructure),
    [input, mode, keepStructure],
  );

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
        <SegmentedControl<Mode>
          ariaLabel="URL mode"
          value={mode}
          onChange={setMode}
          options={[
            { value: "encode", label: "Encode" },
            { value: "decode", label: "Decode" },
          ]}
        />

        <Field label={mode === "encode" ? "Text or URL" : "Percent-encoded text"}>
          <TextArea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder={
              mode === "encode"
                ? "hello world & friends / café"
                : "hello%20world%20%26%20friends%20%2F%20caf%C3%A9"
            }
            className="code-area min-h-40"
            spellCheck={false}
          />
        </Field>

        {error && (
          <p role="alert" className="border-[3px] border-err bg-err-soft px-4 py-2.5 font-body text-lg text-ink shadow-pixel-sm">
            {error}
          </p>
        )}

        <Field label="Result">
          <TextArea value={output} readOnly placeholder="—" className="code-area min-h-40 bg-canvas" spellCheck={false} aria-label="Result" />
        </Field>

        <OptionsPanel title="Options">
          <div className="sm:col-span-2">
            <Checkbox
              checked={keepStructure}
              onChange={setKeepStructure}
              disabled={mode === "decode"}
              label="Keep URL structure when encoding (: / ? # & = stay as-is)"
            />
          </div>
        </OptionsPanel>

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
