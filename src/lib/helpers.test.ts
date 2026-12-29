/**
 * @file helpers.test.ts
 * @description Tests the small admin helpers: ordering, dashboard stats, formatting, crop
 * parity with the storefront and pre-upload checks.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-29
 * @module admin
 */

import { describe, expect, it } from "vitest";

import type { Look, Product } from "@/lib/api/types";

import { cropRegion, cropStyle } from "./crop";
import {
  collabName,
  countLabel,
  formatConverted,
  formatDay,
  formatFraction,
  formatRate,
  formatRateDate,
  slugify,
} from "./format";
import { uploadProblem } from "./image";
import { moveItem, positionChanges } from "./order";
import { catalogStats } from "./stats";

function makeProduct(id: string, price: number, published = true): Product {
  return {
    id,
    look_id: "l",
    sort_order: 0,
    track_stock: false,
    drop_id: null,
    code: "C",
    title: id,
    category: "tops",
    price_usd: price,
    hotspot_x: 0.5,
    hotspot_y: 0.5,
    tag_side: "left",
    colour_name: "Ink",
    swatches: [],
    crop_zoom: 2.6,
    description: "",
    composition: "",
    fit_care: "",
    sizes: ["M"],
    is_published: published,
  };
}

function makeLook(id: string, published: boolean, products: Product[]): Look {
  return {
    id,
    slug: id,
    sort_order: 0,
    collab_primary: "A",
    collab_partner: "B",
    season: "AW26",
    image_url: "https://x/y.webp",
    image_width: 10,
    image_height: 10,
    box_x0: 0,
    box_y0: 0,
    box_x1: 1,
    box_y1: 1,
    size_range: "S-M",
    is_published: published,
    products,
  };
}

describe("order", () => {
  it("moves an item and leaves out-of-range moves alone", () => {
    const list = ["a", "b", "c"];
    expect(moveItem(list, 2, 0)).toEqual(["c", "a", "b"]);
    expect(moveItem(list, 0, 1)).toEqual(["b", "a", "c"]);
    expect(moveItem(list, 0, -1)).toBe(list);
    expect(moveItem(list, 2, 3)).toBe(list);
  });

  it("renumbers positions and returns only the changes", () => {
    expect(
      positionChanges([
        { id: "b", sort_order: 1 },
        { id: "a", sort_order: 0 },
        { id: "c", sort_order: 2 },
      ]),
    ).toEqual([
      { id: "b", sort_order: 0 },
      { id: "a", sort_order: 1 },
    ]);
  });

  it("resolves tied positions", () => {
    expect(
      positionChanges([
        { id: "a", sort_order: 3 },
        { id: "b", sort_order: 3 },
      ]),
    ).toEqual([
      { id: "a", sort_order: 0 },
      { id: "b", sort_order: 1 },
    ]);
  });
});

describe("catalogStats", () => {
  it("counts looks, publication, products and the average price", () => {
    const stats = catalogStats([
      makeLook("l1", true, [makeProduct("p1", 100), makeProduct("p2", 201, false)]),
      makeLook("l2", false, [makeProduct("p3", 50)]),
    ]);
    expect(stats).toEqual({ looks: 2, publishedLooks: 1, products: 3, liveProducts: 1, averagePriceUsd: 117 });
  });

  it("has no average without products", () => {
    expect(catalogStats([]).averagePriceUsd).toBeNull();
  });
});

describe("format", () => {
  it("formats a chart day without shifting it to another time zone", () => {
    expect(formatDay("2026-12-28")).toBe("28 Dec");
  });

  it("formats prices like the storefront", () => {
    expect(formatConverted(1240, { symbol: "$", rate: 1, decimals: 2 })).toBe("$1,240.00");
    expect(formatConverted(1240, { symbol: "¥", rate: 151, decimals: 0 })).toBe("¥187,240");
    expect(formatConverted(1240, { symbol: "£", rate: 0.79, decimals: 2 })).toBe("£979.60");
    expect(formatConverted(1240, { symbol: "Rs", rate: 333, decimals: 2 })).toBe("Rs\u00a0412,920.00");
  });

  it("puts the minus before the symbol, and none on a rounding error", () => {
    expect(formatConverted(-5, { symbol: "Rs", rate: 333, decimals: 2 })).toBe("-Rs\u00a01,665.00");
    expect(formatConverted(45.1 - 45.2 + 0.1, { symbol: "$", rate: 1, decimals: 2 })).toBe("$0.00");
  });

  it("formats exchange rates and their dates", () => {
    expect(formatRate(332.953956)).toBe("332.954");
    expect(formatRate(0.92141)).toBe("0.9214");
    expect(formatRateDate("2026-12-27")).toBe("27 Dec 2026");
    expect(formatRateDate("not-a-date")).toBe("not-a-date");
  });

  it("formats names, fractions and counts", () => {
    expect(collabName({ collab_primary: "Asker", collab_partner: "KODA" })).toBe("Asker × KODA");
    expect(formatFraction(0.44)).toBe("0.4400");
    expect(countLabel(1, "product")).toBe("1 product");
    expect(countLabel(3, "product")).toBe("3 products");
  });

  it("builds slugs", () => {
    expect(slugify("Asker", "KODA", "AW26")).toBe("asker-koda-aw26");
    expect(slugify("Lumen ×  Aïso!", "")).toBe("lumen-aiso");
    expect(slugify("--")).toBe("");
    expect(slugify("x".repeat(80)).length).toBe(64);
  });
});

describe("cropRegion", () => {
  it("outlines the part of the image a crop frame shows", () => {
    expect(cropRegion(0.5, 0.5, 2, 0.75, 0.75)).toEqual({ left: 0.25, top: 0.25, width: 0.5, height: 0.5 });
  });

  it("agrees with cropStyle: the frame spans 1 / zoom of the image width around the point", () => {
    const region = cropRegion(0.44, 0.38, 2.6, 1060 / 1484);
    expect(region.left + region.width / 2).toBeCloseTo(0.44, 10);
    expect(region.top + region.height / 2).toBeCloseTo(0.38, 10);
    expect(region.width).toBeCloseTo(1 / 2.6, 10);
    // A 392 × 420 frame over a 1060 × 1484 image: (1060 / 1484) / (2.6 × 392 / 420).
    expect(region.height).toBeCloseTo(1060 / 1484 / (2.6 * (392 / 420)), 10);
  });
});

describe("cropStyle", () => {
  it("matches the storefront's crop math", () => {
    expect(cropStyle(0.44, 0.38, 2.6)).toEqual({ width: "260%", transform: "translate(-44%, -38%)" });
  });
});

describe("uploadProblem", () => {
  it("accepts PNG, WebP and JPEG up to 10 MB", () => {
    expect(uploadProblem({ type: "image/webp", size: 1024 })).toBeNull();
    expect(uploadProblem({ type: "image/jpeg", size: 10 * 1024 * 1024 })).toBeNull();
  });

  it("rejects other types and larger files", () => {
    expect(uploadProblem({ type: "image/gif", size: 10 })).toMatch(/PNG, WebP or JPEG/);
    expect(uploadProblem({ type: "image/png", size: 10 * 1024 * 1024 + 1 })).toMatch(/10 MB/);
  });
});
