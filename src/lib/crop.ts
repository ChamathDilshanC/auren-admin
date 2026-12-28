/**
 * @file crop.ts
 * @description The storefront's crop math, so the admin preview shows exactly the thumbnail the
 * storefront will render: the image is `zoom × 100 %` of the frame width, anchored at the
 * frame centre and translated back by the point's own fraction of the image size. Keep it in
 * step with `apps/storefront/src/lib/lookbook/crop.ts`. Also gives the region a frame shows,
 * so the editor can outline it on the full image.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-28
 * @module admin/editor
 */

/** Width ÷ height of the storefront's quick-view crop frame (392 × 420 px). */
export const QUICK_VIEW_FRAME_ASPECT = 392 / 420;

/** The part of an image a crop frame shows, as fractions of the image (may reach past it). */
export interface CropRegion {
  left: number;
  top: number;
  width: number;
  height: number;
}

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

/**
 * The region of the image a crop frame shows: the frame is 1 / zoom of the image wide, and its
 * height follows from the frame's and the image's aspect ratios.
 * @param x - Point x as a fraction of the image width.
 * @param y - Point y as a fraction of the image height.
 * @param zoom - Magnification relative to the frame width.
 * @param imageAspect - Image width ÷ height.
 * @param frameAspect - Frame width ÷ height (defaults to the quick view's).
 * @returns The region, centred on the point.
 * @example
 * cropRegion(0.5, 0.5, 2, 0.75, 0.75); // { left: 0.25, top: 0.25, width: 0.5, height: 0.5 }
 */
export function cropRegion(
  x: number,
  y: number,
  zoom: number,
  imageAspect: number,
  frameAspect: number = QUICK_VIEW_FRAME_ASPECT,
): CropRegion {
  const width = 1 / zoom;
  const height = imageAspect / (zoom * frameAspect);
  return { left: x - width / 2, top: y - height / 2, width, height };
}
