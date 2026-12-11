"use client";

import { useMemo, useState } from "react";
import { OptionsPanel, ToolWidget } from "@/components/tools/job-ui";
import { Field, Select, TextInput } from "@/components/ui/form";
import {
  factorial,
  gcd,
  isPrime,
  lcm,
  logarithm,
  nthRoot,
  numberToWords,
  percentDifference,
  primeFactors,
  ratioSolve,
  solveQuadratic,
} from "@/lib/math-toolkit";

type Mode =
  | "prime"
  | "gcd-lcm"
  | "factorial"
  | "quadratic"
  | "ratio"
  | "percent-difference"
  | "log-root"
  | "words";

const MODES: Array<{ value: Mode; label: string }> = [
  { value: "prime", label: "Prime check" },
  { value: "gcd-lcm", label: "GCD & LCM" },
  { value: "factorial", label: "Factorial" },
  { value: "quadratic", label: "Quadratic equation" },
  { value: "ratio", label: "Ratio (a : b = c : x)" },
  { value: "percent-difference", label: "Percent difference" },
  { value: "log-root", label: "Logarithm / root" },
  { value: "words", label: "Number to words" },
];

interface ResultRow {
  label: string;
  value: string;
  message?: boolean;
}

const INITIAL_INPUTS: Record<string, string> = {
  n: "97",
  a: "48",
  b: "18",
  c: "8",
  value: "1000",
  base: "10",
  degree: "3",
  operation: "log",
};

function format(value: number, digits = 6): string {
  if (!Number.isFinite(value)) return "Not a finite number";
  const normalized = Object.is(value, -0) ? 0 : value;
  return normalized.toLocaleString(undefined, { maximumFractionDigits: digits });
}

function parseNumber(inputs: Record<string, string>, key: string): number | null {
  const raw = (inputs[key] ?? "").trim();
  if (raw === "") return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

function message(text: string): ResultRow[] {
  return [{ label: "Check your input", value: text, message: true }];
}

export default function MathToolkitTool() {
  const [mode, setMode] = useState<Mode>("prime");
  const [inputs, setInputs] = useState<Record<string, string>>(INITIAL_INPUTS);

  function set(key: string, value: string) {
    setInputs((current) => ({ ...current, [key]: value }));
  }

  const rows = useMemo<ResultRow[]>(() => {
    switch (mode) {
      case "prime": {
        const n = parseNumber(inputs, "n");
        if (n === null) return message("Enter a whole number to check.");
        if (!Number.isInteger(n)) return message("Prime checks need a whole number.");
        if (isPrime(n)) return [{ label: "Result", value: `${n} is prime` }];
        const result: ResultRow[] = [{ label: "Result", value: `${n} is not prime` }];
        if (n >= 2) {
          result.push({ label: "Prime factors", value: primeFactors(n).join(" × ") });
        } else {
          result.push({ label: "Note", value: "Prime numbers start at 2.", message: true });
        }
        return result;
      }
      case "gcd-lcm": {
        const a = parseNumber(inputs, "a");
        const b = parseNumber(inputs, "b");
        if (a === null || b === null) return message("Enter both numbers.");
        if (!Number.isInteger(a) || !Number.isInteger(b)) return message("GCD and LCM need whole numbers.");
        return [
          { label: `GCD of ${a} and ${b}`, value: format(gcd(a, b), 0) },
          { label: `LCM of ${a} and ${b}`, value: format(lcm(a, b), 0) },
        ];
      }
      case "factorial": {
        const n = parseNumber(inputs, "n");
        if (n === null || !Number.isInteger(n)) return message("Factorial needs a whole number.");
        try {
          const result = factorial(n);
          return [
            { label: `${n}!`, value: result.toString() },
            { label: "Digits", value: format(result.toString().length, 0) },
          ];
        } catch (error) {
          return message(error instanceof Error ? error.message : "Can't compute that factorial.");
        }
      }
      case "quadratic": {
        const a = parseNumber(inputs, "a");
        const b = parseNumber(inputs, "b");
        const c = parseNumber(inputs, "c");
        if (a === null || b === null || c === null) return message("Enter a, b and c.");
        if (a === 0) return message("a can't be 0 in a quadratic equation.");
        const { discriminant, roots } = solveQuadratic(a, b, c);
        const result: ResultRow[] = [{ label: "Discriminant", value: format(discriminant) }];
        if (roots.length === 0) {
          result.push({ label: "Roots", value: "No real roots" });
        } else {
          result.push(
            ...roots.map((root, index) => ({
              label: roots.length === 1 ? "Root" : `Root ${index + 1}`,
              value: format(root),
            })),
          );
        }
        return result;
      }
      case "ratio": {
        const a = parseNumber(inputs, "a");
        const b = parseNumber(inputs, "b");
        const c = parseNumber(inputs, "c");
        if (a === null || b === null || c === null) return message("Enter a, b and c.");
        const x = ratioSolve(a, b, c);
        if (x === null) return message("The first term (a) can't be 0.");
        return [
          { label: "x", value: format(x) },
          { label: "Proportion", value: `${format(a)} : ${format(b)} = ${format(c)} : ${format(x)}` },
        ];
      }
      case "percent-difference": {
        const a = parseNumber(inputs, "a");
        const b = parseNumber(inputs, "b");
        if (a === null || b === null) return message("Enter both values.");
        return [
          { label: "Percent difference", value: `${format(percentDifference(a, b), 2)}%` },
          { label: "Mean", value: format((a + b) / 2) },
        ];
      }
      case "log-root": {
        const value = parseNumber(inputs, "value");
        if (value === null) return message("Enter a value.");
        if (inputs.operation === "root") {
          const degree = parseNumber(inputs, "degree");
          if (degree === null) return message("Enter a degree.");
          const root = nthRoot(value, degree);
          return [
            {
              label: `Root of ${format(value)} · degree ${format(degree, 0)}`,
              value: root === null ? "No real root" : format(root),
            },
          ];
        }
        const base = parseNumber(inputs, "base");
        if (base === null) return message("Enter a base.");
        const result = logarithm(value, base);
        if (result === null) {
          return [
            { label: `log base ${format(base)} of ${format(value)}`, value: "Undefined" },
            {
              label: "Note",
              value: "The value and base must be positive, and the base can't be 1.",
              message: true,
            },
          ];
        }
        return [{ label: `log base ${format(base)} of ${format(value)}`, value: format(result) }];
      }
      case "words": {
        const n = parseNumber(inputs, "n");
        if (n === null || !Number.isInteger(n)) return message("Enter a whole number.");
        try {
          return [{ label: format(n, 0), value: numberToWords(n) }];
        } catch {
          return message("Only whole numbers from -999,999,999 to 999,999,999 are supported.");
        }
      }
      default:
        return [];
    }
  }, [mode, inputs]);

  function numberField(key: string, label: string, hint?: string) {
    return (
      <Field key={key} label={label} hint={hint}>
        <TextInput
          type="number"
          value={inputs[key] ?? ""}
          onChange={(event) => set(key, event.target.value)}
          aria-label={label}
        />
      </Field>
    );
  }

  return (
    <ToolWidget>
      <div className="space-y-4">
        <Field label="Math tool">
          <Select value={mode} onChange={(event) => setMode(event.target.value as Mode)} aria-label="Math tool">
            {MODES.map((entry) => (
              <option key={entry.value} value={entry.value}>
                {entry.label}
              </option>
            ))}
          </Select>
        </Field>

        <OptionsPanel title="Inputs">
          {mode === "prime" && numberField("n", "Number", "Checks primality and factors composites")}
          {mode === "gcd-lcm" && (
            <>
              {numberField("a", "First number")}
              {numberField("b", "Second number")}
            </>
          )}
          {mode === "factorial" && numberField("n", "Number", "0 to 1000")}
          {mode === "quadratic" && (
            <>
              {numberField("a", "a", "ax² + bx + c = 0")}
              {numberField("b", "b")}
              {numberField("c", "c")}
            </>
          )}
          {mode === "ratio" && (
            <>
              {numberField("a", "a")}
              {numberField("b", "b")}
              {numberField("c", "c", "Solves a : b = c : x")}
            </>
          )}
          {mode === "percent-difference" && (
            <>
              {numberField("a", "First value")}
              {numberField("b", "Second value")}
            </>
          )}
          {mode === "log-root" && (
            <>
              <Field label="Operation">
                <Select
                  value={inputs.operation}
                  onChange={(event) => set("operation", event.target.value)}
                  aria-label="Operation"
                >
                  <option value="log">Logarithm</option>
                  <option value="root">Nth root</option>
                </Select>
              </Field>
              {numberField("value", "Value")}
              {inputs.operation === "root"
                ? numberField("degree", "Degree", "3 = cube root")
                : numberField("base", "Base", "10 for common log")}
            </>
          )}
          {mode === "words" && numberField("n", "Number", "Up to 999,999,999, negatives allowed")}
        </OptionsPanel>

        <div
          role="status"
          aria-live="polite"
          aria-label="Math result"
          className="grid gap-[3px] border-[3px] border-edge bg-line p-[3px] shadow-pixel-sm sm:grid-cols-3"
        >
          {rows.map((row) => (
            <div key={row.label} className="bg-canvas px-3 py-3 text-center">
              <p
                className={
                  row.message
                    ? "break-words font-body text-base leading-snug text-ink"
                    : "break-words font-body text-2xl text-ink tabular-nums"
                }
              >
                {row.value}
              </p>
              <p className="mt-1 font-display text-display-xs tracking-wide text-ink-soft uppercase">
                {row.label}
              </p>
            </div>
          ))}
        </div>

        <p className="text-sm text-ink-soft">
          Exact where it can be — factorials use BigInt and never lose digits. Everything is computed in this tab.
        </p>
      </div>
    </ToolWidget>
  );
}
