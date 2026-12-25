/**
 * @file geometry.test.ts
 * @description Tests pointer-to-fraction conversion and subject-box normalisation (AC-033,
 * AC-034: fractions within [0, 1] with 4 decimals, x0 < x1 and y0 < y1).
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-25
 * @module admin/editor
 */

import { describe, expect, it } from "vitest";

import { boxCentre, boxFromPoints, clamp01, isUsableBox, round4, toFraction } from "./geometry";

const rect = { left: 100, top: 50, width: 400, height: 800 };

describe("toFraction", () => {
  it("maps a click to 4-decimal fractions of the rendered image", () => {
    expect(toFraction(276, 354, rect)).toEqual({ x: 0.44, y: 0.38 });
    expect(toFraction(100 + 400 / 3, 50, rect)).toEqual({ x: 0.3333, y: 0 });
  });

  it("clamps points outside the image", () => {
    expect(toFraction(0, 2000, rect)).toEqual({ x: 0, y: 1 });
  });

  it("handles an image that has not been laid out", () => {
    expect(toFraction(10, 10, { left: 0, top: 0, width: 0, height: 0 })).toEqual({ x: 0, y: 0 });
  });
});

describe("boxFromPoints", () => {
  it("orders the corners whichever way the drag went", () => {
    expect(boxFromPoints({ x: 0.8, y: 0.9 }, { x: 0.2, y: 0.1 })).toEqual({ x0: 0.2, y0: 0.1, x1: 0.8, y1: 0.9 });
  });

  it("clamps to the image", () => {
    expect(boxFromPoints({ x: -0.2, y: 0.5 }, { x: 1.4, y: 0.6 })).toEqual({ x0: 0, y0: 0.5, x1: 1, y1: 0.6 });
  });
});

describe("isUsableBox", () => {
  it("accepts a box with real extent", () => {
    expect(isUsableBox({ x0: 0.2, y0: 0.04, x1: 0.8, y1: 0.96 })).toBe(true);
  });

  it("rejects clicks and slivers", () => {
    expect(isUsableBox({ x0: 0.5, y0: 0.5, x1: 0.5, y1: 0.5 })).toBe(false);
    expect(isUsableBox({ x0: 0.5, y0: 0.1, x1: 0.51, y1: 0.9 })).toBe(false);
  });
});

describe("helpers", () => {
  it("clamps and rounds", () => {
    expect(clamp01(Number.NaN)).toBe(0);
    expect(clamp01(1.5)).toBe(1);
    expect(round4(0.123456)).toBe(0.1235);
  });

  it("finds the centre of a box", () => {
    expect(boxCentre({ x0: 0.2, y0: 0.04, x1: 0.8, y1: 0.96 })).toEqual({ x: 0.5, y: 0.5 });
  });
});
