/**
 * @file image.ts
 * @description Browser helpers for look images: pre-upload checks that mirror the API's limits
 * (PNG, WebP or JPEG up to 10 MB), natural-size detection for the layout math, and subject
 * detection (decoding and downscaling for the pure reader in `subject.ts`).
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-28
 * @module admin/editor
 */

import { detectSubjectBox, type SubjectDetection } from "@/lib/subject";

/** Accepted upload types; the API checks the file's magic bytes as well. */
export const ACCEPTED_IMAGE_TYPES = ["image/png", "image/webp", "image/jpeg"] as const;
/** Upload size limit (the API default `MAX_UPLOAD_BYTES`). */
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
/** How long to wait for an image to load when measuring it. */
export const MEASURE_TIMEOUT_MS = 15_000;
/**
 * Longest side of the copy that subject detection reads. The box is stored in fractions, so a
 * downscaled copy is accurate to a fraction of a percent and reads in a few milliseconds.
 */
export const DETECT_MAX_SIDE = 640;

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
 * Loads an image element.
 * @param url - Image URL.
 * @param crossOrigin - Request it with CORS, so its pixels can be read afterwards.
 * @returns The loaded image.
 * @throws Error when the image cannot be loaded within {@link MEASURE_TIMEOUT_MS}.
 */
function loadImage(url: string, crossOrigin = false): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    if (crossOrigin) image.crossOrigin = "anonymous";
    const timer = window.setTimeout(() => {
      image.src = "";
      reject(new Error("The image took too long to load."));
    }, MEASURE_TIMEOUT_MS);
    image.onload = () => {
      window.clearTimeout(timer);
      if (image.naturalWidth > 0 && image.naturalHeight > 0) resolve(image);
      else reject(new Error("The image has no size."));
    };
    image.onerror = () => {
      window.clearTimeout(timer);
      reject(new Error("The image could not be loaded from that URL."));
    };
    image.src = url;
  });
}

/**
 * Loads an image and reads its natural size.
 * @param url - Image URL.
 * @returns Width and height in pixels.
 * @throws Error when the image cannot be loaded within {@link MEASURE_TIMEOUT_MS}.
 */
export async function measureImage(url: string): Promise<{ width: number; height: number }> {
  const image = await loadImage(url);
  return { width: image.naturalWidth, height: image.naturalHeight };
}

/**
 * Finds the subject box of a look image: an uploaded file, or a URL whose host allows CORS
 * reads (Supabase Storage does). The image is drawn downscaled to {@link DETECT_MAX_SIDE}.
 * @param source - The chosen file, or the image URL.
 * @returns The detected box and its source, or null when the image has no readable subject
 *   or its host does not allow its pixels to be read.
 */
export async function detectImageSubject(source: Blob | string): Promise<SubjectDetection | null> {
  try {
    const bitmap = await createImageBitmap(typeof source === "string" ? await loadImage(source, true) : source);
    try {
      const scale = Math.min(1, DETECT_MAX_SIDE / Math.max(bitmap.width, bitmap.height));
      const width = Math.max(1, Math.round(bitmap.width * scale));
      const height = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) return null;
      context.drawImage(bitmap, 0, 0, width, height);
      return detectSubjectBox(context.getImageData(0, 0, width, height));
    } finally {
      bitmap.close();
    }
  } catch {
    // Unreadable (decode failure, no CORS, tainted canvas): the caller keeps the current box.
    return null;
  }
}
