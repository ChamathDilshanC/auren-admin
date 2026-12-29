/**
 * @file orders.test.ts
 * @description Tests the order wording and the amount shown in the shopper's currency.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-29
 * @module admin/orders
 */

import { describe, expect, it } from "vitest";

import { amountsNote, paymentLabel, shopperTotal, statusAction, statusLabel } from "./orders";

describe("status wording", () => {
  it("speaks of collecting when the order is a pickup", () => {
    expect(statusLabel("delivered")).toBe("Delivered");
    expect(statusLabel("delivered", "pickup")).toBe("Collected");
    expect(statusAction("packed", "pickup")).toBe("Mark as ready for pickup");
    expect(statusAction("shipped", "delivery")).toBe("Mark as shipped");
    expect(statusAction("cancelled", "delivery")).toBe("Cancel order");
  });

  it("names payment methods", () => {
    expect(paymentLabel("cod")).toBe("Cash on delivery");
  });
});

describe("shopperTotal", () => {
  const lkr = { code: "LKR", symbol: "Rs", rate: 300, decimals: 2, sort_order: 0, is_active: true };

  it("uses the rate stored with the order, not today's", () => {
    const order = { currency_code: "LKR", currency_rate: 333, total_usd: 100 };
    expect(shopperTotal(order, [lkr], "USD")).toBe("Rs\u00a033,300.00");
  });

  it("falls back to the code when the currency is gone, and skips the currency already shown", () => {
    expect(shopperTotal({ currency_code: "LKR", currency_rate: 333, total_usd: 100 }, [], "USD")).toBe("LKR\u00a033,300.00");
    expect(shopperTotal({ currency_code: "USD", currency_rate: 1, total_usd: 100 }, [lkr], "USD")).toBeNull();
    expect(shopperTotal({ currency_code: "LKR", currency_rate: 333, total_usd: 100 }, [lkr], "LKR")).toBeNull();
  });

  it("says when an order is not shown at its own rate", () => {
    expect(amountsNote({ currency_code: "LKR" }, "LKR")).toBe("Prices are the ones the shopper paid.");
    expect(amountsNote({ currency_code: "LKR" }, "USD")).toBe("Prices are the ones the shopper paid.");
    expect(amountsNote({ currency_code: "EUR" }, "LKR")).toMatch(/paid in EUR, converted at today's rate/);
  });
});
