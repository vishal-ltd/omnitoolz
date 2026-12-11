/** Geometry for the image transform tool (pure, unit-testable). */

export type Rotation = 0 | 90 | 180 | 270;

/** Output canvas size after a quarter-turn rotation. */
export function rotatedSize(
  width: number,
  height: number,
  degrees: Rotation,
): { width: number; height: number } {
  return degrees === 90 || degrees === 270 ? { width: height, height: width } : { width, height };
}

/** Whether pixel (x, y) falls inside a rounded rectangle whose corner radius is clamped. */
export function insideRoundedRect(
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): boolean {
  if (x < 0 || y < 0 || x >= width || y >= height) return false;
  const r = Math.max(0, Math.min(radius, Math.min(width, height) / 2));
  if (r === 0) return true;
  const cx = Math.min(Math.max(x, r), width - r);
  const cy = Math.min(Math.max(y, r), height - r);
  const dx = x - cx;
  const dy = y - cy;
  return dx * dx + dy * dy <= r * r;
}

/** Whether pixel (x, y) falls inside the inscribed ellipse. */
export function insideEllipse(x: number, y: number, width: number, height: number): boolean {
  if (width <= 0 || height <= 0) return false;
  const rx = width / 2;
  const ry = height / 2;
  const dx = (x + 0.5 - rx) / rx;
  const dy = (y + 0.5 - ry) / ry;
  return dx * dx + dy * dy <= 1;
}
