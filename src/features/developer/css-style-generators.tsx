"use client";

import { useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { OptionsPanel, ToolWidget } from "@/components/tools/job-ui";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, RangeInput, Select, TextArea } from "@/components/ui/form";
import {
  glassmorphismCss,
  neoBrutalismCss,
  neumorphismCss,
  patternCss,
  type PatternType,
} from "@/lib/css-styles";

type Mode = "glassmorphism" | "neumorphism" | "neo-brutalism" | "pattern";

const MODES: Array<{ value: Mode; label: string }> = [
  { value: "glassmorphism", label: "Glassmorphism" },
  { value: "neumorphism", label: "Neumorphism" },
  { value: "neo-brutalism", label: "Neo-brutalism" },
  { value: "pattern", label: "Pattern" },
];

const PATTERN_TYPES: Array<{ value: PatternType; label: string }> = [
  { value: "stripes", label: "Diagonal stripes" },
  { value: "dots", label: "Dots" },
  { value: "checker", label: "Checkerboard" },
  { value: "grid", label: "Grid" },
];

/** Turns the generated declaration block into a React style object. */
function declarationsToStyle(css: string): CSSProperties {
  const style: Record<string, string> = {};
  for (const line of css.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed.endsWith(";")) continue;
    const colon = trimmed.indexOf(":");
    if (colon === -1) continue;
    const property = trimmed.slice(0, colon).trim();
    const value = trimmed.slice(colon + 1, -1).trim();
    const key = property.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
    style[key] = value;
  }
  return style as CSSProperties;
}

function RangeField({
  label,
  value,
  onChange,
  min = 0,
  max = 100,
  step = 1,
  suffix,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
}) {
  return (
    <Field label={`${label} — ${value}${suffix ?? ""}`}>
      <RangeInput value={value} min={min} max={max} step={step} onChange={onChange} suffix={suffix} />
    </Field>
  );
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
    <Field label={label}>
      <input
        type="color"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label={label}
        className="h-11 w-full cursor-pointer border-[3px] border-edge bg-card p-1"
      />
    </Field>
  );
}

export default function CssStyleGeneratorsTool() {
  const [mode, setMode] = useState<Mode>("glassmorphism");
  const [glass, setGlass] = useState({
    blur: 12,
    tint: "#ffffff",
    tintOpacity: 20,
    borderOpacity: 35,
    radius: 16,
  });
  const [neu, setNeu] = useState({
    distance: 6,
    blur: 12,
    intensity: 20,
    baseColor: "#e0e5ec",
    inset: false,
  });
  const [brutal, setBrutal] = useState({
    offset: 6,
    borderWidth: 3,
    background: "#ffcc00",
    shadowColor: "#23242f",
    radius: 0,
  });
  const [pattern, setPattern] = useState<{
    type: PatternType;
    size: number;
    colorA: string;
    colorB: string;
  }>({
    type: "stripes",
    size: 20,
    colorA: "#5b54e8",
    colorB: "#f6f1e7",
  });

  const css = useMemo(() => {
    switch (mode) {
      case "glassmorphism":
        return glassmorphismCss({
          blur: glass.blur,
          tint: glass.tint,
          tintOpacity: glass.tintOpacity / 100,
          borderOpacity: glass.borderOpacity / 100,
          radius: glass.radius,
        }).css;
      case "neumorphism":
        return neumorphismCss(neu).css;
      case "neo-brutalism":
        return neoBrutalismCss(brutal).css;
      case "pattern":
        return patternCss(pattern).css;
    }
  }, [mode, glass, neu, brutal, pattern]);

  const previewStyle = useMemo(() => declarationsToStyle(css), [css]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(css);
    } catch {
      // Clipboard may be blocked — the CSS textarea remains selectable.
    }
  }

  return (
    <ToolWidget>
      <div className="space-y-4">
        <Field label="Style">
          <Select
            value={mode}
            onChange={(event) => setMode(event.target.value as Mode)}
            aria-label="CSS style generator"
          >
            {MODES.map((entry) => (
              <option key={entry.value} value={entry.value}>
                {entry.label}
              </option>
            ))}
          </Select>
        </Field>

        <div
          className="relative flex min-h-52 items-center justify-center overflow-hidden border-[3px] border-edge bg-dither p-6"
          style={mode === "neumorphism" ? { backgroundColor: neu.baseColor } : undefined}
        >
          {mode === "glassmorphism" && (
            <div
              className="absolute inset-0"
              style={{ backgroundImage: "linear-gradient(135deg, #5b54e8, #22d3ee 50%, #f59e0b)" }}
              aria-hidden
            />
          )}
          <div
            className={
              mode === "pattern"
                ? "relative size-44"
                : "relative flex size-32 items-center justify-center"
            }
            style={previewStyle}
            aria-hidden
          >
            {mode !== "pattern" && (
              <span className="font-display text-display-sm text-ink">Aa</span>
            )}
          </div>
        </div>

        <OptionsPanel title="Style options">
          {mode === "glassmorphism" && (
            <>
              <RangeField
                label="Blur"
                value={glass.blur}
                min={0}
                max={40}
                suffix="px"
                onChange={(blur) => setGlass({ ...glass, blur })}
              />
              <RangeField
                label="Tint opacity"
                value={glass.tintOpacity}
                max={100}
                suffix="%"
                onChange={(tintOpacity) => setGlass({ ...glass, tintOpacity })}
              />
              <RangeField
                label="Border opacity"
                value={glass.borderOpacity}
                max={100}
                suffix="%"
                onChange={(borderOpacity) => setGlass({ ...glass, borderOpacity })}
              />
              <RangeField
                label="Radius"
                value={glass.radius}
                max={48}
                suffix="px"
                onChange={(radius) => setGlass({ ...glass, radius })}
              />
              <ColorField
                label="Tint"
                value={glass.tint}
                onChange={(tint) => setGlass({ ...glass, tint })}
              />
            </>
          )}

          {mode === "neumorphism" && (
            <>
              <RangeField
                label="Distance"
                value={neu.distance}
                max={20}
                suffix="px"
                onChange={(distance) => setNeu({ ...neu, distance })}
              />
              <RangeField
                label="Blur"
                value={neu.blur}
                max={40}
                suffix="px"
                onChange={(blur) => setNeu({ ...neu, blur })}
              />
              <RangeField
                label="Intensity"
                value={neu.intensity}
                max={40}
                onChange={(intensity) => setNeu({ ...neu, intensity })}
              />
              <ColorField
                label="Base color"
                value={neu.baseColor}
                onChange={(baseColor) => setNeu({ ...neu, baseColor })}
              />
              <div className="flex items-end pb-2">
                <Checkbox
                  checked={neu.inset}
                  onChange={(inset) => setNeu({ ...neu, inset })}
                  label="Inset shadows"
                />
              </div>
            </>
          )}

          {mode === "neo-brutalism" && (
            <>
              <RangeField
                label="Offset"
                value={brutal.offset}
                max={20}
                suffix="px"
                onChange={(offset) => setBrutal({ ...brutal, offset })}
              />
              <RangeField
                label="Border width"
                value={brutal.borderWidth}
                max={8}
                suffix="px"
                onChange={(borderWidth) => setBrutal({ ...brutal, borderWidth })}
              />
              <RangeField
                label="Radius"
                value={brutal.radius}
                max={32}
                suffix="px"
                onChange={(radius) => setBrutal({ ...brutal, radius })}
              />
              <ColorField
                label="Background"
                value={brutal.background}
                onChange={(background) => setBrutal({ ...brutal, background })}
              />
              <ColorField
                label="Shadow"
                value={brutal.shadowColor}
                onChange={(shadowColor) => setBrutal({ ...brutal, shadowColor })}
              />
            </>
          )}

          {mode === "pattern" && (
            <>
              <Field label="Pattern">
                <Select
                  value={pattern.type}
                  onChange={(event) =>
                    setPattern({ ...pattern, type: event.target.value as PatternType })
                  }
                  aria-label="Pattern type"
                >
                  {PATTERN_TYPES.map((entry) => (
                    <option key={entry.value} value={entry.value}>
                      {entry.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <RangeField
                label="Size"
                value={pattern.size}
                min={4}
                max={80}
                suffix="px"
                onChange={(size) => setPattern({ ...pattern, size })}
              />
              <ColorField
                label="Color A"
                value={pattern.colorA}
                onChange={(colorA) => setPattern({ ...pattern, colorA })}
              />
              <ColorField
                label="Color B"
                value={pattern.colorB}
                onChange={(colorB) => setPattern({ ...pattern, colorB })}
              />
            </>
          )}
        </OptionsPanel>

        <Field label="CSS">
          <TextArea
            value={css}
            readOnly
            className="code-area min-h-24 bg-canvas"
            spellCheck={false}
            aria-label="Generated CSS"
          />
        </Field>

        <Button onClick={copy}>Copy CSS</Button>
      </div>
    </ToolWidget>
  );
}
