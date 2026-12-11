"use client";

import { useState } from "react";
import { OptionsPanel, ToolWidget } from "@/components/tools/job-ui";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, RangeInput, SegmentedControl, TextArea } from "@/components/ui/form";

type GradientType = "linear" | "radial";

const PRESETS: Array<{ name: string; from: string; mid: string; to: string }> = [
  { name: "Sunset", from: "#ff7e5f", mid: "#feb47b", to: "#ffcc70" },
  { name: "Ocean", from: "#2b5876", mid: "#22d3ee", to: "#4e4376" },
  { name: "Candy", from: "#f953c6", mid: "#b91d73", to: "#7b1fa2" },
  { name: "Forest", from: "#134e5e", mid: "#3ca55c", to: "#71b280" },
];

export default function CssGradientTool() {
  const [type, setType] = useState<GradientType>("linear");
  const [angle, setAngle] = useState(135);
  const [from, setFrom] = useState("#6d5ef0");
  const [mid, setMid] = useState("#22d3ee");
  const [to, setTo] = useState("#f59e0b");
  const [useMid, setUseMid] = useState(true);

  const stops = useMid
    ? `${from} 0%, ${mid} 50%, ${to} 100%`
    : `${from} 0%, ${to} 100%`;
  const gradient =
    type === "linear"
      ? `linear-gradient(${angle}deg, ${stops})`
      : `radial-gradient(circle at 50% 50%, ${stops})`;
  const css = `background-image: ${gradient};`;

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
        <div
          className="h-48 w-full border-[3px] border-edge shadow-pixel sm:h-64"
          style={{ backgroundImage: gradient }}
          role="img"
          aria-label={`Gradient preview: ${gradient}`}
        />

        <SegmentedControl<GradientType>
          ariaLabel="Gradient type"
          value={type}
          onChange={setType}
          options={[
            { value: "linear", label: "Linear" },
            { value: "radial", label: "Radial" },
          ]}
        />

        <OptionsPanel title="Colors">
          <Field label={`From — ${from}`}>
            <input
              type="color"
              value={from}
              onChange={(event) => setFrom(event.target.value)}
              aria-label="Start color"
              className="h-11 w-full cursor-pointer border-[3px] border-edge bg-card p-1"
            />
          </Field>
          <Field label={`To — ${to}`}>
            <input
              type="color"
              value={to}
              onChange={(event) => setTo(event.target.value)}
              aria-label="End color"
              className="h-11 w-full cursor-pointer border-[3px] border-edge bg-card p-1"
            />
          </Field>
          <Field label={`Middle stop — ${mid}`}>
            <input
              type="color"
              value={mid}
              onChange={(event) => setMid(event.target.value)}
              disabled={!useMid}
              aria-label="Middle color"
              className="h-11 w-full cursor-pointer border-[3px] border-edge bg-card p-1 disabled:opacity-40"
            />
          </Field>
          <div className="flex items-end pb-2">
            <Checkbox checked={useMid} onChange={setUseMid} label="Use a middle color stop" />
          </div>
        </OptionsPanel>

        {type === "linear" && (
          <Field label={`Angle — ${angle}°`}>
            <RangeInput value={angle} min={0} max={360} onChange={setAngle} suffix="°" />
          </Field>
        )}

        <div>
          <p className="mb-2 font-display text-display-xs tracking-wide text-ink-soft uppercase">Presets</p>
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((preset) => (
              <button
                key={preset.name}
                type="button"
                onClick={() => {
                  setFrom(preset.from);
                  setMid(preset.mid);
                  setTo(preset.to);
                  setUseMid(true);
                }}
                className="flex items-center gap-2 border-[3px] border-edge bg-card px-3 py-2 font-display text-display-xs uppercase text-ink shadow-pixel-sm hover:bg-brand-soft"
              >
                <span
                  aria-hidden
                  className="size-4 border-2 border-edge"
                  style={{ backgroundImage: `linear-gradient(135deg, ${preset.from}, ${preset.mid}, ${preset.to})` }}
                />
                {preset.name}
              </button>
            ))}
          </div>
        </div>

        <Field label="CSS">
          <TextArea value={css} readOnly className="code-area min-h-24 bg-canvas" spellCheck={false} aria-label="Generated CSS" />
        </Field>

        <Button onClick={copy}>Copy CSS</Button>
      </div>
    </ToolWidget>
  );
}
