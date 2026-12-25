/**
 * @file format.ts
 * @description Display formatting shared by the admin pages: prices, collaboration names,
 * fractions and slugs.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-25
 * @module admin
 */

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

/**
 * Formats a USD amount.
 * @param value - Amount in US dollars.
 * @returns For example "$1,240.00".
 */
export function formatUsd(value: number): string {
  return usd.format(value);
}

/**
 * Formats an amount converted into a display currency, as the storefront shows it.
 * @param usdValue - Amount in US dollars.
 * @param currency - Symbol, rate and decimals of the display currency.
 * @returns For example "¥187,240".
 */
export function formatConverted(
  usdValue: number,
  currency: { symbol: string; rate: number; decimals: number },
): string {
  const decimals = Math.max(0, Math.min(4, Math.trunc(currency.decimals)));
  const amount = (usdValue * currency.rate).toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return `${currency.symbol}${amount}`;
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
