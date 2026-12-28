/**
 * @file sizes.test.ts
 * @description Tests the size-toggle helpers: parsing and formatting a look's size range, the
 * choices offered (standard sizes plus stored extras), ordering pressed sizes, and the hint.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module admin/forms
 */

import { describe, expect, it } from "vitest";

import { formatSizeRange, orderSizes, parseSizeRange, sizeOptions, sizeRangeHint, STANDARD_SIZES } from "@/lib/sizes";

describe("parseSizeRange", () => {
  it("splits the stored range into labels", () => {
    expect(parseSizeRange("S-M-L-XL")).toEqual(["S", "M", "L", "XL"]);
  });

  it("accepts dashes, slashes and commas, and drops blanks and repeats", () => {
    expect(parseSizeRange(" S – M / L, ,XL-M ")).toEqual(["S", "M", "L", "XL"]);
    expect(parseSizeRange("")).toEqual([]);
  });

  it("round-trips through formatSizeRange", () => {
    expect(formatSizeRange(parseSizeRange("XS-S-M"))).toBe("XS-S-M");
    expect(formatSizeRange([])).toBe("");
  });
});

describe("sizeOptions", () => {
  it("offers the standard sizes", () => {
    expect(sizeOptions(["M"])).toEqual([...STANDARD_SIZES]);
  });

  it("keeps stored labels outside the standard set, after it", () => {
    expect(sizeOptions(["One size", "M", "3XL"])).toEqual([...STANDARD_SIZES, "One size", "3XL"]);
  });
});

describe("orderSizes", () => {
  it("orders pressed sizes smallest first, whatever order they were pressed in", () => {
    expect(orderSizes(["XL", "S", "M"], STANDARD_SIZES)).toEqual(["S", "M", "XL"]);
  });

  it("puts labels missing from the options last and drops repeats", () => {
    expect(orderSizes(["Custom", "L", "S", "L"], STANDARD_SIZES)).toEqual(["S", "L", "Custom"]);
  });
});

describe("sizeRangeHint", () => {
  it("names what the storefront shows", () => {
    expect(sizeRangeHint("S-M-L")).toBe("Click a size to turn it on or off. The storefront shows “Size: S-M-L”.");
    expect(sizeRangeHint(" ")).toBe("Click a size to turn it on or off.");
  });
});
