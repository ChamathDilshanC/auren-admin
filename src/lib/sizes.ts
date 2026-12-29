/**
 * @file sizes.ts
 * @description Size choices for the admin's size toggles. A look stores its size range as one
 * string ("S-M-L-XL", shown on the storefront as "Size: S-M-L-XL") and a product stores an
 * ordered list. A look's toggles offer the standard letter sizes; a product's offer the sizes of
 * its category, read from the API's size guide (EU sizes for footwear). Any stored label outside
 * them is kept as an extra choice, so editing an older look or product never drops a size.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module admin/forms
 */

import type { Category, FootwearSize, SizeGuide } from "@/lib/api/types";

/** Letter sizes offered by the toggles, smallest first. */
export const STANDARD_SIZES: readonly string[] = ["XS", "S", "M", "L", "XL", "XXL"];

/** The size of an accessory that fits everyone; the API refuses it beside other sizes. */
export const ONE_SIZE = "One size";

/** Sizes a product starts with when none of its old sizes exist in its new category. */
const STARTING_SIZES: Partial<Record<Category, readonly string[]>> = {
  footwear: ["40", "41", "42", "43", "44", "45"],
  accessories: [ONE_SIZE],
};
const STARTING_LETTERS: readonly string[] = ["S", "M", "L", "XL"];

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
 * The choices to show: the offered sizes, then any selected label outside them in its stored
 * order.
 * @param selected - The labels currently selected.
 * @param offered - The sizes on offer (the letter sizes unless a category says otherwise).
 * @returns The labels to render as toggles.
 * @example sizeOptions(["M", "One size"]) // → ["XS", "S", "M", "L", "XL", "XXL", "One size"]
 */
export function sizeOptions(selected: readonly string[], offered: readonly string[] = STANDARD_SIZES): string[] {
  return unique([...offered, ...selected]);
}

/**
 * The sizes a category may use.
 * @param guide - The API's size guide.
 * @param category - The product's category.
 * @returns The labels, smallest first; empty for a category the guide does not know.
 */
export function categorySizes(guide: SizeGuide, category: Category): string[] {
  return guide.categories.find((entry) => entry.key === category)?.sizes ?? [];
}

/**
 * The sizes a product keeps when its category changes: those the new category also has, or a
 * usual starting set when none carry over (letters mean nothing for shoes).
 * @param sizes - The product's sizes before the change.
 * @param category - The new category.
 * @param offered - The sizes of the new category.
 * @returns The sizes to select.
 * @example sizesAfterCategoryChange(["S", "M"], "footwear", ["40", "41"]) // → ["40", "41"]
 */
export function sizesAfterCategoryChange(
  sizes: readonly string[],
  category: Category,
  offered: readonly string[],
): string[] {
  const kept = sizes.filter((size) => offered.includes(size));
  if (kept.length > 0) return kept;
  return (STARTING_SIZES[category] ?? STARTING_LETTERS).filter((size) => offered.includes(size));
}

/**
 * Applies a click on the toggles, keeping "One size" on its own.
 * @param next - The pressed labels after the click.
 * @param previous - The pressed labels before it.
 * @returns `next`, without "One size" or without everything else, whichever was pressed first.
 * @example separateOneSize(["S", "One size"], ["S"]) // → ["One size"]
 */
export function separateOneSize(next: readonly string[], previous: readonly string[]): string[] {
  if (!next.includes(ONE_SIZE) || next.length === 1) return [...next];
  return previous.includes(ONE_SIZE) ? next.filter((size) => size !== ONE_SIZE) : [ONE_SIZE];
}

/**
 * Describes an EU footwear size in the other systems.
 * @param row - A row of the footwear chart.
 * @returns For example "UK 8 · US 9 men, 10.5 women · foot 26.5 cm".
 */
export function describeFootwearSize(row: FootwearSize): string {
  return `UK ${row.uk} · US ${row.us_men} men, ${row.us_women} women · foot ${row.foot_cm} cm`;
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
