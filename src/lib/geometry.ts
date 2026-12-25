/**
 * @file geometry.ts
 * @description Image-space geometry for the look editor. Positions on a look image are stored
 * as fractions (0–1) of its width and height with 4 decimals, so they survive any rendering
 * size; these helpers convert pointer positions and normalise drawn boxes.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-25
 * @module admin/editor
 */

/** A point as fractions of the image size. */
export interface Point {
  x: number;
  y: number;
}

/** The subject bounding box as fractions of the image size. */
export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** Smallest box side accepted from a drag; shorter drags are treated as clicks. */
export const MIN_BOX_SIDE = 0.02;

/**
 * Clamps a value to [0, 1].
 * @param value - Any number.
 * @returns The clamped value (NaN becomes 0).
 */
export function clamp01(value: number): number {
  if (Number.isNaN(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

/**
 * Rounds to 4 decimals, the precision stored for fractions.
 * @param value - Any number.
 * @returns The rounded value.
 */
export function round4(value: number): number {
  return Math.round(value * 10_000) / 10_000;
}

/**
 * Converts a pointer position to a clamped, rounded image fraction.
 * @param clientX - Pointer x in viewport pixels.
 * @param clientY - Pointer y in viewport pixels.
 * @param rect - The image's rendered rectangle.
 * @returns The point.
 */
export function toFraction(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number },
): Point {
  if (rect.width <= 0 || rect.height <= 0) return { x: 0, y: 0 };
  return {
    x: round4(clamp01((clientX - rect.left) / rect.width)),
    y: round4(clamp01((clientY - rect.top) / rect.height)),
  };
}

/**
 * Builds a normalised box from two drag corners in any order.
 * @param a - Drag start.
 * @param b - Drag end.
 * @returns The box with `x0 < x1` and `y0 < y1` (equal when the drag had no extent).
 */
export function boxFromPoints(a: Point, b: Point): Box {
  return {
    x0: round4(clamp01(Math.min(a.x, b.x))),
    y0: round4(clamp01(Math.min(a.y, b.y))),
    x1: round4(clamp01(Math.max(a.x, b.x))),
    y1: round4(clamp01(Math.max(a.y, b.y))),
  };
}

/**
 * Whether a box is usable as a subject box (inside the image, strictly ordered, not tiny).
 * @param box - The box.
 * @returns True when valid.
 */
export function isUsableBox(box: Box): boolean {
  const inside = [box.x0, box.y0, box.x1, box.y1].every((value) => value >= 0 && value <= 1);
  return inside && box.x1 - box.x0 >= MIN_BOX_SIDE && box.y1 - box.y0 >= MIN_BOX_SIDE;
}

/**
 * Centre of a box; the default hotspot for a new product.
 * @param box - The box.
 * @returns The centre point.
 */
export function boxCentre(box: Box): Point {
  return { x: round4((box.x0 + box.x1) / 2), y: round4((box.y0 + box.y1) / 2) };
}
