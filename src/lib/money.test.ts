/**
 * @file money.test.ts
 * @description Tests which currency the admin shows amounts in, at which rate, and how the
 * amounts read in it.
 * @author ChamathDilshanC
 * @created 2026-12-29
 * @lastModified 2026-12-29
 * @module admin/money
 */

import { describe, expect, it } from "vitest";

import type { Currency } from "@/lib/api/types";

import { createMoney, resolveDisplayCurrency } from "./money";

const currency = (code: string, symbol: string, rate: number, is_active = true): Currency => ({
  code,
  symbol,
  rate,
  decimals: 2,
  sort_order: 0,
  is_active,
});
const STORE = [currency("LKR", "Rs", 333), currency("USD", "$", 1), currency("EUR", "€", 0.9), currency("GBP", "£", 0.8, false)];

describe("resolveDisplayCurrency", () => {
  it("shows the store's default until the admin picks another currency", () => {
    expect(resolveDisplayCurrency(STORE, null, "LKR", undefined).code).toBe("LKR");
    expect(resolveDisplayCurrency(STORE, "EUR", "LKR", undefined).code).toBe("EUR");
  });

  it("ignores a picked currency that is gone or switched off", () => {
    expect(resolveDisplayCurrency(STORE, "GBP", "LKR", undefined).code).toBe("LKR");
    expect(resolveDisplayCurrency(STORE, "XXX", "LKR", undefined).code).toBe("LKR");
  });

  it("falls back to USD when nothing is known", () => {
    expect(resolveDisplayCurrency([], "LKR", undefined, undefined)).toEqual({ code: "USD", symbol: "$", decimals: 2, rate: 1 });
  });

  it("uses the rate the storefront uses, and the stored one without it", () => {
    expect(resolveDisplayCurrency(STORE, null, "LKR", { LKR: 330.5 }).rate).toBe(330.5);
    expect(resolveDisplayCurrency(STORE, null, "LKR", {}).rate).toBe(333);
  });
});

describe("createMoney", () => {
  const lkr = createMoney({ code: "LKR", symbol: "Rs", decimals: 2, rate: 333 });
  const usd = createMoney({ code: "USD", symbol: "$", decimals: 2, rate: 1 });

  it("formats USD amounts in the display currency", () => {
    expect(lkr.format(45)).toBe("Rs\u00a014,985.00");
    expect(usd.format(45)).toBe("$45.00");
    expect(lkr.convert(2)).toBe(666);
  });

  it("shows an order at its own rate in the shopper's currency, and at today's rate otherwise", () => {
    expect(lkr.formatOrder(100, { currency_code: "LKR", currency_rate: 300 })).toBe("Rs\u00a030,000.00");
    expect(lkr.formatOrder(100, { currency_code: "EUR", currency_rate: 0.9 })).toBe("Rs\u00a033,300.00");
    expect(usd.formatOrder(100, { currency_code: "LKR", currency_rate: 300 })).toBe("$100.00");
  });

  it("drops the cents of large headline figures", () => {
    expect(lkr.figure(2670)).toBe("Rs\u00a0889,110");
    expect(lkr.figure(25)).toBe("Rs\u00a08,325.00");
    expect(usd.figure(-12_000.4)).toBe("-$12,000");
  });

  it("shortens converted amounts for charts only where they are long", () => {
    expect(usd.short(1240.4)).toBe("$1,240");
    expect(usd.short(12_400)).toBe("$12.4K");
    expect(lkr.short(690_975)).toBe("Rs\u00a0691K");
    expect(lkr.short(-8325)).toBe("-Rs\u00a08,325");
  });

  it("explains a typed USD amount, unless amounts are shown in USD", () => {
    expect(lkr.hint("45")).toBe("About Rs\u00a014,985.00 today.");
    expect(lkr.hint(" ")).toBeUndefined();
    expect(lkr.hint("4x")).toBeUndefined();
    expect(usd.hint("45")).toBeUndefined();
  });

  it("shows no figure before the currency is known", () => {
    const pending = createMoney(null);
    expect(pending.format(45)).toBe("…");
    expect(pending.code).toBeUndefined();
  });
});
