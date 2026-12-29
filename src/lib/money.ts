/**
 * @file money.ts
 * @description The currency the admin shows amounts in. Everything is stored in USD; these
 * helpers choose the display currency and its rate, and format amounts in it.
 * @author ChamathDilshanC
 * @created 2026-12-29
 * @lastModified 2026-12-29
 * @module admin/money
 */

import type { Currency, OrderSummary } from "@/lib/api/types";
import { formatConverted, withSymbol } from "@/lib/format";

/** The currency prices, costs and totals are stored in. */
export const BASE_CURRENCY = "USD";

/** What formatting needs to know about a currency; `rate` is units per USD. */
export type DisplayCurrency = Pick<Currency, "code" | "symbol" | "decimals" | "rate">;

const USD: DisplayCurrency = { code: BASE_CURRENCY, symbol: "$", decimals: 2, rate: 1 };

/** Shown instead of an amount until the currency is known, so no figure appears in the wrong one. */
const PENDING = "…";

/** From here figures drop their cents and chart labels are shortened ("Rs 12.4K"). */
const LARGE_FROM = 10_000;
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

/**
 * Chooses the currency to show amounts in.
 * @param currencies - The store's currencies.
 * @param chosen - Code the admin picked in this browser, if any.
 * @param storeDefault - The store's default currency.
 * @param rates - Rates the storefront uses now (live or stored), by code, when known.
 * @returns The picked currency, else the store's default, else USD. Inactive ones are skipped.
 */
export function resolveDisplayCurrency(
  currencies: readonly Currency[],
  chosen: string | null,
  storeDefault: string | undefined,
  rates: Readonly<Record<string, number>> | undefined,
): DisplayCurrency {
  const active = currencies.filter((currency) => currency.is_active);
  const found =
    active.find((currency) => currency.code === chosen) ?? active.find((currency) => currency.code === storeDefault);
  if (!found) return USD;
  const { code, symbol, decimals } = found;
  return { code, symbol, decimals, rate: rates?.[code] ?? found.rate };
}

/** Formats USD amounts in the display currency. */
export interface Money {
  /** Code of the display currency; undefined until it is known. */
  code: string | undefined;
  /** Converts a USD amount, for example to plot it. */
  convert: (usd: number) => number;
  /** Formats a USD amount at today's rate, for example "Rs 14,985.00". */
  format: (usd: number) => string;
  /** Formats a USD amount as a headline figure: without cents once they are only noise. */
  figure: (usd: number) => string;
  /**
   * Formats an amount of an order. In the shopper's own currency it uses the rate stored with
   * the order, so it matches what they saw; otherwise today's rate.
   */
  formatOrder: (usd: number, order: Pick<OrderSummary, "currency_code" | "currency_rate">) => string;
  /** Formats an already converted amount for an axis or a bar label, where cents only add noise. */
  short: (amount: number) => string;
  /** What a USD amount being typed comes to; undefined in USD or while it is not a number. */
  hint: (typed: string) => string | undefined;
}

/**
 * Creates the formatters for a display currency.
 * @param currency - The currency; null while it is loading.
 * @returns The formatters.
 * @example
 * createMoney({ code: "LKR", symbol: "Rs", decimals: 2, rate: 333 }).format(45); // "Rs 14,985.00"
 */
export function createMoney(currency: DisplayCurrency | null): Money {
  if (!currency) {
    const pending = () => PENDING;
    return {
      code: undefined,
      convert: (usd) => usd,
      format: pending,
      figure: pending,
      formatOrder: pending,
      short: pending,
      hint: () => undefined,
    };
  }
  const format = (usd: number) => formatConverted(usd, currency);
  return {
    code: currency.code,
    convert: (usd) => usd * currency.rate,
    format,
    figure: (usd) =>
      Math.abs(usd * currency.rate) >= LARGE_FROM ? formatConverted(usd, { ...currency, decimals: 0 }) : format(usd),
    formatOrder: (usd, order) =>
      formatConverted(usd, order.currency_code === currency.code ? { ...currency, rate: order.currency_rate } : currency),
    short: (amount) => {
      const size = Math.abs(amount);
      const digits = size >= LARGE_FROM ? compact.format(size) : Math.round(size).toLocaleString("en-US");
      return withSymbol(currency.symbol, digits, Math.round(amount) < 0);
    },
    hint: (typed) => {
      const usd = Number(typed);
      if (currency.code === BASE_CURRENCY || typed.trim() === "" || !Number.isFinite(usd) || usd < 0) return undefined;
      return `About ${format(usd)} today.`;
    },
  };
}
