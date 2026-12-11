/** Image palette / transparency analysis (pure, unit-testable). */

export interface PaletteColor {
  hex: string;
  /** Share of the visible pixels, 0…1. */
  share: number;
  count: number;
}

function toHex(r: number, g: number, b: number): string {
  return `#${[r, g, b].map((value) => Math.round(value).toString(16).padStart(2, "0")).join("")}`;
}

/** Average color over visible (non-transparent) pixels. */
export function averageColor(data: Uint8ClampedArray): { hex: string; rgb: [number, number, number] } {
  let r = 0;
  let g = 0;
  let b = 0;
  let count = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 8) continue;
    r += data[i];
    g += data[i + 1];
    b += data[i + 2];
    count++;
  }
  if (count === 0) return { hex: "#000000", rgb: [0, 0, 0] };
  const rgb: [number, number, number] = [r / count, g / count, b / count];
  return { hex: toHex(...rgb), rgb };
}

export function hasTransparency(data: Uint8ClampedArray): boolean {
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 255) return true;
  }
  return false;
}

/**
 * Dominant colors via 4-bit-per-channel buckets (4096 max), keeping the
 * average of the real colors in each bucket so the swatch isn't banded.
 */
export function extractPalette(data: Uint8ClampedArray, maxColors = 8): PaletteColor[] {
  const buckets = new Map<number, { r: number; g: number; b: number; count: number }>();
  let visible = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 8) continue;
    visible++;
    const key = ((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4);
    const bucket = buckets.get(key) ?? { r: 0, g: 0, b: 0, count: 0 };
    bucket.r += data[i];
    bucket.g += data[i + 1];
    bucket.b += data[i + 2];
    bucket.count++;
    buckets.set(key, bucket);
  }
  if (visible === 0) return [];
  return [...buckets.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, Math.max(1, maxColors))
    .map((bucket) => ({
      hex: toHex(bucket.r / bucket.count, bucket.g / bucket.count, bucket.b / bucket.count),
      share: bucket.count / visible,
      count: bucket.count,
    }));
}
