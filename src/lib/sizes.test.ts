/**
 * @file sizes.test.ts
 * @description Tests the size-toggle helpers: parsing and formatting a look's size range, the
 * choices offered (standard or category sizes plus stored extras), ordering pressed sizes, the
 * change of category, "One size", and the hints.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module admin/forms
 */

import { describe, expect, it } from "vitest";

import type { SizeGuide } from "@/lib/api/types";
import {
  categorySizes,
  describeFootwearSize,
  formatSizeRange,
  orderSizes,
  parseSizeRange,
  separateOneSize,
  sizeOptions,
  sizeRangeHint,
  sizesAfterCategoryChange,
  STANDARD_SIZES,
} from "@/lib/sizes";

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

describe("category sizes", () => {
  const guide: SizeGuide = {
    categories: [
      { key: "tops", label: "Tops", sizes: ["S", "M", "L", "XL"] },
      { key: "footwear", label: "Footwear", sizes: ["39", "40", "41", "42"] },
      { key: "accessories", label: "Accessories", sizes: ["One size", "S", "M"] },
    ],
    footwear: [{ eu: "42", uk: 8, us_men: 9, us_women: 10.5, foot_cm: 26.5 }],
  };

  it("offers the sizes of the category", () => {
    expect(categorySizes(guide, "footwear")).toEqual(["39", "40", "41", "42"]);
    expect(categorySizes(guide, "dresses")).toEqual([]);
    expect(sizeOptions(["42", "M"], ["41", "42"])).toEqual(["41", "42", "M"]);
  });

  it("keeps the sizes the new category shares, and otherwise starts afresh", () => {
    expect(sizesAfterCategoryChange(["S", "XXL"], "tops", ["S", "M"])).toEqual(["S"]);
    expect(sizesAfterCategoryChange(["S", "M"], "footwear", ["39", "40", "41"])).toEqual(["40", "41"]);
    expect(sizesAfterCategoryChange(["42"], "accessories", ["One size", "S"])).toEqual(["One size"]);
    expect(sizesAfterCategoryChange(["42"], "tops", ["S", "M", "L", "XL"])).toEqual(["S", "M", "L", "XL"]);
  });

  it("never combines One size with others: the last click wins", () => {
    expect(separateOneSize(["S", "M", "One size"], ["S", "M"])).toEqual(["One size"]);
    expect(separateOneSize(["One size", "S"], ["One size"])).toEqual(["S"]);
    expect(separateOneSize(["One size"], [])).toEqual(["One size"]);
    expect(separateOneSize(["S", "M"], ["S"])).toEqual(["S", "M"]);
  });

  it("describes a shoe size in the other systems", () => {
    expect(describeFootwearSize(guide.footwear[0])).toBe("UK 8 · US 9 men, 10.5 women · foot 26.5 cm");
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
