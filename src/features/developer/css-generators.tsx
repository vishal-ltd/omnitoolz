"use client";

import { useMemo, useState } from "react";
import { ToolWidget } from "@/components/tools/job-ui";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, RangeInput, SegmentedControl, Select, TextArea, TextInput } from "@/components/ui/form";
import {
  aspectRatio,
  borderRadiusCss,
  boxShadowCss,
  clampCss,
  pxToRem,
  remToPx,
  textShadowCss,
} from "@/lib/css-generators";

type Mode = "shadow" | "text-shadow" | "radius" | "clamp" | "rem" | "aspect";

const MODES: Array<{ value: Mode; label: string }> = [
  { value: "shadow", label: "Box shadow" },
  { value: "text-shadow", label: "Text shadow" },
  { value: "radius", label: "Border radius" },
  { value: "clamp", label: "Clamp / fluid size" },
  { value: "rem", label: "px ↔ rem" },
  { value: "aspect", label: "Aspect ratio" },
];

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

export default function CssGeneratorsTool() {
  const [mode, setMode] = useState<Mode>("shadow");
  const [shadow, setShadow] = useState({ x: 4, y: 4, blur: 0, spread: 0, color: "#23242f", inset: false });
  const [textShadow, setTextShadow] = useState({ x: 2, y: 2, blur: 0, color: "#5b54e8" });
  const [radius, setRadius] = useState({ tl: 8, tr: 8, br: 8, bl: 8 });
  const [clampValues, setClampValues] = useState({ min: 16, preferred: 24, max: 32 });
  const [remValues, setRemValues] = useState({ value: 16, base: 16, direction: "px-to-rem" as "px-to-rem" | "rem-to-px" });
  const [aspectValues, setAspectValues] = useState({ width: 1920, height: 1080 });

  const css = useMemo(() => {
    switch (mode) {
      case "shadow":
        return `box-shadow: ${boxShadowCss(shadow)};`;
      case "text-shadow":
        return `text-shadow: ${textShadowCss(textShadow.x, textShadow.y, textShadow.blur, textShadow.color)};`;
      case "radius":
        return `border-radius: ${borderRadiusCss(radius.tl, radius.tr, radius.br, radius.bl)};`;
      case "clamp":
        return `font-size: ${clampCss(clampValues.min, clampValues.preferred, clampValues.max)};`;
      case "rem":
        return remValues.direction === "px-to-rem"
          ? `${pxToRem(remValues.value, remValues.base)}rem`
          : `${remToPx(remValues.value, remValues.base)}px`;
      case "aspect":
        return aspectRatio(aspectValues.width, aspectValues.height).css;
    }
  }, [mode, shadow, textShadow, radius, clampValues, remValues, aspectValues]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(css);
    } catch {
      // Clipboard may be blocked.
    }
  }

  return (
    <ToolWidget>
      <div className="space-y-4">
        <Field label="Generator">
          <Select value={mode} onChange={(event) => setMode(event.target.value as Mode)} aria-label="CSS generator">
            {MODES.map((entry) => (
              <option key={entry.value} value={entry.value}>
                {entry.label}
              </option>
            ))}
          </Select>
        </Field>

        <div className="flex min-h-44 items-center justify-center border-[3px] border-edge bg-dither p-6">
          {mode === "shadow" && (
            <div className="size-28 border-[3px] border-edge bg-card" style={{ boxShadow: boxShadowCss(shadow) }} aria-hidden />
          )}
          {mode === "text-shadow" && (
            <p
              className="font-display text-display-md text-ink"
              style={{ textShadow: textShadowCss(textShadow.x, textShadow.y, textShadow.blur, textShadow.color) }}
            >
              OMNITOOLZ
            </p>
          )}
          {mode === "radius" && (
            <div
              className="size-28 border-[3px] border-edge bg-brand-soft"
              style={{ borderRadius: borderRadiusCss(radius.tl, radius.tr, radius.br, radius.bl) }}
              aria-hidden
            />
          )}
          {mode === "clamp" && (
            <p className="font-body text-ink" style={{ fontSize: clampCss(clampValues.min, clampValues.preferred, clampValues.max) }}>
              Responsive text
            </p>
          )}
          {mode === "rem" && (
            <p className="font-body text-2xl text-ink">
              {remValues.value}
              {remValues.direction === "px-to-rem" ? "px" : "rem"} ={" "}
              <strong className="text-brand">
                {remValues.direction === "px-to-rem"
                  ? `${pxToRem(remValues.value, remValues.base)}rem`
                  : `${remToPx(remValues.value, remValues.base)}px`}
              </strong>
            </p>
          )}
          {mode === "aspect" && (
            <div className="flex flex-col items-center gap-2">
              <div
                className="w-56 border-[3px] border-edge bg-brand-soft"
                style={{ aspectRatio: `${aspectValues.width} / ${aspectValues.height}` }}
                aria-hidden
              />
              <p className="font-body text-lg text-ink-soft">
                {aspectValues.width} × {aspectValues.height}
              </p>
            </div>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {mode === "shadow" && (
            <>
              <RangeField label="X" value={shadow.x} min={-50} max={50} onChange={(x) => setShadow({ ...shadow, x })} suffix="px" />
              <RangeField label="Y" value={shadow.y} min={-50} max={50} onChange={(y) => setShadow({ ...shadow, y })} suffix="px" />
              <RangeField label="Blur" value={shadow.blur} min={0} max={80} onChange={(blur) => setShadow({ ...shadow, blur })} suffix="px" />
              <RangeField label="Spread" value={shadow.spread} min={-50} max={50} onChange={(spread) => setShadow({ ...shadow, spread })} suffix="px" />
              <Field label="Color">
                <input
                  type="color"
                  value={shadow.color}
                  onChange={(event) => setShadow({ ...shadow, color: event.target.value })}
                  aria-label="Shadow color"
                  className="h-11 w-full cursor-pointer border-[3px] border-edge bg-card p-1"
                />
              </Field>
              <div className="flex items-end pb-2">
                <Checkbox checked={shadow.inset} onChange={(inset) => setShadow({ ...shadow, inset })} label="Inset shadow" />
              </div>
            </>
          )}

          {mode === "text-shadow" && (
            <>
              <RangeField label="X" value={textShadow.x} min={-20} max={20} onChange={(x) => setTextShadow({ ...textShadow, x })} suffix="px" />
              <RangeField label="Y" value={textShadow.y} min={-20} max={20} onChange={(y) => setTextShadow({ ...textShadow, y })} suffix="px" />
              <RangeField label="Blur" value={textShadow.blur} min={0} max={40} onChange={(blur) => setTextShadow({ ...textShadow, blur })} suffix="px" />
              <Field label="Color">
                <input
                  type="color"
                  value={textShadow.color}
                  onChange={(event) => setTextShadow({ ...textShadow, color: event.target.value })}
                  aria-label="Text shadow color"
                  className="h-11 w-full cursor-pointer border-[3px] border-edge bg-card p-1"
                />
              </Field>
            </>
          )}

          {mode === "radius" && (
            <>
              <RangeField label="Top left" value={radius.tl} max={150} onChange={(tl) => setRadius({ ...radius, tl })} suffix="px" />
              <RangeField label="Top right" value={radius.tr} max={150} onChange={(tr) => setRadius({ ...radius, tr })} suffix="px" />
              <RangeField label="Bottom right" value={radius.br} max={150} onChange={(br) => setRadius({ ...radius, br })} suffix="px" />
              <RangeField label="Bottom left" value={radius.bl} max={150} onChange={(bl) => setRadius({ ...radius, bl })} suffix="px" />
            </>
          )}

          {mode === "clamp" && (
            <>
              <RangeField label="Minimum" value={clampValues.min} max={200} onChange={(min) => setClampValues({ ...clampValues, min })} suffix="px" />
              <RangeField label="Preferred" value={clampValues.preferred} max={200} onChange={(preferred) => setClampValues({ ...clampValues, preferred })} suffix="px" />
              <RangeField label="Maximum" value={clampValues.max} max={200} onChange={(max) => setClampValues({ ...clampValues, max })} suffix="px" />
            </>
          )}

          {mode === "rem" && (
            <>
              <Field label="Direction">
                <SegmentedControl
                  ariaLabel="Conversion direction"
                  value={remValues.direction}
                  onChange={(direction) => setRemValues({ ...remValues, direction })}
                  options={[
                    { value: "px-to-rem", label: "px → rem" },
                    { value: "rem-to-px", label: "rem → px" },
                  ]}
                />
              </Field>
              <RangeField label={remValues.direction === "px-to-rem" ? "Pixels" : "Rem"} value={remValues.value} max={200} step={0.5} onChange={(value) => setRemValues({ ...remValues, value })} />
              <RangeField label="Root font size" value={remValues.base} min={8} max={32} onChange={(base) => setRemValues({ ...remValues, base })} suffix="px" />
            </>
          )}

          {mode === "aspect" && (
            <>
              <Field label="Width">
                <TextInput
                  type="number"
                  min={1}
                  value={aspectValues.width}
                  onChange={(event) => setAspectValues({ ...aspectValues, width: Math.max(1, Number(event.target.value) || 1) })}
                  aria-label="Width"
                />
              </Field>
              <Field label="Height">
                <TextInput
                  type="number"
                  min={1}
                  value={aspectValues.height}
                  onChange={(event) => setAspectValues({ ...aspectValues, height: Math.max(1, Number(event.target.value) || 1) })}
                  aria-label="Height"
                />
              </Field>
            </>
          )}
        </div>

        <Field label="CSS">
          <TextArea value={css} readOnly className="code-area min-h-20 bg-canvas" spellCheck={false} aria-label="Generated CSS" />
        </Field>

        <Button onClick={copy}>Copy CSS</Button>
      </div>
    </ToolWidget>
  );
}
