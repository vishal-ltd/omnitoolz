/** Color Studio helpers: WCAG contrast, palette generation, color-blindness simulation. */

import {
  contrastRatio as contrastRatioRgb,
  hslToRgb,
  parseHex,
  rgbToHsl,
  toHex,
  wcagGrade as wcagGradeRatio,
  type Rgb,
} from "./color";

export type PaletteScheme = "analogous" | "complementary" | "triadic" | "monochrome";

export type ColorBlindnessType = "protanopia" | "deuteranopia" | "tritanopia" | "achromatopsia";

export type WcagGrade = "AAA" | "AA" | "AA Large" | "Fail";

function requireRgb(hex: string): Rgb {
  const rgb = parseHex(hex);
  if (!rgb) throw new Error(`"${hex}" isn't a valid hex color.`);
  return rgb;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** sRGB channel (0–1) to linear light. */
function toLinear(channel: number): number {
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
}

/** Linear light back to an sRGB channel (0–255), clamped to the displayable gamut. */
function fromLinear(channel: number): number {
  const value = clamp(channel, 0, 1);
  const encoded = value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055;
  return encoded * 255;
}

/**
 * WCAG 2.2 relative luminance of a hex color (0 for black, 1 for white).
 * Same sRGB EOTF as ./color's internal luminance.
 */
export function relativeLuminance(hex: string): number {
  const { r, g, b } = requireRgb(hex);
  return 0.2126 * toLinear(r / 255) + 0.7152 * toLinear(g / 255) + 0.0722 * toLinear(b / 255);
}

/** WCAG contrast ratio (1..21) between two hex colors, in either order. */
export function contrastRatio(foregroundHex: string, backgroundHex: string): number {
  return contrastRatioRgb(requireRgb(foregroundHex), requireRgb(backgroundHex));
}

/**
 * WCAG grade for a contrast ratio. Normal text needs 4.5:1 for AA and 7:1 for
 * AAA; large text (18pt+, or 14pt bold) relaxes those to 3:1 and 4.5:1.
 */
export function wcagGrade(ratio: number, largeText = false): WcagGrade {
  if (!largeText) return wcagGradeRatio(ratio);
  if (ratio >= 4.5) return "AAA";
  if (ratio >= 3) return "AA";
  return "Fail";
}

/** Hue rotation per swatch; the middle stop is always the base hue. */
const SCHEME_HUES: Record<PaletteScheme, number[]> = {
  analogous: [-30, -15, 0, 15, 30],
  complementary: [180, 0, 0, 180, 0],
  triadic: [240, 120, 0, 120, 240],
  monochrome: [0, 0, 0, 0, 0],
};

/** Lightness offset per swatch, so every scheme reads as a usable ramp. */
const LIGHTNESS_STOPS = [-24, -12, 0, 12, 24];

/**
 * Five-color palette derived from a base hex. Hue rotates by scheme, lightness
 * follows a fixed ramp, and the base color itself is kept at the middle stop.
 */
export function generatePalette(baseHex: string, scheme: PaletteScheme): string[] {
  const rgb = requireRgb(baseHex);
  const base = toHex(rgb);
  const { h, s, l } = rgbToHsl(rgb);
  return SCHEME_HUES[scheme].map((hueOffset, index) => {
    const stop = LIGHTNESS_STOPS[index];
    if (hueOffset === 0 && stop === 0) return base;
    return toHex(hslToRgb({ h: h + hueOffset, s, l: clamp(l + stop, 6, 94) }));
  });
}

/**
 * Linear-RGB → LMS cone matrix used by the classic dichromacy simulations
 * (Smith–Pokorny-ish).
 */
const LMS_FROM_RGB: number[][] = [
  [17.8824, 43.5161, 4.11935],
  [3.45565, 27.1554, 3.86714],
  [0.0299566, 0.184309, 1.46709],
];

/** LMS → linear RGB (inverse of the matrix above). */
const RGB_FROM_LMS: number[][] = [
  [0.080944, -0.130504, 0.116721],
  [-0.0102485, 0.0540194, -0.113615],
  [-0.000365294, -0.00412163, 0.693513],
];

function multiply(
  matrix: number[][],
  vector: [number, number, number],
): [number, number, number] {
  return [
    matrix[0][0] * vector[0] + matrix[0][1] * vector[1] + matrix[0][2] * vector[2],
    matrix[1][0] * vector[0] + matrix[1][1] * vector[1] + matrix[1][2] * vector[2],
    matrix[2][0] * vector[0] + matrix[2][1] * vector[1] + matrix[2][2] * vector[2],
  ];
}

/**
 * Simulate dichromatic vision (severity 1.0) by projecting the color into LMS
 * cone space, collapsing the missing cone response, and converting back.
 * Achromatopsia keeps only luminance. The result is always a valid hex color.
 */
export function simulateColorBlindness(hex: string, type: ColorBlindnessType): string {
  const rgb = requireRgb(hex);
  const linear: [number, number, number] = [
    toLinear(rgb.r / 255),
    toLinear(rgb.g / 255),
    toLinear(rgb.b / 255),
  ];

  if (type === "achromatopsia") {
    const y = 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
    const channel = fromLinear(y);
    return toHex({ r: channel, g: channel, b: channel });
  }

  const [l, m, s] = multiply(LMS_FROM_RGB, linear);
  const simulated: [number, number, number] =
    type === "protanopia"
      ? [2.02344 * m - 2.52581 * s, m, s]
      : type === "deuteranopia"
        ? [l, 0.494207 * l + 1.24827 * s, s]
        : [l, m, -0.395913 * l + 0.801109 * m];

  const [r, g, b] = multiply(RGB_FROM_LMS, simulated);
  return toHex({ r: fromLinear(r), g: fromLinear(g), b: fromLinear(b) });
}
