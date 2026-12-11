"use client";

import { Check, Copy, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { ToolWidget } from "@/components/tools/job-ui";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, RangeInput, TextInput } from "@/components/ui/form";
import { strengthFromEntropy, strengthLabels } from "@/lib/password";
import {
  DEFAULT_PASSPHRASE_OPTIONS,
  generatePassphrase,
  MAX_PASSPHRASE_WORDS,
  MIN_PASSPHRASE_WORDS,
  passphraseEntropyBits,
  WORDLIST_SIZE,
  type PassphraseOptions,
} from "@/lib/passphrase";
import { cn } from "@/lib/utils";

export default function PassphraseGeneratorTool() {
  const [options, setOptions] = useState<PassphraseOptions>(DEFAULT_PASSPHRASE_OPTIONS);
  const [passphrase, setPassphrase] = useState("");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const bits = passphraseEntropyBits(options);
  const strength = strengthFromEntropy(bits);

  const generate = useCallback(() => {
    try {
      setPassphrase(generatePassphrase(options));
      setCopied(false);
      setError(null);
    } catch {
      setPassphrase("");
      setError(
        "Couldn't generate a passphrase — your browser's cryptographic random source is unavailable here. Try HTTPS (or localhost).",
      );
    }
  }, [options]);

  // Generate an initial passphrase on first load.
  useEffect(() => {
    generate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function patch(next: Partial<PassphraseOptions>) {
    setOptions((current) => ({ ...current, ...next }));
  }

  async function copy() {
    if (!passphrase) return;
    try {
      await navigator.clipboard.writeText(passphrase);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard may be blocked; the passphrase stays selectable as text.
    }
  }

  return (
    <ToolWidget>
      <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        <div className="space-y-4">
          <Field label={`Words — ${options.words}`}>
            <RangeInput
              value={options.words}
              min={MIN_PASSPHRASE_WORDS}
              max={MAX_PASSPHRASE_WORDS}
              onChange={(words) => patch({ words })}
            />
          </Field>

          <Field label="Separator" hint="Any text: dash, space, dot or nothing at all.">
            <TextInput
              value={options.separator}
              maxLength={3}
              onChange={(event) => patch({ separator: event.target.value })}
              aria-label="Word separator"
            />
          </Field>

          <fieldset className="space-y-2.5">
            <legend className="text-sm font-medium text-ink">Extras</legend>
            <Checkbox
              label="Capitalize each word"
              checked={options.capitalize}
              onChange={(capitalize) => patch({ capitalize })}
            />
            <Checkbox
              label="Append a random digit"
              checked={options.appendNumber}
              onChange={(appendNumber) => patch({ appendNumber })}
            />
          </fieldset>

          {error && (
            <p
              className="border-[3px] border-err bg-err-soft px-4 py-2.5 font-body text-lg text-ink shadow-pixel-sm"
              role="alert"
            >
              {error}
            </p>
          )}

          <Button size="lg" onClick={generate} className="w-full">
            <RefreshCw className="size-4" aria-hidden />
            Generate passphrase
          </Button>
        </div>

        <div className="space-y-4">
          <div className="border-[3px] border-edge bg-canvas p-4 shadow-pixel">
            <div className="flex items-baseline justify-between gap-2">
              <p className="font-display text-display-xs text-ink uppercase">Strength estimate</p>
              <p
                className={cn(
                  "font-display text-display-xs",
                  strength === "weak" ? "text-err" : strength === "fair" ? "text-warn" : "text-ok",
                )}
              >
                {strengthLabels[strength]}
              </p>
            </div>
            <div className="mt-2 h-5 overflow-hidden border-[3px] border-edge bg-card">
              <div
                className={cn(
                  "h-full transition-[width] duration-200",
                  (strength === "strong" || strength === "excellent") && "pixel-stripes-ok",
                )}
                style={{
                  width: `${Math.min(100, (bits / 128) * 100)}%`,
                  ...(strength !== "strong" &&
                    strength !== "excellent" && {
                      backgroundColor:
                        strength === "weak" ? "var(--color-err)" : "var(--color-warn)",
                    }),
                }}
              />
            </div>
            <p className="mt-2 font-body text-base text-ink-soft">
              ≈ {Math.round(bits)} bits of entropy
              {options.appendNumber ? " (includes the digit)" : ""}.
            </p>
            <p className="mt-1 font-body text-sm text-ink-soft">
              {options.words} words × log2({WORDLIST_SIZE}) ≈{" "}
              {(options.words * Math.log2(WORDLIST_SIZE)).toFixed(1)} bits
              {options.appendNumber && ` + ${Math.log2(10).toFixed(1)} for the digit`}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <TextInput
              readOnly
              value={passphrase}
              className="code-area flex-1 font-medium"
              onFocus={(event) => event.target.select()}
              aria-label="Generated passphrase"
            />
            <Button
              variant="secondary"
              size="sm"
              onClick={copy}
              disabled={!passphrase}
              aria-label="Copy passphrase"
            >
              {copied ? (
                <Check className="size-4 text-ok" aria-hidden />
              ) : (
                <Copy className="size-4" aria-hidden />
              )}
            </Button>
          </div>

          <p className="text-xs text-ink-soft">
            Words come from a curated {WORDLIST_SIZE}-word list and are picked with your browser&apos;s
            cryptographic random source (rejection sampling, no modulo bias). Nothing is sent
            anywhere or stored.
          </p>
        </div>
      </div>
    </ToolWidget>
  );
}
