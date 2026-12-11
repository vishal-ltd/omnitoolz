"use client";

import { useMemo, useState } from "react";
import { OptionsPanel, ToolWidget } from "@/components/tools/job-ui";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, TextArea, TextInput } from "@/components/ui/form";
import {
  PII_LABELS,
  PII_TOKENS,
  PII_TYPES,
  redactPii,
  type PiiType,
} from "@/lib/pii";

function allEnabled(): Record<PiiType, boolean> {
  return Object.fromEntries(PII_TYPES.map((type) => [type, true])) as Record<PiiType, boolean>;
}

export default function PiiRedactorTool() {
  const [input, setInput] = useState("");
  const [enabled, setEnabled] = useState<Record<PiiType, boolean>>(allEnabled);
  const [replacement, setReplacement] = useState("");
  const [copied, setCopied] = useState(false);

  const result = useMemo(
    () =>
      redactPii(input, {
        types: PII_TYPES.filter((type) => enabled[type]),
        replacement: replacement ? replacement : undefined,
      }),
    [input, enabled, replacement],
  );

  async function copy() {
    if (!result.text) return;
    try {
      await navigator.clipboard.writeText(result.text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard may be blocked; the output textarea remains selectable.
    }
  }

  return (
    <ToolWidget>
      <div className="space-y-4">
        <Field label="Input">
          <TextArea
            value={input}
            onChange={(event) => {
              setInput(event.target.value);
              setCopied(false);
            }}
            placeholder={
              "Paste text with emails, phone numbers, SSNs, card numbers, IPs or URLs…\n\n" +
              "Contact jane@example.com or (555) 123-4567. Server 192.168.0.1."
            }
            className="min-h-44"
          />
        </Field>

        <OptionsPanel title="Detect and redact">
          {PII_TYPES.map((type) => (
            <Checkbox
              key={type}
              checked={enabled[type]}
              onChange={(checked) =>
                setEnabled((current) => ({ ...current, [type]: checked }))
              }
              label={`${PII_LABELS[type]} → ${PII_TOKENS[type]}`}
            />
          ))}
          <div className="sm:col-span-2">
            <Field
              label="Custom replacement (optional)"
              hint="Applied to every match instead of the per-type tokens."
            >
              <TextInput
                value={replacement}
                onChange={(event) => setReplacement(event.target.value)}
                placeholder="e.g. [REDACTED]"
              />
            </Field>
          </div>
        </OptionsPanel>

        <div className="flex flex-wrap gap-2" role="status" aria-live="polite">
          {PII_TYPES.map((type) => {
            const count = result.counts[type];
            return (
              <span
                key={type}
                title={PII_LABELS[type]}
                className={`border-[3px] px-2 py-1 font-display text-display-xs uppercase ${
                  count > 0
                    ? "border-edge bg-brand-soft text-ink"
                    : "border-line bg-canvas text-ink-soft"
                } ${enabled[type] ? "" : "opacity-50"}`}
              >
                {PII_TOKENS[type]} ×{count}
              </span>
            );
          })}
        </div>

        <Field label="Redacted output">
          <TextArea
            value={result.text}
            readOnly
            placeholder="Redacted text appears here…"
            className="min-h-44 bg-canvas"
            aria-label="Redacted output"
          />
        </Field>

        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={copy} disabled={!result.text}>
            {copied ? "Copied" : "Copy redacted text"}
          </Button>
          <Button variant="secondary" onClick={() => setInput("")} disabled={!input}>
            Clear
          </Button>
          {input.length > 0 && (
            <p className="font-body text-base text-ink-soft">
              {result.matches.length} match{result.matches.length === 1 ? "" : "es"} redacted
            </p>
          )}
        </div>
      </div>
    </ToolWidget>
  );
}
