"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { OptionsPanel, ToolWidget } from "@/components/tools/job-ui";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, RangeInput, Select, TextArea } from "@/components/ui/form";
import {
  CODE_IMAGE_FONT_STACK,
  computeCodeImageLayout,
  type CodeImageLayout,
  type CodeImageOptions,
} from "@/lib/code-image";

type Theme = "dark" | "light";

interface ThemePalette {
  background: string;
  text: string;
  gutter: string;
  chrome: string;
  chromeEdge: string;
  dots: [string, string, string];
}

const THEMES: Record<Theme, ThemePalette> = {
  dark: {
    background: "#15161f",
    text: "#ece9dc",
    gutter: "#6d6e85",
    chrome: "#23242f",
    chromeEdge: "#3a3b4c",
    dots: ["#ff6b61", "#f2b33d", "#45c883"],
  },
  light: {
    background: "#fcfaf0",
    text: "#23242f",
    gutter: "#8a8a99",
    chrome: "#e9e4d3",
    chromeEdge: "#c9c3ae",
    dots: ["#d64545", "#d99b2b", "#2f9e63"],
  },
};

const DEFAULT_CODE = [
  "export function fibonacci(n: number): number {",
  "  if (n < 2) return n;",
  "  return fibonacci(n - 1) + fibonacci(n - 2);",
  "}",
  "",
  "console.log(fibonacci(10));",
].join("\n");

/** Render at 2x so the downloaded PNG stays crisp on high-density screens. */
const RENDER_SCALE = 2;

function drawCodeImage(canvas: HTMLCanvasElement, layout: CodeImageLayout, theme: Theme) {
  const palette = THEMES[theme];
  canvas.width = layout.width * RENDER_SCALE;
  canvas.height = layout.height * RENDER_SCALE;
  canvas.style.width = `${layout.width}px`;
  canvas.style.height = `${layout.height}px`;

  const context = canvas.getContext("2d");
  if (!context) return;
  context.scale(RENDER_SCALE, RENDER_SCALE);

  context.fillStyle = palette.background;
  context.fillRect(0, 0, layout.width, layout.height);

  if (layout.chromeHeight > 0) {
    context.fillStyle = palette.chrome;
    context.fillRect(0, 0, layout.width, layout.chromeHeight);
    context.fillStyle = palette.chromeEdge;
    context.fillRect(0, layout.chromeHeight - 2, layout.width, 2);
    const radius = Math.max(3, Math.round(layout.fontSize * 0.3));
    const centerY = layout.chromeHeight / 2;
    palette.dots.forEach((color, index) => {
      context.fillStyle = color;
      context.beginPath();
      context.arc(layout.padding + radius + index * radius * 3, centerY, radius, 0, Math.PI * 2);
      context.fill();
    });
  }

  context.font = `${layout.fontSize}px ${CODE_IMAGE_FONT_STACK}`;
  context.textBaseline = "top";
  layout.lines.forEach((line, index) => {
    const y = layout.codeY + index * layout.lineHeight;
    if (layout.gutterWidth > 0) {
      context.fillStyle = palette.gutter;
      context.textAlign = "right";
      context.fillText(String(index + 1), layout.codeX - layout.charWidth, y);
    }
    context.fillStyle = palette.text;
    context.textAlign = "left";
    context.fillText(line, layout.codeX, y);
  });
}

export default function CodeToImageTool() {
  const [code, setCode] = useState(DEFAULT_CODE);
  const [theme, setTheme] = useState<Theme>("dark");
  const [fontSize, setFontSize] = useState(14);
  const [padding, setPadding] = useState(16);
  const [lineNumbers, setLineNumbers] = useState(true);
  const [windowChrome, setWindowChrome] = useState(true);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const options = useMemo<CodeImageOptions>(
    () => ({ fontSize, padding, lineNumbers, windowChrome }),
    [fontSize, padding, lineNumbers, windowChrome],
  );
  const layout = useMemo(() => computeCodeImageLayout(code, options), [code, options]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas) drawCodeImage(canvas, layout, theme);
  }, [layout, theme]);

  function downloadPng() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = "code-snippet.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  function reset() {
    setCode(DEFAULT_CODE);
    setTheme("dark");
    setFontSize(14);
    setPadding(16);
    setLineNumbers(true);
    setWindowChrome(true);
  }

  return (
    <ToolWidget>
      <div className="space-y-4">
        <Field label="Code">
          <TextArea
            value={code}
            onChange={(event) => setCode(event.target.value)}
            placeholder="Paste a snippet…"
            className="code-area min-h-40"
            spellCheck={false}
            aria-label="Code to render"
          />
        </Field>

        <OptionsPanel title="Appearance">
          <Field label="Theme">
            <Select
              value={theme}
              onChange={(event) => setTheme(event.target.value as Theme)}
              aria-label="Image theme"
            >
              <option value="dark">Dark</option>
              <option value="light">Light</option>
            </Select>
          </Field>
          <Field label="Font size" hint="Monospace, 8–32 px">
            <RangeInput value={fontSize} min={8} max={32} onChange={setFontSize} suffix="px" />
          </Field>
          <Field label="Padding" hint="Space around the snippet">
            <RangeInput value={padding} min={0} max={64} step={4} onChange={setPadding} suffix="px" />
          </Field>
          <div className="flex flex-col justify-center gap-1">
            <Checkbox label="Line numbers" checked={lineNumbers} onChange={setLineNumbers} />
            <Checkbox label="Window chrome" checked={windowChrome} onChange={setWindowChrome} />
          </div>
        </OptionsPanel>

        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={downloadPng}>Download PNG</Button>
          <Button variant="ghost" onClick={reset}>
            Reset
          </Button>
          <span className="font-body text-base text-ink-soft tabular-nums">
            {layout.width} × {layout.height} px · {layout.lines.length} line
            {layout.lines.length === 1 ? "" : "s"}
          </span>
        </div>

        <div className="overflow-auto border-[3px] border-edge bg-canvas p-3">
          <canvas ref={canvasRef} role="img" aria-label="Code snippet preview" />
        </div>
      </div>
    </ToolWidget>
  );
}
