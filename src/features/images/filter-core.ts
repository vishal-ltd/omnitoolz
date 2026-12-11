/**
 * Pixel filter engine (pure, unit-testable, no DOM). Operates in place on an
 * ImageData-shaped buffer, so the same code powers the downscaled preview and
 * the full-resolution export.
 */

export interface PixelBuffer {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

export type FilterId =
  | "grayscale"
  | "sepia"
  | "invert"
  | "blur"
  | "sharpen"
  | "emboss"
  | "edge"
  | "threshold"
  | "posterize"
  | "duotone"
  | "halftone"
  | "vignette"
  | "grain"
  | "hue"
  | "pixelate";

export interface FilterSettings {
  id: FilterId;
  /** Blur radius, halftone cell or pixelate block size, in pixels. */
  radius: number;
  /** Sharpen amount, vignette or grain strength (0…1). */
  strength: number;
  /** Threshold cutoff (0…255). */
  level: number;
  /** Posterize steps (2…16). */
  levels: number;
  dark: string;
  light: string;
  /** Hue rotation in degrees. */
  hue: number;
}

export const DEFAULT_FILTER_SETTINGS: FilterSettings = {
  id: "grayscale",
  radius: 4,
  strength: 0.6,
  level: 128,
  levels: 6,
  dark: "#1b1b2f",
  light: "#f2b824",
  hue: 90,
};

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").trim();
  const full = clean.length === 3 ? clean.split("").map((char) => char + char).join("") : clean;
  if (!/^[0-9a-f]{6}$/i.test(full)) return [0, 0, 0];
  const value = Number.parseInt(full, 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function clampByte(value: number): number {
  return value < 0 ? 0 : value > 255 ? 255 : Math.round(value);
}

function luminance(r: number, g: number, b: number): number {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

function forEachPixel(buffer: PixelBuffer, fn: (r: number, g: number, b: number) => [number, number, number]): void {
  const { data } = buffer;
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b] = fn(data[i], data[i + 1], data[i + 2]);
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
  }
}

function grayscale(buffer: PixelBuffer): void {
  forEachPixel(buffer, (r, g, b) => {
    const value = luminance(r, g, b);
    return [value, value, value];
  });
}

function sepia(buffer: PixelBuffer): void {
  forEachPixel(buffer, (r, g, b) => [
    clampByte(0.393 * r + 0.769 * g + 0.189 * b),
    clampByte(0.349 * r + 0.686 * g + 0.168 * b),
    clampByte(0.272 * r + 0.534 * g + 0.131 * b),
  ]);
}

function invert(buffer: PixelBuffer): void {
  forEachPixel(buffer, (r, g, b) => [255 - r, 255 - g, 255 - b]);
}

/** Separable box blur with clamped edges; alpha is blurred too so cutouts soften. */
function blur(buffer: PixelBuffer, radius: number): void {
  const r = Math.max(0, Math.round(radius));
  if (r === 0) return;
  const { width, height, data } = buffer;
  const window = r * 2 + 1;
  const temp = new Uint8ClampedArray(data);
  const clamp = (value: number, max: number) => (value < 0 ? 0 : value > max ? max : value);

  // Horizontal pass: data → temp
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let channel = 0; channel < 4; channel++) {
      let sum = 0;
      for (let x = -r; x <= r; x++) sum += data[(row + clamp(x, width - 1)) * 4 + channel];
      for (let x = 0; x < width; x++) {
        temp[(row + x) * 4 + channel] = sum / window;
        sum -= data[(row + clamp(x - r, width - 1)) * 4 + channel];
        sum += data[(row + clamp(x + r + 1, width - 1)) * 4 + channel];
      }
    }
  }
  // Vertical pass: temp → data
  for (let x = 0; x < width; x++) {
    for (let channel = 0; channel < 4; channel++) {
      let sum = 0;
      for (let y = -r; y <= r; y++) sum += temp[(clamp(y, height - 1) * width + x) * 4 + channel];
      for (let y = 0; y < height; y++) {
        data[(y * width + x) * 4 + channel] = sum / window;
        sum -= temp[(clamp(y - r, height - 1) * width + x) * 4 + channel];
        sum += temp[(clamp(y + r + 1, height - 1) * width + x) * 4 + channel];
      }
    }
  }
}

function sharpen(buffer: PixelBuffer, amount: number): void {
  if (amount <= 0) return;
  const { width, height, data } = buffer;
  const copy = new Uint8ClampedArray(data);
  const at = (x: number, y: number, channel: number) =>
    copy[(Math.min(height - 1, Math.max(0, y)) * width + Math.min(width - 1, Math.max(0, x))) * 4 + channel];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = (y * width + x) * 4;
      for (let channel = 0; channel < 3; channel++) {
        const center = at(x, y, channel);
        const neighbors = at(x - 1, y, channel) + at(x + 1, y, channel) + at(x, y - 1, channel) + at(x, y + 1, channel);
        data[index + channel] = center + amount * (4 * center - neighbors);
      }
    }
  }
}

function emboss(buffer: PixelBuffer): void {
  const { width, height, data } = buffer;
  const copy = new Uint8ClampedArray(data);
  const lum = (x: number, y: number) => {
    const index = (Math.min(height - 1, Math.max(0, y)) * width + Math.min(width - 1, Math.max(0, x))) * 4;
    return luminance(copy[index], copy[index + 1], copy[index + 2]);
  };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const value = clampByte(
        128 -
        2 * lum(x - 1, y - 1) -
        lum(x, y - 1) -
        lum(x - 1, y) +
        lum(x + 1, y) +
        lum(x, y + 1) +
        2 * lum(x + 1, y + 1),
      );
      const index = (y * width + x) * 4;
      data[index] = value;
      data[index + 1] = value;
      data[index + 2] = value;
    }
  }
}

function edge(buffer: PixelBuffer): void {
  const { width, height, data } = buffer;
  const copy = new Uint8ClampedArray(data);
  const lum = (x: number, y: number) => {
    const index = (Math.min(height - 1, Math.max(0, y)) * width + Math.min(width - 1, Math.max(0, x))) * 4;
    return luminance(copy[index], copy[index + 1], copy[index + 2]);
  };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const gx =
        -lum(x - 1, y - 1) + lum(x + 1, y - 1) +
        -2 * lum(x - 1, y) + 2 * lum(x + 1, y) +
        -lum(x - 1, y + 1) + lum(x + 1, y + 1);
      const gy =
        -lum(x - 1, y - 1) - 2 * lum(x, y - 1) - lum(x + 1, y - 1) +
        lum(x - 1, y + 1) + 2 * lum(x, y + 1) + lum(x + 1, y + 1);
      const value = clampByte(Math.hypot(gx, gy));
      const index = (y * width + x) * 4;
      data[index] = value;
      data[index + 1] = value;
      data[index + 2] = value;
    }
  }
}

function threshold(buffer: PixelBuffer, level: number): void {
  forEachPixel(buffer, (r, g, b) => {
    const value = luminance(r, g, b) > level ? 255 : 0;
    return [value, value, value];
  });
}

function posterize(buffer: PixelBuffer, levels: number): void {
  const steps = Math.max(2, Math.round(levels));
  const step = 255 / (steps - 1);
  forEachPixel(buffer, (r, g, b) => [
    Math.round(r / step) * step,
    Math.round(g / step) * step,
    Math.round(b / step) * step,
  ]);
}

function duotone(buffer: PixelBuffer, dark: string, light: string): void {
  const [dr, dg, db] = hexToRgb(dark);
  const [lr, lg, lb] = hexToRgb(light);
  forEachPixel(buffer, (r, g, b) => {
    const t = luminance(r, g, b) / 255;
    return [dr + (lr - dr) * t, dg + (lg - dg) * t, db + (lb - db) * t];
  });
}

function halftone(buffer: PixelBuffer, cellSize: number): void {
  const { width, height, data } = buffer;
  const cell = Math.max(2, Math.round(cellSize));
  const copy = new Uint8ClampedArray(data);
  for (let cy = 0; cy < height; cy += cell) {
    for (let cx = 0; cx < width; cx += cell) {
      let sum = 0;
      let count = 0;
      for (let y = cy; y < Math.min(cy + cell, height); y++) {
        for (let x = cx; x < Math.min(cx + cell, width); x++) {
          const index = (y * width + x) * 4;
          sum += luminance(copy[index], copy[index + 1], copy[index + 2]);
          count++;
        }
      }
      const average = count > 0 ? sum / count : 255;
      const dotRadius = (cell / 2) * (1 - average / 255);
      const centerX = cx + cell / 2 - 0.5;
      const centerY = cy + cell / 2 - 0.5;
      for (let y = cy; y < Math.min(cy + cell, height); y++) {
        for (let x = cx; x < Math.min(cx + cell, width); x++) {
          const inside = Math.hypot(x - centerX, y - centerY) <= dotRadius;
          const value = inside ? 0 : 255;
          const index = (y * width + x) * 4;
          data[index] = value;
          data[index + 1] = value;
          data[index + 2] = value;
        }
      }
    }
  }
}

function vignette(buffer: PixelBuffer, strength: number): void {
  const { width, height, data } = buffer;
  const cx = width / 2;
  const cy = height / 2;
  const maxDistance = Math.hypot(cx, cy) || 1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const distance = Math.hypot(x - cx, y - cy) / maxDistance;
      const factor = Math.max(0, 1 - strength * distance * distance);
      const index = (y * width + x) * 4;
      data[index] *= factor;
      data[index + 1] *= factor;
      data[index + 2] *= factor;
    }
  }
}

function mulberry32(seed: number): () => number {
  let state = seed;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function grain(buffer: PixelBuffer, amount: number): void {
  const random = mulberry32(0x9e3779b9);
  const { data } = buffer;
  for (let i = 0; i < data.length; i += 4) {
    const noise = (random() - 0.5) * 255 * amount;
    data[i] += noise;
    data[i + 1] += noise;
    data[i + 2] += noise;
  }
}

function hueRotate(buffer: PixelBuffer, degrees: number): void {
  const angle = (degrees * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const matrix = [
    0.213 + cos * 0.787 - sin * 0.213, 0.715 - cos * 0.715 - sin * 0.715, 0.072 - cos * 0.072 + sin * 0.928,
    0.213 - cos * 0.213 + sin * 0.143, 0.715 + cos * 0.285 + sin * 0.14, 0.072 - cos * 0.072 - sin * 0.283,
    0.213 - cos * 0.213 - sin * 0.787, 0.715 - cos * 0.715 + sin * 0.715, 0.072 + cos * 0.928 + sin * 0.072,
  ];
  forEachPixel(buffer, (r, g, b) => [
    matrix[0] * r + matrix[1] * g + matrix[2] * b,
    matrix[3] * r + matrix[4] * g + matrix[5] * b,
    matrix[6] * r + matrix[7] * g + matrix[8] * b,
  ]);
}

function pixelate(buffer: PixelBuffer, size: number): void {
  const block = Math.max(1, Math.round(size));
  if (block === 1) return;
  const { width, height, data } = buffer;
  for (let by = 0; by < height; by += block) {
    for (let bx = 0; bx < width; bx += block) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      let count = 0;
      for (let y = by; y < Math.min(by + block, height); y++) {
        for (let x = bx; x < Math.min(bx + block, width); x++) {
          const index = (y * width + x) * 4;
          r += data[index];
          g += data[index + 1];
          b += data[index + 2];
          a += data[index + 3];
          count++;
        }
      }
      if (count === 0) continue;
      for (let y = by; y < Math.min(by + block, height); y++) {
        for (let x = bx; x < Math.min(bx + block, width); x++) {
          const index = (y * width + x) * 4;
          data[index] = r / count;
          data[index + 1] = g / count;
          data[index + 2] = b / count;
          data[index + 3] = a / count;
        }
      }
    }
  }
}

export function applyFilter(buffer: PixelBuffer, settings: FilterSettings): PixelBuffer {
  switch (settings.id) {
    case "grayscale":
      grayscale(buffer);
      break;
    case "sepia":
      sepia(buffer);
      break;
    case "invert":
      invert(buffer);
      break;
    case "blur":
      blur(buffer, settings.radius);
      break;
    case "sharpen":
      sharpen(buffer, settings.strength * 2);
      break;
    case "emboss":
      emboss(buffer);
      break;
    case "edge":
      edge(buffer);
      break;
    case "threshold":
      threshold(buffer, settings.level);
      break;
    case "posterize":
      posterize(buffer, settings.levels);
      break;
    case "duotone":
      duotone(buffer, settings.dark, settings.light);
      break;
    case "halftone":
      halftone(buffer, settings.radius);
      break;
    case "vignette":
      vignette(buffer, settings.strength);
      break;
    case "grain":
      grain(buffer, settings.strength);
      break;
    case "hue":
      hueRotate(buffer, settings.hue);
      break;
    case "pixelate":
      pixelate(buffer, settings.radius);
      break;
  }
  return buffer;
}
