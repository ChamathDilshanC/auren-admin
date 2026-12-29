/**
 * @file format.ts
 * @description Display formatting shared by the admin pages: prices, exchange rates, dates and
 * times, collaboration names, fractions and slugs.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-29
 * @module admin
 */

/** A symbol that ends in a letter ("Rs", "kr") is set apart from the digits, as on the storefront. */
const LETTER_END = /\p{L}$/u;

/**
 * Puts a currency symbol before formatted digits.
 * @param symbol - The currency's symbol.
 * @param digits - The formatted amount, without a sign.
 * @param negative - Whether the amount is below zero.
 * @returns For example "$1,240", "Rs\u00a01,240" or "-Rs\u00a01,240".
 */
export function withSymbol(symbol: string, digits: string, negative = false): string {
  return `${negative ? "-" : ""}${symbol}${LETTER_END.test(symbol) ? "\u00a0" : ""}${digits}`;
}

/**
 * Formats an amount converted into a display currency, as the storefront shows it.
 * @param usdValue - Amount in US dollars.
 * @param currency - Symbol, rate and decimals of the display currency.
 * @returns For example "¥187,240" or "Rs\u00a0412,920.00".
 */
export function formatConverted(
  usdValue: number,
  currency: { symbol: string; rate: number; decimals: number },
): string {
  const decimals = Math.max(0, Math.min(4, Math.trunc(currency.decimals)));
  const amount = usdValue * currency.rate;
  const digits = Math.abs(amount).toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  // Judged after rounding, so a rounding error a hair below zero does not read "-0.00".
  return withSymbol(currency.symbol, digits, Number(amount.toFixed(decimals)) < 0);
}

/**
 * Formats an exchange rate with up to four decimals.
 * @param rate - Units of a currency per USD.
 * @returns For example "332.954" or "0.9214".
 */
export function formatRate(rate: number): string {
  return rate.toLocaleString("en-US", { maximumFractionDigits: 4 });
}

/**
 * Formats the date of a rate snapshot.
 * @param isoDate - A calendar date, YYYY-MM-DD.
 * @returns For example "27 Dec 2026"; the input unchanged when it is not a valid date.
 */
export function formatRateDate(isoDate: string): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate) || Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

/**
 * Formats a moment in the admin's own time zone.
 * @param iso - An ISO 8601 time.
 * @returns For example "28 Dec 2026, 19:05".
 */
export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Formats the date of a moment in the admin's own time zone, where the time does not fit.
 * @param iso - An ISO 8601 time.
 * @returns For example "28 Dec 2026".
 */
export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

/**
 * Formats a calendar date for a chart axis.
 * @param isoDate - YYYY-MM-DD.
 * @returns For example "28 Dec".
 */
export function formatDay(isoDate: string): string {
  return new Date(`${isoDate}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

/**
 * The collaboration name as the storefront shows it.
 * @param look - Primary and partner names.
 * @returns For example "Asker × KODA".
 */
export function collabName(look: { collab_primary: string; collab_partner: string }): string {
  return `${look.collab_primary} × ${look.collab_partner}`;
}

/**
 * Formats a stored fraction with its full 4-decimal precision.
 * @param value - Fraction 0–1.
 * @returns For example "0.4400".
 */
export function formatFraction(value: number): string {
  return value.toFixed(4);
}

/**
 * Builds a URL slug from free text (lowercase ASCII letters, digits and single hyphens).
 * @param parts - Words to join, such as the collaboration names and season.
 * @returns The slug; empty when nothing usable remains.
 * @example
 * slugify("Asker", "KODA", "AW26"); // "asker-koda-aw26"
 */
export function slugify(...parts: string[]): string {
  return parts
    .join(" ")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64)
    .replace(/-+$/, "");
}

/**
 * Pluralises a count.
 * @param count - The number.
 * @param singular - Singular noun.
 * @param plural - Plural noun (defaults to singular + "s").
 * @returns For example "1 product" or "3 products".
 */
export function countLabel(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}
