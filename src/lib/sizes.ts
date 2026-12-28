/**
 * @file sizes.ts
 * @description Size choices for the admin's size toggles. A look stores its size range as one
 * string ("S-M-L-XL", shown on the storefront as "Size: S-M-L-XL") and a product stores an
 * ordered list. The toggles offer the standard letter sizes; any stored label outside them is
 * kept as an extra choice, so editing an older look or product never drops a size.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module admin/forms
 */

/** Letter sizes offered by the toggles, smallest first. */
export const STANDARD_SIZES: readonly string[] = ["XS", "S", "M", "L", "XL", "XXL"];

/** Separators accepted in a stored size range: hyphen, en dash, slash or comma. */
const RANGE_SEPARATOR = /\s*[-–/,]\s*/;

/**
 * Splits a stored size range into its labels.
 * @param text - For example "S-M-L-XL".
 * @returns Trimmed, non-empty, unique labels in stored order.
 * @example parseSizeRange("S-M-L-XL") // → ["S", "M", "L", "XL"]
 */
export function parseSizeRange(text: string): string[] {
  return unique(text.split(RANGE_SEPARATOR).map((size) => size.trim()).filter(Boolean));
}

/**
 * Joins sizes into the stored size-range form.
 * @param sizes - Labels in order.
 * @returns For example "S-M-L-XL"; empty when there are none.
 */
export function formatSizeRange(sizes: readonly string[]): string {
  return sizes.join("-");
}

/**
 * The choices to show: the standard sizes, then any selected label outside them in its stored
 * order.
 * @param selected - The labels currently selected.
 * @returns The labels to render as toggles.
 * @example sizeOptions(["M", "One size"]) // → ["XS", "S", "M", "L", "XL", "XXL", "One size"]
 */
export function sizeOptions(selected: readonly string[]): string[] {
  return unique([...STANDARD_SIZES, ...selected]);
}

/**
 * Puts selected labels in the order of the choices, so toggling sizes on in any order still
 * stores them smallest first.
 * @param selected - The pressed labels, in any order.
 * @param options - The choices, in display order.
 * @returns The pressed labels in display order; labels missing from `options` go last.
 * @example orderSizes(["XL", "S"], STANDARD_SIZES) // → ["S", "XL"]
 */
export function orderSizes(selected: readonly string[], options: readonly string[]): string[] {
  const rank = (size: string) => {
    const index = options.indexOf(size);
    return index === -1 ? options.length : index;
  };
  return unique(selected).sort((a, b) => rank(a) - rank(b));
}

/**
 * The hint under a look's size toggles, naming what the storefront will show.
 * @param range - The size range as stored, for example "S-M-L-XL".
 * @returns The hint text.
 */
export function sizeRangeHint(range: string): string {
  const shown = range.trim();
  return shown ? `Click a size to turn it on or off. The storefront shows “Size: ${shown}”.` : "Click a size to turn it on or off.";
}

function unique(values: readonly string[]): string[] {
  return [...new Set(values)];
}
