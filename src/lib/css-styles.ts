/** Pure CSS string builders for the style generator tool. */

import { hslToRgb, parseHex, rgbToHsl, toHex } from "./color";

export type PatternType = "stripes" | "dots" | "checker" | "grid";

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Whole, non-negative pixels; NaN and negatives collapse to 0. */
function px(value: number): number {
  return Math.max(0, Math.round(Number.isFinite(value) ? value : 0));
}

/** Alpha clamped to 0..1, rounded to 3 decimals to keep the output tidy. */
function clampAlpha(value: number): number {
  const clamped = clamp(Number.isFinite(value) ? value : 0, 0, 1);
  return Math.round(clamped * 1000) / 1000;
}

/**
 * Hex (3 or 6 digits, with or without #) to an rgba() string.
 * An unreadable color falls back to black so the declaration stays valid.
 */
export function hexToRgba(hex: string, alpha: number): string {
  const rgb = parseHex(hex) ?? { r: 0, g: 0, b: 0 };
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${clampAlpha(alpha)})`;
}

/** Frosted panel: translucent tint, backdrop blur, hairline border, rounded corners. */
export function glassmorphismCss(options: {
  blur: number;
  tint: string;
  tintOpacity: number;
  borderOpacity: number;
  radius: number;
}): { css: string } {
  const { blur, tint, tintOpacity, borderOpacity, radius } = options;
  return {
    css: [
      `background: ${hexToRgba(tint, tintOpacity)};`,
      `backdrop-filter: blur(${px(blur)}px);`,
      `border: 1px solid ${hexToRgba(tint, borderOpacity)};`,
      `border-radius: ${px(radius)}px;`,
    ].join("\n"),
  };
}

/** Soft extruded panel: one light and one dark shadow around the base color. */
export function neumorphismCss(options: {
  distance: number;
  blur: number;
  intensity: number;
  baseColor: string;
  inset: boolean;
}): { css: string } {
  const base = parseHex(options.baseColor) ?? { r: 224, g: 229, b: 236 };
  const hsl = rgbToHsl(base);
  // Intensity is 0..100; half of it moves each shadow's lightness in points.
  const delta = clamp(options.intensity, 0, 100) / 2;
  const light = toHex(hslToRgb({ ...hsl, l: Math.min(100, hsl.l + delta) }));
  const dark = toHex(hslToRgb({ ...hsl, l: Math.max(0, hsl.l - delta) }));
  const distance = px(options.distance);
  const blur = px(options.blur);
  const prefix = options.inset ? "inset " : "";
  return {
    css: [
      `background: ${toHex(base)};`,
      `box-shadow: ${prefix}${distance}px ${distance}px ${blur}px ${dark}, ${prefix}${-distance}px ${-distance}px ${blur}px ${light};`,
    ].join("\n"),
  };
}

/** Chunky comic panel: hard offset shadow, thick border, flat background. */
export function neoBrutalismCss(options: {
  offset: number;
  borderWidth: number;
  background: string;
  shadowColor: string;
  radius: number;
}): { css: string } {
  const { offset, borderWidth, background, shadowColor, radius } = options;
  const shift = px(offset);
  return {
    css: [
      `background: ${background};`,
      `border: ${px(borderWidth)}px solid ${shadowColor};`,
      `border-radius: ${px(radius)}px;`,
      `box-shadow: ${shift}px ${shift}px 0 0 ${shadowColor};`,
    ].join("\n"),
  };
}

function patternImage(type: PatternType, size: number, colorA: string, colorB: string): string {
  const half = Math.max(1, Math.round(size / 2));
  const dot = Math.max(1, Math.round(size / 4));
  switch (type) {
    case "stripes":
      return `repeating-linear-gradient(45deg, ${colorA} 0 ${half}px, ${colorB} ${half}px ${size}px)`;
    case "dots":
      return `radial-gradient(circle, ${colorA} ${dot}px, ${colorB} ${dot}px)`;
    case "checker":
      return `conic-gradient(${colorA} 25%, ${colorB} 0 50%, ${colorA} 0 75%, ${colorB} 0)`;
    case "grid":
      return `linear-gradient(${colorA} 1px, transparent 1px), linear-gradient(90deg, ${colorA} 1px, transparent 1px)`;
  }
}

/** Tiling background pattern; size drives both the tile and background-size. */
export function patternCss(options: {
  type: PatternType;
  size: number;
  colorA: string;
  colorB: string;
}): { backgroundImage: string; backgroundSize: string; css: string } {
  const size = Math.max(2, px(options.size));
  const backgroundImage = patternImage(options.type, size, options.colorA, options.colorB);
  const backgroundSize = `${size}px ${size}px`;
  const css = [
    ...(options.type === "grid" ? [`background-color: ${options.colorB};`] : []),
    `background-image: ${backgroundImage};`,
    `background-size: ${backgroundSize};`,
  ].join("\n");
  return { backgroundImage, backgroundSize, css };
}
