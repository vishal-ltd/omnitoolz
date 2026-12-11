/** Pixel-diff math for the image comparison tool (pure, unit-testable). */

export interface DiffStats {
  /** Pixels compared (the shorter input wins). */
  pixels: number;
  /** Pixels where any channel differs by more than the threshold. */
  changedPixels: number;
  /** changedPixels / pixels, 0…1. */
  changedShare: number;
  /** Mean absolute channel delta across all compared channels, 0…255. */
  meanDelta: number;
  /** Largest absolute channel delta, 0…255. */
  maxDelta: number;
}

/** Compare whole RGBA pixels only; trailing partial pixels are ignored. */
function comparedLength(a: Uint8ClampedArray, b: Uint8ClampedArray): number {
  return Math.floor(Math.min(a.length, b.length) / 4) * 4;
}

/**
 * Per-pixel diff statistics between two RGBA buffers of the same size
 * (mismatched lengths compare the overlapping prefix).
 */
export function comparePixels(
  a: Uint8ClampedArray,
  b: Uint8ClampedArray,
  threshold = 0,
): DiffStats {
  const length = comparedLength(a, b);
  const pixels = length / 4;
  if (pixels === 0) {
    return { pixels: 0, changedPixels: 0, changedShare: 0, meanDelta: 0, maxDelta: 0 };
  }
  const limit = Number.isFinite(threshold) ? Math.max(0, threshold) : 0;
  let changedPixels = 0;
  let sum = 0;
  let maxDelta = 0;
  for (let index = 0; index < length; index += 4) {
    let changed = false;
    for (let channel = 0; channel < 4; channel++) {
      const delta = Math.abs(a[index + channel] - b[index + channel]);
      sum += delta;
      if (delta > maxDelta) maxDelta = delta;
      if (delta > limit) changed = true;
    }
    if (changed) changedPixels++;
  }
  return {
    pixels,
    changedPixels,
    changedShare: changedPixels / pixels,
    meanDelta: sum / (pixels * 4),
    maxDelta,
  };
}

/**
 * Visual difference image: the absolute channel delta (optionally amplified),
 * fully opaque so it can be drawn straight onto a canvas.
 */
export function differenceImage(
  a: Uint8ClampedArray,
  b: Uint8ClampedArray,
  amplify = 1,
): Uint8ClampedArray {
  const length = comparedLength(a, b);
  const output = new Uint8ClampedArray(length);
  const factor = Number.isFinite(amplify) ? Math.max(1, amplify) : 1;
  for (let index = 0; index < length; index += 4) {
    output[index] = Math.abs(a[index] - b[index]) * factor;
    output[index + 1] = Math.abs(a[index + 1] - b[index + 1]) * factor;
    output[index + 2] = Math.abs(a[index + 2] - b[index + 2]) * factor;
    output[index + 3] = 255;
  }
  return output;
}
