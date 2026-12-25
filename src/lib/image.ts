/**
 * @file image.ts
 * @description Browser helpers for look images: pre-upload checks that mirror the API's limits
 * (PNG, WebP or JPEG up to 10 MB) and natural-size detection for the layout math.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-25
 * @module admin/editor
 */

/** Accepted upload types; the API checks the file's magic bytes as well. */
export const ACCEPTED_IMAGE_TYPES = ["image/png", "image/webp", "image/jpeg"] as const;
/** Upload size limit (the API default `MAX_UPLOAD_BYTES`). */
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
/** How long to wait for an image to load when measuring it. */
export const MEASURE_TIMEOUT_MS = 15_000;

/**
 * Checks a file before uploading it.
 * @param file - Type and size of the chosen file.
 * @returns An error message, or null when the file may be uploaded.
 */
export function uploadProblem(file: { type: string; size: number }): string | null {
  if (!(ACCEPTED_IMAGE_TYPES as readonly string[]).includes(file.type)) return "Choose a PNG, WebP or JPEG image.";
  if (file.size > MAX_UPLOAD_BYTES) return "The image must be 10 MB or smaller.";
  return null;
}

/**
 * Loads an image and reads its natural size.
 * @param url - Image URL.
 * @returns Width and height in pixels.
 * @throws Error when the image cannot be loaded within {@link MEASURE_TIMEOUT_MS}.
 */
export function measureImage(url: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const timer = window.setTimeout(() => {
      image.src = "";
      reject(new Error("The image took too long to load."));
    }, MEASURE_TIMEOUT_MS);
    image.onload = () => {
      window.clearTimeout(timer);
      if (image.naturalWidth > 0 && image.naturalHeight > 0) {
        resolve({ width: image.naturalWidth, height: image.naturalHeight });
      } else {
        reject(new Error("The image has no size."));
      }
    };
    image.onerror = () => {
      window.clearTimeout(timer);
      reject(new Error("The image could not be loaded from that URL."));
    };
    image.src = url;
  });
}
