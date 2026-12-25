/**
 * @file crop.ts
 * @description The storefront's crop math, so the admin preview shows exactly the thumbnail the
 * storefront will render: the image is `zoom × 100 %` of the frame width, anchored at the
 * frame centre and translated back by the point's own fraction of the image size. Keep it in
 * step with `apps/storefront/src/lib/lookbook/crop.ts`.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-25
 * @module admin/editor
 */

/** Inline styles for the `<img>` inside a crop frame. */
export interface CropStyle {
  width: string;
  transform: string;
}

/**
 * Computes the crop transform centring point (x, y) of an image zoomed `zoom` times.
 * @param x - Point x as a fraction of the image width.
 * @param y - Point y as a fraction of the image height.
 * @param zoom - Magnification relative to the frame width.
 * @returns Width and transform values.
 * @example
 * cropStyle(0.44, 0.38, 2.6); // { width: "260%", transform: "translate(-44%, -38%)" }
 */
export function cropStyle(x: number, y: number, zoom: number): CropStyle {
  const round = (value: number) => Math.round(value * 1000) / 1000;
  return {
    width: `${round(zoom * 100)}%`,
    transform: `translate(${round(-x * 100)}%, ${round(-y * 100)}%)`,
  };
}
