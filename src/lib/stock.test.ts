/**
 * @file stock.test.ts
 * @description Tests the stock levels, totals, filters, chart rows and stock forms.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module admin/stock
 */

import { describe, expect, it } from "vitest";

import type { ProductStock, StockOverview } from "@/lib/api/types";

import { filterStock, flowDays, nextLots, sizeLevel, stockTotals, validateReceipt, validateWriteOff } from "./stock";

function row(title: string, tracked: boolean, onHand: Record<string, number>): ProductStock {
  const sizes = Object.entries(onHand).map(([size, units]) => ({ size, on_hand: units }));
  const units = sizes.reduce((sum, size) => sum + size.on_hand, 0);
  return {
    product_id: title,
    look_id: "l",
    look_name: "Asker × KODA",
    code: "AK 07",
    title,
    category: "tops",
    is_published: true,
    track_stock: tracked,
    sizes,
    on_hand: units,
    value_usd: units * 100,
  };
}

const overview: StockOverview = {
  low_stock_threshold: 3,
  products: [
    row("Tech Trench", true, { S: 0, M: 3, L: 9 }),
    row("Field Shell", true, { M: 20 }),
    row("Strap Boot", false, { "42": 0 }),
  ],
};

describe("levels", () => {
  it("counts the threshold itself as low", () => {
    expect([0, 1, 3, 4].map((units) => sizeLevel(units, 3))).toEqual(["out", "low", "low", "ok"]);
  });

  it("adds up tracked sizes only, so untracked products never look sold out", () => {
    expect(stockTotals(overview)).toEqual({ units: 32, valueUsd: 3200, lowSizes: 1, soldOutSizes: 1, untracked: 1 });
  });
});

describe("filterStock", () => {
  it("filters by need and by text", () => {
    const titles = (filter: "all" | "attention" | "untracked", search = "") =>
      filterStock(overview, filter, search).map((product) => product.title);
    expect(titles("all")).toHaveLength(3);
    expect(titles("attention")).toEqual(["Tech Trench"]);
    expect(titles("untracked")).toEqual(["Strap Boot"]);
    expect(titles("all", " koda ")).toHaveLength(3);
    expect(titles("all", "field")).toEqual(["Field Shell"]);
  });
});

describe("nextLots", () => {
  it("marks the oldest lot where a size has several", () => {
    const lots = [
      { id: "old-m", size: "M" },
      { id: "old-l", size: "L" },
      { id: "new-m", size: "M" },
    ];
    expect([...nextLots(lots)]).toEqual(["old-m"]);
  });
});

describe("flowDays", () => {
  it("puts units out below the baseline and never yields -0", () => {
    const [busy, quiet] = flowDays([
      { date: "2026-12-27", received: 5, returned: 1, sold: 2, written_off: 1 },
      { date: "2026-12-28", received: 0, returned: 0, sold: 0, written_off: 0 },
    ]);
    expect(busy).toMatchObject({ in: 6, out: -3 });
    expect(Object.is(quiet.out, 0)).toBe(true);
  });
});

describe("validateReceipt", () => {
  const form = { quantities: { S: "2", M: "", L: "0" }, unit_cost: "410.50", received_at: "", note: " PO 12 " };

  it("sends only the sizes that arrived", () => {
    expect(validateReceipt(form)).toEqual({
      ok: true,
      value: { lines: [{ size: "S", quantity: 2 }], unit_cost_usd: 410.5, note: "PO 12" },
    });
  });

  it("sends a past date as UTC and refuses a future one", () => {
    const past = validateReceipt({ ...form, received_at: "2026-01-05T09:30" });
    expect(past.ok && past.value.received_at).toBe(new Date("2026-01-05T09:30").toISOString());
    const future = validateReceipt({ ...form, received_at: "2999-01-01T00:00" });
    expect(!future.ok && future.errors.received_at).toMatch(/future/);
  });

  it("needs units and a cost, and names the size with a bad quantity", () => {
    const empty = validateReceipt({ ...form, quantities: { S: "" }, unit_cost: "" });
    expect(!empty.ok && empty.errors).toMatchObject({ quantities: expect.any(String), unit_cost: "Enter an amount" });
    const bad = validateReceipt({ ...form, quantities: { S: "1.5", M: "3" } });
    expect(!bad.ok && bad.errors.quantities).toBe("Size S: enter a whole number");
  });
});

describe("validateWriteOff", () => {
  it("needs a reason and no more units than there are", () => {
    expect(validateWriteOff({ size: "M", quantity: "2", note: "Torn" }, 3)).toEqual({
      ok: true,
      value: { size: "M", quantity: 2, note: "Torn" },
    });
    const bad = validateWriteOff({ size: "M", quantity: "4", note: " " }, 3);
    expect(!bad.ok && bad.errors).toMatchObject({
      quantity: "Enter a whole number from 1 to 3",
      note: "Say why the units are gone",
    });
  });
});
