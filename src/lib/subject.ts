/**
 * @file subject.ts
 * @description Finds the subject (the model) in a look image's pixels, so the subject box the
 * storefront sizes and places the figure by matches the image. A transparent cut-out is read
 * from its alpha channel; an opaque photo from its difference to the background colour along
 * the edges. Pure: the browser side (decoding and downscaling) lives in `image.ts`.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module admin/editor
 */

import { type Box, isUsableBox } from "@/lib/geometry";

/** RGBA pixels, row by row, as returned by `CanvasRenderingContext2D.getImageData`. */
export interface Pixels {
  data: ArrayLike<number>;
  width: number;
  height: number;
}

/** A pixel more opaque than this belongs to a cut-out's subject (soft edges and halos are not). */
export const SUBJECT_ALPHA_MIN = 32;
/** An opaque pixel further than this from the background colour (any channel) is subject. */
export const SUBJECT_COLOUR_DISTANCE = 36;
/** Share of edge pixels that must be transparent for the image to count as a cut-out. */
export const CUTOUT_EDGE_SHARE = 0.5;
/** Share of edge pixels that must match the background colour for an opaque photo to be read. */
export const PLAIN_BACKGROUND_SHARE = 0.85;
/**
 * A row or column belongs to the subject only when this share of it does (at least 2 pixels),
 * so specks, dust and stray halo pixels do not stretch the box.
 */
export const SUBJECT_LINE_SHARE = 0.004;

/** Which signal the detection used. */
export type SubjectSource = "alpha" | "colour";

/** A detected subject box and how it was found. */
export interface SubjectDetection {
  box: Box;
  source: SubjectSource;
}

/** Edge pixels: the outermost row and column on every side. */
function edgeOffsets(width: number, height: number): number[] {
  const offsets: number[] = [];
  for (let x = 0; x < width; x += 1) {
    offsets.push(x * 4, ((height - 1) * width + x) * 4);
  }
  for (let y = 1; y < height - 1; y += 1) {
    offsets.push(y * width * 4, (y * width + width - 1) * 4);
  }
  return offsets;
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

/**
 * Finds the subject's bounding box.
 * @param pixels - The image's RGBA pixels (a downscaled copy is fine: the box is in fractions).
 * @returns The box (4-decimal fractions, rounded outwards) and its source, or null when the
 *   image has no readable background (a busy photo) or no subject.
 * @example
 * detectSubjectBox(context.getImageData(0, 0, width, height));
 */
export function detectSubjectBox({ data, width, height }: Pixels): SubjectDetection | null {
  if (width < 2 || height < 2 || data.length < width * height * 4) return null;

  const edges = edgeOffsets(width, height);
  const transparentEdges = edges.filter((offset) => (data[offset + 3] ?? 255) < SUBJECT_ALPHA_MIN).length;
  const source: SubjectSource = transparentEdges / edges.length >= CUTOUT_EDGE_SHARE ? "alpha" : "colour";

  let isSubject: (offset: number) => boolean;
  if (source === "alpha") {
    isSubject = (offset) => (data[offset + 3] ?? 0) >= SUBJECT_ALPHA_MIN;
  } else {
    // The background is the edges' median colour; it must be plain enough to tell apart.
    const background = [0, 1, 2].map((channel) => median(edges.map((offset) => data[offset + channel] ?? 0)));
    const distance = (offset: number) =>
      Math.max(...background.map((value, channel) => Math.abs((data[offset + channel] ?? 0) - value)));
    const plainEdges = edges.filter((offset) => distance(offset) <= SUBJECT_COLOUR_DISTANCE).length;
    if (plainEdges / edges.length < PLAIN_BACKGROUND_SHARE) return null;
    isSubject = (offset) => distance(offset) > SUBJECT_COLOUR_DISTANCE;
  }

  const rowCounts = new Array<number>(height).fill(0);
  const columnCounts = new Array<number>(width).fill(0);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (isSubject((y * width + x) * 4)) {
        rowCounts[y] += 1;
        columnCounts[x] += 1;
      }
    }
  }

  const rowMin = Math.max(2, Math.ceil(width * SUBJECT_LINE_SHARE));
  const columnMin = Math.max(2, Math.ceil(height * SUBJECT_LINE_SHARE));
  const top = rowCounts.findIndex((count) => count >= rowMin);
  const left = columnCounts.findIndex((count) => count >= columnMin);
  if (top < 0 || left < 0) return null;
  const bottom = rowCounts.findLastIndex((count) => count >= rowMin) + 1;
  const right = columnCounts.findLastIndex((count) => count >= columnMin) + 1;

  // Round outwards to the stored 4 decimals so the box never clips the subject.
  const box: Box = {
    x0: Math.floor((left / width) * 10_000) / 10_000,
    y0: Math.floor((top / height) * 10_000) / 10_000,
    x1: Math.ceil((right / width) * 10_000) / 10_000,
    y1: Math.ceil((bottom / height) * 10_000) / 10_000,
  };
  return isUsableBox(box) ? { box, source } : null;
}
