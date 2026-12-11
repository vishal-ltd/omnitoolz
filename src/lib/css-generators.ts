/** Pure string math for the CSS generator tool. */

export function boxShadowCss(options: {
  x: number;
  y: number;
  blur: number;
  spread: number;
  color: string;
  inset: boolean;
}): string {
  const { x, y, blur, spread, color, inset } = options;
  return `${inset ? "inset " : ""}${x}px ${y}px ${blur}px ${spread}px ${color}`;
}

export function textShadowCss(x: number, y: number, blur: number, color: string): string {
  return `${x}px ${y}px ${blur}px ${color}`;
}

export function borderRadiusCss(topLeft: number, topRight: number, bottomRight: number, bottomLeft: number): string {
  return `${topLeft}px ${topRight}px ${bottomRight}px ${bottomLeft}px`;
}

/** clamp() with the bounds in the right order, whatever the user typed. */
export function clampCss(min: number, preferred: number, max: number, unit = "px"): string {
  const low = Math.min(min, max);
  const high = Math.max(min, max);
  const middle = Math.min(high, Math.max(low, preferred));
  return `clamp(${low}${unit}, ${middle}${unit}, ${high}${unit})`;
}

export function pxToRem(px: number, base = 16): number {
  return base > 0 ? px / base : 0;
}

export function remToPx(rem: number, base = 16): number {
  return rem * base;
}

export function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y) [x, y] = [y, x % y];
  return x;
}

export function aspectRatio(width: number, height: number): { width: number; height: number; css: string } {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  const divisor = gcd(w, h) || 1;
  const rw = w / divisor;
  const rh = h / divisor;
  return { width: rw, height: rh, css: `aspect-ratio: ${rw} / ${rh};` };
}
