"use client";

import { Check, Copy, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { OptionsPanel, ToolWidget } from "@/components/tools/job-ui";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, RangeInput, Select, TextArea, TextInput } from "@/components/ui/form";
import {
  NANOID_ALPHABET,
  nanoid,
  pick,
  randomFloat,
  randomHexColor,
  randomInt,
  randomString,
  rollDice,
  secretToken,
  uniqueInts,
  type RandomSource,
  type TokenEncoding,
} from "@/lib/random";

type Mode = "number" | "string" | "color" | "pick" | "dice" | "nanoid" | "token";

const MODES: Array<{ value: Mode; label: string }> = [
  { value: "number", label: "Number" },
  { value: "string", label: "String" },
  { value: "color", label: "Color" },
  { value: "pick", label: "Pick from list" },
  { value: "dice", label: "Dice" },
  { value: "nanoid", label: "NanoID" },
  { value: "token", label: "Secret token" },
];

const ALPHABETS = {
  lowercase: "abcdefghijklmnopqrstuvwxyz",
  uppercase: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  digits: "0123456789",
  symbols: "!@#$%^&*()-_=+[]{};:,.?/~",
} as const;

type AlphabetKey = keyof typeof ALPHABETS;

const cryptoSource: RandomSource = () => {
  const value = new Uint32Array(1);
  crypto.getRandomValues(value);
  return value[0] / 2 ** 32;
};

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

export default function RandomGeneratorTool() {
  const [mode, setMode] = useState<Mode>("number");
  const [result, setResult] = useState<string | null>(null);
  const [history, setHistory] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Number options
  const [min, setMin] = useState("1");
  const [max, setMax] = useState("100");
  const [decimals, setDecimals] = useState(0);
  const [unique, setUnique] = useState(false);
  const [count, setCount] = useState("5");

  // String options
  const [length, setLength] = useState(16);
  const [alphabets, setAlphabets] = useState<Record<AlphabetKey, boolean>>({
    lowercase: true,
    uppercase: true,
    digits: true,
    symbols: false,
  });

  // Pick options
  const [optionsText, setOptionsText] = useState("Red\nGreen\nBlue\nYellow");

  // Dice options
  const [sides, setSides] = useState("6");
  const [diceCount, setDiceCount] = useState(2);

  // NanoID options
  const [nanoLength, setNanoLength] = useState(21);
  const [nanoAlphabet, setNanoAlphabet] = useState(NANOID_ALPHABET);

  // Secret token options
  const [tokenBytes, setTokenBytes] = useState(16);
  const [tokenEncoding, setTokenEncoding] = useState<TokenEncoding>("base64url");

  function buildValue(): string {
    switch (mode) {
      case "number": {
        if (min.trim() === "" || max.trim() === "") throw new Error("Enter a min and a max.");
        const lo = Number(min);
        const hi = Number(max);
        if (!Number.isFinite(lo) || !Number.isFinite(hi)) throw new Error("Min and max must be numbers.");
        if (decimals > 0) return String(randomFloat(lo, hi, decimals, cryptoSource));
        const amount = Math.max(1, Math.min(100, Math.floor(Number(count) || 1)));
        if (unique) return uniqueInts(amount, lo, hi, cryptoSource).join(", ");
        return Array.from({ length: amount }, () => randomInt(lo, hi, cryptoSource)).join(", ");
      }
      case "string": {
        const alphabet = (Object.keys(ALPHABETS) as AlphabetKey[])
          .filter((key) => alphabets[key])
          .map((key) => ALPHABETS[key])
          .join("");
        if (!alphabet) throw new Error("Select at least one character set.");
        return randomString(length, alphabet, cryptoSource);
      }
      case "color":
        return randomHexColor(cryptoSource);
      case "pick": {
        const items = optionsText
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean);
        const chosen = pick(items, cryptoSource);
        if (chosen === null) throw new Error("Add at least one option, one per line.");
        return chosen;
      }
      case "dice": {
        const faces = Number(sides);
        if (sides.trim() === "" || !Number.isFinite(faces) || faces < 1) {
          throw new Error("Enter a number of sides (at least 1).");
        }
        const rolls = rollDice(faces, diceCount, cryptoSource);
        return `${rolls.join(" + ")} = ${rolls.reduce((sum, roll) => sum + roll, 0)}`;
      }
      case "nanoid": {
        if (!nanoAlphabet) throw new Error("Enter at least one character for the alphabet.");
        return nanoid(nanoLength, nanoAlphabet, cryptoSource);
      }
      case "token":
        return secretToken(tokenBytes, tokenEncoding, cryptoSource);
    }
  }

  function generate() {
    try {
      const value = buildValue();
      setResult(value);
      setError(null);
      setCopied(false);
      setHistory((previous) => [value, ...previous.filter((entry) => entry !== value)].slice(0, 5));
    } catch (err) {
      setResult(null);
      setError(err instanceof Error ? err.message : "Couldn't generate a value.");
    }
  }

  // Roll an initial value on load.
  useEffect(() => {
    generate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function changeMode(next: Mode) {
    setMode(next);
    setResult(null);
    setError(null);
    setCopied(false);
  }

  async function copy() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard may be blocked; the result stays selectable as text.
    }
  }

  return (
    <ToolWidget>
      <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        <div className="space-y-4">
          <Field label="Mode">
            <Select value={mode} onChange={(event) => changeMode(event.target.value as Mode)} aria-label="Generator mode">
              {MODES.map((entry) => (
                <option key={entry.value} value={entry.value}>
                  {entry.label}
                </option>
              ))}
            </Select>
          </Field>

          {mode === "number" && (
            <OptionsPanel title="Number options">
              <Field label="Min">
                <TextInput
                  type="number"
                  value={min}
                  onChange={(event) => setMin(event.target.value)}
                  aria-label="Minimum"
                />
              </Field>
              <Field label="Max">
                <TextInput
                  type="number"
                  value={max}
                  onChange={(event) => setMax(event.target.value)}
                  aria-label="Maximum"
                />
              </Field>
              <Field label={`Decimals — ${decimals}`} className="sm:col-span-2">
                <RangeInput value={decimals} min={0} max={6} onChange={setDecimals} />
              </Field>
              {decimals === 0 && (
                <>
                  <Field label="Count" hint="How many numbers to draw">
                    <TextInput
                      type="number"
                      min={1}
                      max={100}
                      value={count}
                      onChange={(event) => setCount(event.target.value)}
                      aria-label="Count"
                    />
                  </Field>
                  <div className="flex items-end pb-1">
                    <Checkbox label="Unique list" checked={unique} onChange={setUnique} />
                  </div>
                </>
              )}
            </OptionsPanel>
          )}

          {mode === "string" && (
            <>
              <Field label={`Length — ${length} characters`}>
                <RangeInput value={length} min={1} max={64} onChange={setLength} />
              </Field>
              <OptionsPanel title="Alphabet">
                <Checkbox
                  label="Lowercase (a-z)"
                  checked={alphabets.lowercase}
                  onChange={(value) => setAlphabets((prev) => ({ ...prev, lowercase: value }))}
                />
                <Checkbox
                  label="Uppercase (A-Z)"
                  checked={alphabets.uppercase}
                  onChange={(value) => setAlphabets((prev) => ({ ...prev, uppercase: value }))}
                />
                <Checkbox
                  label="Digits (0-9)"
                  checked={alphabets.digits}
                  onChange={(value) => setAlphabets((prev) => ({ ...prev, digits: value }))}
                />
                <Checkbox
                  label="Symbols (!@#$…)"
                  checked={alphabets.symbols}
                  onChange={(value) => setAlphabets((prev) => ({ ...prev, symbols: value }))}
                />
              </OptionsPanel>
            </>
          )}

          {mode === "color" && (
            <p className="border-[3px] border-dashed border-line-strong bg-canvas/60 px-4 py-3 text-sm leading-relaxed text-ink-soft">
              Each roll produces a fresh random HEX color, shown with its swatch.
            </p>
          )}

          {mode === "pick" && (
            <Field label="Options" hint="One option per line">
              <TextArea
                value={optionsText}
                onChange={(event) => setOptionsText(event.target.value)}
                rows={6}
                aria-label="Options to pick from"
              />
            </Field>
          )}

          {mode === "dice" && (
            <OptionsPanel title="Dice options">
              <Field label="Sides">
                <TextInput
                  type="number"
                  min={1}
                  value={sides}
                  onChange={(event) => setSides(event.target.value)}
                  aria-label="Dice sides"
                />
              </Field>
              <Field label={`How many dice — ${diceCount}`}>
                <RangeInput value={diceCount} min={1} max={12} onChange={setDiceCount} />
              </Field>
            </OptionsPanel>
          )}

          {mode === "nanoid" && (
            <>
              <Field label={`Length — ${nanoLength} characters`}>
                <RangeInput value={nanoLength} min={1} max={64} onChange={setNanoLength} />
              </Field>
              <Field label="Alphabet" hint="Every character an ID can contain">
                <TextInput
                  value={nanoAlphabet}
                  onChange={(event) => setNanoAlphabet(event.target.value)}
                  className="code-area"
                  aria-label="NanoID alphabet"
                />
              </Field>
            </>
          )}

          {mode === "token" && (
            <OptionsPanel title="Token options">
              <Field label={`Bytes — ${tokenBytes}`} hint="More bytes, more entropy">
                <RangeInput value={tokenBytes} min={8} max={64} onChange={setTokenBytes} />
              </Field>
              <Field label="Encoding">
                <Select
                  value={tokenEncoding}
                  onChange={(event) => setTokenEncoding(event.target.value as TokenEncoding)}
                  aria-label="Token encoding"
                >
                  <option value="base64url">base64url</option>
                  <option value="hex">hex</option>
                </Select>
              </Field>
            </OptionsPanel>
          )}

          {error && (
            <p
              role="alert"
              className="border-[3px] border-err bg-err-soft px-4 py-2.5 font-body text-lg text-ink shadow-pixel-sm"
            >
              {error}
            </p>
          )}
        </div>

        <div className="space-y-4">
          <div className="border-[3px] border-edge bg-canvas p-4 shadow-pixel">
            <p className="font-display text-display-xs tracking-wide text-ink-soft uppercase">Result</p>
            <div
              role="status"
              aria-live="polite"
              aria-label="Generated result"
              className="mt-2 flex min-h-32 items-center justify-center gap-3 border-[3px] border-dashed border-line-strong bg-card px-4 py-6 text-center"
            >
              {result && HEX_COLOR.test(result) && (
                <span
                  className="inline-block size-12 shrink-0 border-[3px] border-edge shadow-pixel-sm"
                  style={{ backgroundColor: result }}
                  aria-hidden
                />
              )}
              <p className="break-words font-body text-3xl leading-snug text-ink">{result ?? "Press Generate"}</p>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button onClick={generate} className="flex-1">
                <RefreshCw className="size-4" aria-hidden />
                Generate
              </Button>
              <Button variant="secondary" onClick={() => void copy()} disabled={!result}>
                {copied ? <Check className="size-4 text-ok" aria-hidden /> : <Copy className="size-4" aria-hidden />}
                {copied ? "Copied" : "Copy"}
              </Button>
            </div>
          </div>

          <div>
            <p className="font-display text-display-xs tracking-wide text-ink-soft uppercase">History</p>
            {history.length === 0 ? (
              <p className="mt-2 text-sm text-ink-soft">Nothing generated yet.</p>
            ) : (
              <div className="mt-2 flex flex-wrap gap-2">
                {history.map((entry, index) => (
                  <span
                    key={`${entry}-${index}`}
                    title={entry}
                    className="inline-flex max-w-[16rem] items-center gap-1.5 border-[3px] border-edge bg-card px-2 py-1 font-body text-base text-ink shadow-pixel-sm"
                  >
                    {HEX_COLOR.test(entry) && (
                      <span
                        className="inline-block size-3 shrink-0 border-[2px] border-edge"
                        style={{ backgroundColor: entry }}
                        aria-hidden
                      />
                    )}
                    <span className="truncate">{entry}</span>
                  </span>
                ))}
              </div>
            )}
          </div>

          <p className="text-xs text-ink-soft">
            Generated with your browser&rsquo;s cryptographic random source. Nothing is sent anywhere or stored.
          </p>
        </div>
      </div>
    </ToolWidget>
  );
}
