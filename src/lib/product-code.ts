/**
 * @file product-code.ts
 * @description Suggests the code for a new product. A code names a look's collection: the
 * initials of the two collaboration names and a number ("AK 07" for Asker × KODA), shared by
 * every product on that look and shown on the storefront as "AK 07 Tech Trench" and
 * "AK 07 · AW26". A new product therefore takes its look's code; the first product of a look
 * gets the look's initials and the number after the highest one in the store.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module admin/editor
 */

/** Digits a new code number is padded to, as in the seed ("AK 07"). */
const CODE_NUMBER_DIGITS = 2;

/** The number at the end of a code ("AK 07" → 7). */
const TRAILING_NUMBER = /(\d+)\s*$/;

/** Initial used when a name has no Latin letter. */
const FALLBACK_INITIAL = "X";

function initial(name: string): string {
  // NFD splits accented letters ("É" → "E" + accent), so "Éclat" still gives "E".
  return name.normalize("NFD").match(/[A-Za-z]/)?.[0]?.toUpperCase() ?? FALLBACK_INITIAL;
}

/**
 * The letters of a look's code: the first letter of each collaboration name.
 * @param primary - The collaboration name, for example "Asker".
 * @param partner - The partner name, for example "KODA".
 * @returns Two capitals, for example "AK".
 */
export function codePrefix(primary: string, partner: string): string {
  return initial(primary) + initial(partner);
}

/**
 * The number at the end of a code.
 * @param code - For example "AK 07".
 * @returns The number (7), or null when the code does not end in digits.
 */
export function codeNumber(code: string): number | null {
  const match = TRAILING_NUMBER.exec(code);
  return match ? Number(match[1]) : null;
}

/**
 * Suggests the code for a new product on a look.
 * @param input - `primary` and `partner` (the look's collaboration names), `lookCodes` (codes of
 *   the look's products, in order) and `storeCodes` (codes of every product in the store).
 * @returns The look's existing code (its first product's), or the look's initials with the next
 *   number after the highest in the store, padded to two digits.
 * @example suggestProductCode({ primary: "Asker", partner: "KODA", lookCodes: ["AK 07"], storeCodes: [] }) // → "AK 07"
 * @example suggestProductCode({ primary: "Auren Denim Edit", partner: "AUREN", lookCodes: [], storeCodes: ["AK 07", "MT 11"] }) // → "AA 12"
 */
export function suggestProductCode({
  primary,
  partner,
  lookCodes,
  storeCodes,
}: {
  primary: string;
  partner: string;
  lookCodes: readonly string[];
  storeCodes: readonly string[];
}): string {
  const own = lookCodes.map((code) => code.trim()).find(Boolean);
  if (own) return own;
  const highest = storeCodes.reduce((max, code) => Math.max(max, codeNumber(code) ?? 0), 0);
  return `${codePrefix(primary, partner)} ${String(highest + 1).padStart(CODE_NUMBER_DIGITS, "0")}`;
}
