"use client";

import { useMemo, useState } from "react";
import { ToolWidget } from "@/components/tools/job-ui";
import { Button } from "@/components/ui/button";
import { Field, SegmentedControl, Select, TextArea } from "@/components/ui/form";
import { base32Decode, base32Encode } from "@/lib/base32";
import {
  bytesToText,
  fromAsciiCodes,
  fromBinary,
  fromHex,
  fromHtmlEntities,
  fromMorse,
  fromOctal,
  fromUnicodeEscapes,
  rot13,
  textToBytes,
  toAsciiCodes,
  toBinary,
  toHex,
  toHtmlEntities,
  toMorse,
  toOctal,
  toUnicodeEscapes,
} from "@/lib/encoding";

type Mode = "base32" | "hex" | "binary" | "octal" | "ascii" | "unicode" | "html" | "morse" | "rot13";
type Direction = "encode" | "decode";

const MODES: Array<{ value: Mode; label: string }> = [
  { value: "base32", label: "Base32" },
  { value: "hex", label: "Hexadecimal" },
  { value: "binary", label: "Binary" },
  { value: "octal", label: "Octal" },
  { value: "ascii", label: "ASCII codes" },
  { value: "unicode", label: "Unicode escapes" },
  { value: "html", label: "HTML entities" },
  { value: "morse", label: "Morse code" },
  { value: "rot13", label: "ROT13" },
];

function convert(input: string, mode: Mode, direction: Direction): string {
  if (!input) return "";
  if (direction === "encode") {
    switch (mode) {
      case "base32": return base32Encode(textToBytes(input));
      case "hex": return toHex(input);
      case "binary": return toBinary(input);
      case "octal": return toOctal(input);
      case "ascii": return toAsciiCodes(input);
      case "unicode": return toUnicodeEscapes(input);
      case "html": return toHtmlEntities(input);
      case "morse": return toMorse(input);
      case "rot13": return rot13(input);
    }
  }
  switch (mode) {
    case "base32": return bytesToText(base32Decode(input));
    case "hex": return fromHex(input);
    case "binary": return fromBinary(input);
    case "octal": return fromOctal(input);
    case "ascii": return fromAsciiCodes(input);
    case "unicode": return fromUnicodeEscapes(input);
    case "html": return fromHtmlEntities(input);
    case "morse": return fromMorse(input);
    case "rot13": return rot13(input);
  }
}

export default function EncodingConverterTool() {
  const [mode, setMode] = useState<Mode>("hex");
  const [direction, setDirection] = useState<Direction>("encode");
  const [input, setInput] = useState("");

  const { output, error } = useMemo(() => {
    try {
      return { output: convert(input, mode, direction), error: null as string | null };
    } catch (cause) {
      return {
        output: "",
        error: cause instanceof Error ? cause.message : "That input couldn't be decoded.",
      };
    }
  }, [input, mode, direction]);

  async function copy() {
    if (!output) return;
    try {
      await navigator.clipboard.writeText(output);
    } catch {
      // Clipboard may be blocked.
    }
  }

  return (
    <ToolWidget>
      <div className="space-y-4">
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Encoding" className="min-w-48 flex-1">
            <Select value={mode} onChange={(event) => setMode(event.target.value as Mode)} aria-label="Encoding">
              {MODES.map((entry) => (
                <option key={entry.value} value={entry.value}>
                  {entry.label}
                </option>
              ))}
            </Select>
          </Field>
          <SegmentedControl<Direction>
            ariaLabel="Direction"
            value={direction}
            onChange={setDirection}
            options={[
              { value: "encode", label: "Encode" },
              { value: "decode", label: "Decode" },
            ]}
          />
        </div>

        <Field label={direction === "encode" ? "Text" : "Encoded input"}>
          <TextArea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder={direction === "encode" ? "Hello, world!" : "48 65 6c 6c 6f"}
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
