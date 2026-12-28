/**
 * @file subject.test.ts
 * @description Tests subject detection on synthetic images: transparent cut-outs (including a
 * subject that touches the image edges and stray halo pixels), plain-background photos, and
 * images whose background cannot be told apart.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module admin/editor
 */

import { describe, expect, it } from "vitest";

import { detectSubjectBox, type Pixels } from "./subject";

type Rgba = [number, number, number, number];

/** Builds an image filled with `background`, with `subject` painted in the given pixel rect. */
function image(
  width: number,
  height: number,
  background: Rgba,
  rects: { x0: number; y0: number; x1: number; y1: number; colour: Rgba }[],
): Pixels {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const rect = rects.find((r) => x >= r.x0 && x < r.x1 && y >= r.y0 && y < r.y1);
      data.set(rect ? rect.colour : background, (y * width + x) * 4);
    }
  }
  return { data, width, height };
}

const CLEAR: Rgba = [0, 0, 0, 0];
const DENIM: Rgba = [40, 80, 160, 255];
const STUDIO_GREY: Rgba = [228, 228, 228, 255];

describe("detectSubjectBox", () => {
  it("reads a transparent cut-out from its alpha channel", () => {
    const result = detectSubjectBox(image(100, 200, CLEAR, [{ x0: 30, y0: 20, x1: 70, y1: 180, colour: DENIM }]));
    expect(result).toEqual({ source: "alpha", box: { x0: 0.3, y0: 0.1, x1: 0.7, y1: 0.9 } });
  });

  it("finds a subject that runs from the top edge to the bottom edge", () => {
    // Like a tightly cropped portrait: hair at the top row, shoes at the bottom row.
    const result = detectSubjectBox(image(100, 200, CLEAR, [{ x0: 31, y0: 0, x1: 74, y1: 199, colour: DENIM }]));
    expect(result?.box).toEqual({ x0: 0.31, y0: 0, x1: 0.74, y1: 0.995 });
  });

  it("ignores faint halo pixels and lone specks", () => {
    const result = detectSubjectBox(
      image(100, 200, CLEAR, [
        { x0: 30, y0: 20, x1: 70, y1: 180, colour: DENIM },
        { x0: 20, y0: 10, x1: 80, y1: 190, colour: [40, 80, 160, 0] },
        { x0: 5, y0: 5, x1: 6, y1: 6, colour: DENIM },
        { x0: 28, y0: 20, x1: 30, y1: 180, colour: [40, 80, 160, 12] },
      ]),
    );
    expect(result?.box).toEqual({ x0: 0.3, y0: 0.1, x1: 0.7, y1: 0.9 });
  });

  it("reads an opaque photo on a plain studio background from the colour difference", () => {
    const result = detectSubjectBox(image(80, 120, STUDIO_GREY, [{ x0: 20, y0: 12, x1: 60, y1: 108, colour: DENIM }]));
    expect(result).toEqual({ source: "colour", box: { x0: 0.25, y0: 0.1, x1: 0.75, y1: 0.9 } });
  });

  it("tolerates slight background noise on an opaque photo", () => {
    const noisy = image(80, 120, STUDIO_GREY, [{ x0: 20, y0: 12, x1: 60, y1: 108, colour: DENIM }]);
    const data = noisy.data as Uint8ClampedArray;
    for (let offset = 0; offset < data.length; offset += 4 * 7) {
      if (data[offset] === 228) data[offset] = 238;
    }
    expect(detectSubjectBox(noisy)?.box).toEqual({ x0: 0.25, y0: 0.1, x1: 0.75, y1: 0.9 });
  });

  it("returns null when the background is not plain", () => {
    // Half the edges are one colour and half another: no single background to subtract.
    const busy = image(80, 120, STUDIO_GREY, [{ x0: 0, y0: 0, x1: 40, y1: 120, colour: [30, 30, 30, 255] }]);
    expect(detectSubjectBox(busy)).toBeNull();
  });

  it("returns null for an empty cut-out or a tiny image", () => {
    expect(detectSubjectBox(image(50, 50, CLEAR, []))).toBeNull();
    expect(detectSubjectBox({ data: new Uint8ClampedArray(4), width: 1, height: 1 })).toBeNull();
  });
});
