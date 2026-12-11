"use client";

import { Download } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { OptionsPanel, ToolWidget } from "@/components/tools/job-ui";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, RangeInput, Select, TextInput } from "@/components/ui/form";
import { encodeBarcode, type BarcodeType } from "@/lib/barcode";
import { downloadBlob } from "@/lib/utils";

type Encoded = { bits: number[]; text: string };
type Outcome = { encoded: Encoded | null; error: string | null };

const TYPE_META: Record<BarcodeType, { label: string; placeholder: string; hint: string }> = {
  code39: {
    label: "Code 39",
    placeholder: "HELLO-123",
    hint: "0-9, A-Z, space and - . $ / + % — letters are uppercased.",
  },
  ean13: {
    label: "EAN-13",
    placeholder: "4006381333931",
    hint: "12 digits (check digit added) or 13 with a valid check digit.",
  },
  upca: {
    label: "UPC-A",
    placeholder: "036000291452",
    hint: "11 digits (check digit added) or 12 with a valid check digit.",
  },
};

const TYPES: BarcodeType[] = ["code39", "ean13", "upca"];
const QUIET_ZONE = 10;
const PADDING = 12;
const colorInputClass = "h-11 w-full cursor-pointer border-[3px] border-edge bg-card p-1 shadow-pixel-sm";

export default function BarcodeGeneratorTool() {
  const [type, setType] = useState<BarcodeType>("code39");
  const [value, setValue] = useState("");
  const [barHeight, setBarHeight] = useState(80);
  const [barWidth, setBarWidth] = useState(2);
  const [showText, setShowText] = useState(true);
  const [foreground, setForeground] = useState("#111827");
  const [background, setBackground] = useState("#ffffff");
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const meta = TYPE_META[type];

  const outcome = useMemo<Outcome>(() => {
    const trimmed = value.trim();
    if (trimmed.length === 0) return { encoded: null, error: null };
    try {
      return { encoded: encodeBarcode(type, trimmed), error: null };
    } catch (err) {
      return { encoded: null, error: err instanceof Error ? err.message : "That barcode couldn't be generated." };
    }
  }, [type, value]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;

    const { encoded } = outcome;
    const textHeight = showText ? Math.max(18, Math.round(barHeight / 4) + 4) : 0;
    const modules = encoded?.bits.length ?? 60;
    const width = Math.max(240, (modules + QUIET_ZONE * 2) * barWidth);
    const height = PADDING * 2 + barHeight + textHeight;

    canvas.width = width;
    canvas.height = height;
    // Barcode modules are hard edges — never let the canvas blur them.
    context.imageSmoothingEnabled = false;
    context.fillStyle = background;
    context.fillRect(0, 0, width, height);
    if (!encoded) return;

    context.fillStyle = foreground;
    encoded.bits.forEach((bit, index) => {
      if (bit === 1) {
        context.fillRect((QUIET_ZONE + index) * barWidth, PADDING, barWidth, barHeight);
      }
    });

    if (showText) {
      context.fillStyle = foreground;
      context.font = `600 ${Math.max(12, Math.round(barHeight / 4))}px ui-monospace, monospace`;
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(encoded.text, width / 2, PADDING + barHeight + textHeight / 2);
    }
  }, [outcome, barHeight, barWidth, showText, foreground, background]);

  function download() {
    const canvas = canvasRef.current;
    if (!canvas || !outcome.encoded) return;
    canvas.toBlob((blob) => {
      if (blob) downloadBlob(blob, `barcode-${type}.png`);
    }, "image/png");
  }

  return (
    <ToolWidget>
      <div className="space-y-4">
        <OptionsPanel title="Barcode">
          <Field label="Type">
            <Select value={type} onChange={(event) => setType(event.target.value as BarcodeType)} aria-label="Barcode type">
              {TYPES.map((option) => (
                <option key={option} value={option}>
                  {TYPE_META[option].label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Value" hint={meta.hint}>
            <TextInput
              value={value}
              onChange={(event) => setValue(event.target.value)}
              placeholder={meta.placeholder}
              aria-label="Barcode value"
            />
          </Field>
        </OptionsPanel>

        <OptionsPanel title="Appearance">
          <Field label="Bar height">
            <RangeInput value={barHeight} min={40} max={200} onChange={setBarHeight} suffix="px" />
          </Field>
          <Field label="Bar width">
            <RangeInput value={barWidth} min={1} max={4} onChange={setBarWidth} suffix="px" />
          </Field>
          <Field label="Foreground">
            <input
              type="color"
              value={foreground}
              onChange={(event) => setForeground(event.target.value)}
              className={colorInputClass}
              aria-label="Foreground color"
            />
          </Field>
          <Field label="Background">
            <input
              type="color"
              value={background}
              onChange={(event) => setBackground(event.target.value)}
              className={colorInputClass}
              aria-label="Background color"
            />
          </Field>
          <Checkbox label="Show text under the bars" checked={showText} onChange={setShowText} />
        </OptionsPanel>

        <div className="space-y-3">
          <div className="flex justify-center border-[3px] border-edge bg-white p-4 shadow-[5px_5px_0_0_var(--color-shadow)]">
            <canvas ref={canvasRef} className="block h-auto max-w-full" aria-label="Barcode preview" />
          </div>

          {outcome.encoded && (
            <p className="font-body text-lg text-ink-soft">
              Encoded: <span className="font-mono text-ink">{outcome.encoded.text}</span>
            </p>
          )}

          {outcome.error && (
            <p className="border-[3px] border-err bg-err-soft px-4 py-2.5 font-body text-lg text-ink shadow-pixel-sm" role="alert">
              {outcome.error}
            </p>
          )}

          <Button onClick={download} disabled={!outcome.encoded}>
            <Download className="size-4" aria-hidden />
            Download PNG
          </Button>
        </div>
      </div>
    </ToolWidget>
  );
}
