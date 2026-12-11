"use client";

import { useMemo, useState } from "react";
import { OptionsPanel, ToolWidget } from "@/components/tools/job-ui";
import { Button } from "@/components/ui/button";
import { Field, SegmentedControl, TextArea, TextInput } from "@/components/ui/form";
import { fromRoman, smartQuotes, styledVariants, toRoman, toSlug } from "@/lib/text-styler";

type Converter = "slug" | "roman" | "smart-quotes";

const CONVERTERS: Array<{ value: Converter; label: string }> = [
  { value: "slug", label: "Slug" },
  { value: "roman", label: "Roman numerals" },
  { value: "smart-quotes", label: "Smart quotes" },
];

const RESULT_CARD = "border-[3px] border-edge bg-canvas px-4 py-3 shadow-pixel-sm";

export default function TextStylerTool() {
  const [input, setInput] = useState("");
  const [converter, setConverter] = useState<Converter>("slug");
  const [number, setNumber] = useState("");
  const [numeral, setNumeral] = useState("");
  const [romanError, setRomanError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const variants = useMemo(() => styledVariants(input), [input]);

  const converterOutput = useMemo(() => {
    if (converter === "slug") return toSlug(input);
    if (converter === "smart-quotes") return smartQuotes(input);
    return numeral;
  }, [converter, input, numeral]);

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

  function updateNumber(value: string) {
    setNumber(value);
    const trimmed = value.trim();
    if (trimmed === "") {
      setNumeral("");
      setRomanError(null);
      return;
    }
    if (!/^\d+$/.test(trimmed)) {
      setNumeral("");
      setRomanError("Enter a whole number between 1 and 3999.");
      return;
    }
    try {
      setNumeral(toRoman(Number(trimmed)));
      setRomanError(null);
    } catch (error) {
      setNumeral("");
      setRomanError(error instanceof Error ? error.message : "That number is out of range.");
    }
  }

  function updateNumeral(value: string) {
    setNumeral(value);
    const parsed = fromRoman(value);
    if (parsed === null) {
      setNumber("");
      setRomanError(
        value.trim() ? "Enter a standard Roman numeral between I and MMMCMXCIX." : null,
      );
      return;
    }
    setNumber(String(parsed));
    setRomanError(null);
  }

  return (
    <ToolWidget>
      <div className="space-y-4">
        <Field label="Text">
          <TextArea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Type or paste text here…"
            className="min-h-44"
          />
        </Field>

        <OptionsPanel title="Styles" columns={1}>
          <ul className="divide-y divide-line">
            {variants.map((variant) => (
              <li
                key={variant.id}
                className="flex flex-wrap items-center justify-between gap-3 py-2 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="font-display text-display-xs tracking-wide text-ink-soft uppercase">
                    {variant.label}
                  </p>
                  <p className="mt-0.5 break-words font-body text-lg text-ink">
                    {variant.value || "…"}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => copy(variant.value, variant.id)}
                  disabled={!variant.value}
                  aria-label={`Copy ${variant.label} text`}
                >
                  {copied === variant.id ? "Copied" : "Copy"}
                </Button>
              </li>
            ))}
          </ul>
        </OptionsPanel>

        <OptionsPanel title="Converters" columns={1}>
          <SegmentedControl
            options={CONVERTERS}
            value={converter}
            onChange={setConverter}
            ariaLabel="Converter"
          />

          {converter === "roman" && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Number (1–3999)">
                <TextInput
                  type="number"
                  min={1}
                  max={3999}
                  step={1}
                  inputMode="numeric"
                  value={number}
                  onChange={(event) => updateNumber(event.target.value)}
                  placeholder="1990"
                />
              </Field>
              <Field label="Roman numeral">
                <TextInput
                  value={numeral}
                  onChange={(event) => updateNumeral(event.target.value)}
                  placeholder="MCMXC"
                  autoCapitalize="characters"
                  spellCheck={false}
                />
              </Field>
            </div>
          )}

          {converter === "roman" && romanError && (
            <p
              role="alert"
              className="border-[3px] border-err bg-err-soft p-3 font-body text-base text-ink shadow-pixel-sm"
            >
              {romanError}
            </p>
          )}

          <div className={RESULT_CARD}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="font-display text-display-xs tracking-wide text-ink-soft uppercase">
                Result
              </p>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => copy(converterOutput, "converter")}
                disabled={!converterOutput}
              >
                {copied === "converter" ? "Copied" : "Copy"}
              </Button>
            </div>
            <p
              aria-live="polite"
              className="mt-2 break-words font-body text-2xl text-ink"
            >
              {converterOutput || "…"}
            </p>
          </div>
        </OptionsPanel>

        <div className="flex gap-3">
          <Button variant="secondary" onClick={() => setInput("")} disabled={!input}>
            Clear text
          </Button>
        </div>
      </div>
    </ToolWidget>
  );
}
