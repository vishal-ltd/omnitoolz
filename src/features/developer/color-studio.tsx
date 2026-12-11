"use client";

import { useMemo, useState } from "react";
import { OptionsPanel, ToolWidget } from "@/components/tools/job-ui";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, SegmentedControl, Select } from "@/components/ui/form";
import {
  contrastRatio,
  generatePalette,
  simulateColorBlindness,
  wcagGrade,
  type ColorBlindnessType,
  type PaletteScheme,
  type WcagGrade,
} from "@/lib/color-studio";

type Mode = "contrast" | "palette" | "color-blindness";

const MODES: Array<{ value: Mode; label: string }> = [
  { value: "contrast", label: "Contrast" },
  { value: "palette", label: "Palette" },
  { value: "color-blindness", label: "Color blindness" },
];

const SCHEMES: Array<{ value: PaletteScheme; label: string }> = [
  { value: "analogous", label: "Analogous" },
  { value: "complementary", label: "Complementary" },
  { value: "triadic", label: "Triadic" },
  { value: "monochrome", label: "Monochrome" },
];

const BLINDNESS_TYPES: Array<{ value: ColorBlindnessType; label: string; hint: string }> = [
  { value: "protanopia", label: "Protanopia", hint: "Missing red cones." },
  { value: "deuteranopia", label: "Deuteranopia", hint: "Missing green cones." },
  { value: "tritanopia", label: "Tritanopia", hint: "Missing blue cones." },
  { value: "achromatopsia", label: "Achromatopsia", hint: "No color perception — grayscale." },
];

const COLOR_INPUT_CLASS =
  "h-11 w-full cursor-pointer border-[3px] border-edge bg-card p-1";

function gradeTone(grade: WcagGrade): string {
  if (grade === "Fail") return "border-err bg-err-soft";
  if (grade === "AA Large") return "border-warn bg-warn-soft";
  return "border-ok bg-ok-soft";
}

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <Field label={`${label} — ${value.toUpperCase()}`}>
      <input
        type="color"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label={label}
        className={COLOR_INPUT_CLASS}
      />
    </Field>
  );
}

function GradeBadge({ label, hint, grade }: { label: string; hint: string; grade: WcagGrade }) {
  return (
    <div className={`border-[3px] p-3 shadow-pixel-sm ${gradeTone(grade)}`}>
      <p className="font-display text-display-xs uppercase text-ink-soft">{label}</p>
      <p className="mt-1.5 font-display text-display-sm uppercase text-ink">{grade}</p>
      <p className="mt-1 text-xs text-ink-soft">{hint}</p>
    </div>
  );
}

export default function ColorStudioTool() {
  const [mode, setMode] = useState<Mode>("contrast");
  const [textColor, setTextColor] = useState("#23242f");
  const [backgroundColor, setBackgroundColor] = useState("#fcfaf0");
  const [baseColor, setBaseColor] = useState("#5b54e8");
  const [scheme, setScheme] = useState<PaletteScheme>("analogous");
  const [blindColor, setBlindColor] = useState("#e04040");
  const [blindType, setBlindType] = useState<ColorBlindnessType>("deuteranopia");
  const [copied, setCopied] = useState<{ id: string; hex: string } | null>(null);

  const ratio = useMemo(
    () => contrastRatio(textColor, backgroundColor),
    [textColor, backgroundColor],
  );
  const palette = useMemo(() => generatePalette(baseColor, scheme), [baseColor, scheme]);
  const simulated = useMemo(
    () => simulateColorBlindness(blindColor, blindType),
    [blindColor, blindType],
  );
  const blindHint = BLINDNESS_TYPES.find((entry) => entry.value === blindType)?.hint;

  async function copyHex(id: string, hex: string) {
    try {
      await navigator.clipboard.writeText(hex);
      setCopied({ id, hex });
    } catch {
      // Clipboard may be blocked; the hex label stays selectable.
    }
  }

  function wasCopied(id: string, hex: string): boolean {
    return copied?.id === id && copied.hex === hex;
  }

  return (
    <ToolWidget>
      <div className="space-y-4">
        <FieldGroup label="Mode">
          <SegmentedControl<Mode>
            ariaLabel="Color studio mode"
            value={mode}
            onChange={setMode}
            options={MODES}
          />
        </FieldGroup>

        {mode === "contrast" && (
          <>
            <OptionsPanel title="Colors">
              <ColorField label="Text color" value={textColor} onChange={setTextColor} />
              <ColorField label="Background color" value={backgroundColor} onChange={setBackgroundColor} />
            </OptionsPanel>

            <div
              className={`flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2 border-[3px] p-4 shadow-pixel ${gradeTone(wcagGrade(ratio))}`}
            >
              <span className="font-display text-display-lg tabular-nums text-ink">
                {ratio.toFixed(2)}:1
              </span>
              <span className="font-display text-display-xs uppercase text-ink-soft">Contrast ratio</span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <GradeBadge label="Normal text" hint="AA needs 4.5:1 · AAA needs 7:1" grade={wcagGrade(ratio)} />
              <GradeBadge label="Large text" hint="AA needs 3:1 · AAA needs 4.5:1" grade={wcagGrade(ratio, true)} />
            </div>

            <div
              className="border-[3px] border-edge p-5 shadow-pixel"
              style={{ backgroundColor, color: textColor }}
            >
              <p className="font-display text-display-md">Contrast preview</p>
              <p className="mt-3 font-body text-lg">The quick brown fox jumps over the lazy dog.</p>
              <p className="mt-2 font-body text-sm">
                Smaller body text is held to the stricter normal-text threshold.
              </p>
            </div>
          </>
        )}

        {mode === "palette" && (
          <>
            <OptionsPanel title="Palette">
              <ColorField label="Base color" value={baseColor} onChange={setBaseColor} />
              <Field label="Scheme" hint="Hue rotates around the base; lightness ramps across the five swatches.">
                <Select
                  value={scheme}
                  onChange={(event) => setScheme(event.target.value as PaletteScheme)}
                  aria-label="Palette scheme"
                >
                  {SCHEMES.map((entry) => (
                    <option key={entry.value} value={entry.value}>
                      {entry.label}
                    </option>
                  ))}
                </Select>
              </Field>
            </OptionsPanel>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {palette.map((hex, index) => {
                const id = `swatch-${index}`;
                return (
                  <div
                    key={id}
                    className="flex flex-col border-[3px] border-edge bg-card shadow-pixel-sm"
                  >
                    <div
                      className="h-20 border-b-[3px] border-edge"
                      style={{ backgroundColor: hex }}
                      aria-hidden
                    />
                    <div className="flex flex-1 flex-col justify-between gap-2 p-2">
                      <code className="font-body text-base uppercase text-ink">{hex}</code>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => copyHex(id, hex)}
                        aria-label={`Copy ${hex}`}
                      >
                        {wasCopied(id, hex) ? "Copied" : "Copy"}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {mode === "color-blindness" && (
          <>
            <OptionsPanel title="Simulation">
              <ColorField label="Color to simulate" value={blindColor} onChange={setBlindColor} />
              <Field label="Type" hint={blindHint}>
                <Select
                  value={blindType}
                  onChange={(event) => setBlindType(event.target.value as ColorBlindnessType)}
                  aria-label="Color blindness type"
                >
                  {BLINDNESS_TYPES.map((entry) => (
                    <option key={entry.value} value={entry.value}>
                      {entry.label}
                    </option>
                  ))}
                </Select>
              </Field>
            </OptionsPanel>

            <div className="grid gap-3 sm:grid-cols-2">
              {[
                { id: "original", label: "Original", hex: blindColor },
                { id: "simulated", label: "Simulated", hex: simulated },
              ].map(({ id, label, hex }) => (
                <div key={id} className="border-[3px] border-edge bg-card shadow-pixel-sm">
                  <div
                    className="h-24 border-b-[3px] border-edge"
                    style={{ backgroundColor: hex }}
                    aria-hidden
                  />
                  <div className="space-y-2 p-3">
                    <p className="font-display text-display-xs uppercase text-ink-soft">{label}</p>
                    <code className="block font-body text-lg uppercase text-ink">{hex}</code>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => copyHex(id, hex)}
                      aria-label={`Copy ${label.toLowerCase()} color ${hex}`}
                    >
                      {wasCopied(id, hex) ? "Copied" : "Copy"}
                    </Button>
                  </div>
                </div>
              ))}
            </div>

            <p className="text-xs leading-snug text-ink-soft">
              Simulations approximate full dichromacy (severity 1.0) and are a quick sanity check,
              not a certification.
            </p>
          </>
        )}
      </div>
    </ToolWidget>
  );
}
