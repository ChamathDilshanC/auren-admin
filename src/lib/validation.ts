/**
 * @file validation.ts
 * @description Client-side form validation for the admin. Forms keep raw input strings; these
 * functions check them against the same rules the API enforces (field lengths, patterns,
 * ranges, box ordering) and build the request payload. The API re-validates everything, so
 * these checks exist for immediate inline feedback, not for security.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-28
 * @module admin/forms
 */

import type {
  Category,
  Currency,
  CurrencyPatch,
  LookInput,
  ProductInput,
  StoreSettings,
  StoreSettingsPatch,
  TagSide,
} from "@/lib/api/types";

/** Field-level error messages keyed by form field. */
export type FieldErrors<K extends string> = Partial<Record<K, string>>;

/** Either a valid payload or the field errors that block it. */
export type Validation<T, K extends string> = { ok: true; value: T } | { ok: false; errors: FieldErrors<K> };

export const SHORT_TEXT_MAX = 60;
export const LONG_TEXT_MAX = 800;
export const STORE_NAME_MAX = 40;
export const MONEY_MAX = 1_000_000;
export const RATE_MAX = 1_000_000;
export const IMAGE_SIDE_MAX = 20_000;
export const CROP_ZOOM_MIN = 1;
export const CROP_ZOOM_MAX = 6;
export const SWATCHES_MAX = 8;
export const SIZE_LABEL_MAX = 8;

/** Error shown when every size toggle is off. */
const NO_SIZES = "Choose at least one size";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SEASON = /^[A-Z]{2}\d{2}$/;
const IMAGE_URL = /^https?:\/\/\S+$/;
const HEX = /^#[0-9a-fA-F]{6}$/;
const DECIMAL = /^\d+(?:\.\d+)?$/;
const INTEGER = /^-?\d+$/;

/** Parses a plain decimal (no sign, exponent or grouping); null when it is not one. */
export function parseDecimal(text: string): number | null {
  const trimmed = text.trim();
  if (!DECIMAL.test(trimmed)) return null;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
}

function decimals(text: string): number {
  const dot = text.trim().indexOf(".");
  return dot === -1 ? 0 : text.trim().length - dot - 1;
}

function shortText(value: string, label: string, max = SHORT_TEXT_MAX): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return `${label} is required`;
  if (trimmed.length > max) return `${label} must be at most ${max} characters`;
  return undefined;
}

function longText(value: string): string | undefined {
  return value.trim().length > LONG_TEXT_MAX ? `Must be at most ${LONG_TEXT_MAX} characters` : undefined;
}

/** Parses a USD amount with at most two decimals. */
export function money(text: string): { value?: number; error?: string } {
  if (!text.trim()) return { error: "Enter an amount" };
  const value = parseDecimal(text);
  if (value === null) return { error: "Enter a number of 0 or more, like 1240 or 12.50" };
  if (value > MONEY_MAX) return { error: "Must be at most 1,000,000" };
  if (decimals(text) > 2) return { error: "Use at most 2 decimals" };
  return { value };
}

function fraction(text: string): { value?: number; error?: string } {
  const value = parseDecimal(text);
  if (value === null || value > 1) return { error: "Enter a value from 0 to 1" };
  return { value: Math.round(value * 10_000) / 10_000 };
}

/** Parses a whole number within a range. */
export function integerIn(text: string, min: number, max: number): { value?: number; error?: string } {
  const trimmed = text.trim();
  if (!INTEGER.test(trimmed)) return { error: "Enter a whole number" };
  const value = Number(trimmed);
  if (value < min || value > max) return { error: `Enter a whole number from ${min} to ${max}` };
  return { value };
}

/**
 * Drops the messages for fields the user has just edited, so an error disappears as soon as its
 * field changes instead of lingering until the next submit.
 * @param errors - The current field errors.
 * @param keys - The fields that changed.
 * @returns The remaining errors; the same object when none of `keys` had an error, so a React
 * state update with it is a no-op.
 * @example clearErrors({ slug: "Taken", season: "Bad" }, ["slug"]) // → { season: "Bad" }
 */
export function clearErrors<K extends string>(errors: FieldErrors<K>, keys: readonly K[]): FieldErrors<K> {
  if (!keys.some((key) => errors[key] !== undefined)) return errors;
  const next = { ...errors };
  for (const key of keys) delete next[key];
  return next;
}

/**
 * Returns the errors, or the payload when there are none. `build` runs only when every field
 * parsed, which is why the builders below may treat each parsed value as defined.
 */
export function finish<T, K extends string>(errors: FieldErrors<K>, build: () => T): Validation<T, K> {
  return Object.values(errors).some(Boolean) ? { ok: false, errors } : { ok: true, value: build() };
}

/** Raw inputs of the look form. */
export interface LookForm {
  collab_primary: string;
  collab_partner: string;
  season: string;
  slug: string;
  image_url: string;
  image_width: string;
  image_height: string;
  box_x0: string;
  box_y0: string;
  box_x1: string;
  box_y1: string;
  size_range: string;
  is_published: boolean;
}

/**
 * Builds the subject-box inputs from a box (drawn on the canvas or detected from the image).
 * @param box - Subject box fractions.
 * @returns The four box fields with the stored 4 decimals.
 */
export function boxToForm(box: { x0: number; y0: number; x1: number; y1: number }): Pick<LookForm, "box_x0" | "box_y0" | "box_x1" | "box_y1"> {
  return { box_x0: box.x0.toFixed(4), box_y0: box.y0.toFixed(4), box_x1: box.x1.toFixed(4), box_y1: box.y1.toFixed(4) };
}

/**
 * Builds form inputs from a stored look.
 * @param look - The look.
 * @returns Form state.
 */
export function lookToForm(look: LookInput): LookForm {
  return {
    collab_primary: look.collab_primary,
    collab_partner: look.collab_partner,
    season: look.season,
    slug: look.slug,
    image_url: look.image_url,
    image_width: String(look.image_width),
    image_height: String(look.image_height),
    ...boxToForm({ x0: look.box_x0, y0: look.box_y0, x1: look.box_x1, y1: look.box_y1 }),
    size_range: look.size_range,
    is_published: look.is_published,
  };
}

/**
 * Validates the look form.
 * @param form - Raw inputs.
 * @returns The look payload or field errors.
 */
export function validateLookForm(form: LookForm): Validation<LookInput, keyof LookForm> {
  const errors: FieldErrors<keyof LookForm> = {
    collab_primary: shortText(form.collab_primary, "Collaboration name"),
    collab_partner: shortText(form.collab_partner, "Partner name"),
    size_range: form.size_range.trim() ? shortText(form.size_range, "Size range") : NO_SIZES,
  };
  const slug = form.slug.trim();
  if (!SLUG.test(slug) || slug.length < 2 || slug.length > 64) {
    errors.slug = "Use 2–64 lowercase letters, digits and single hyphens";
  }
  if (!SEASON.test(form.season.trim())) errors.season = "Use two capitals and two digits, like AW26";
  const imageUrl = form.image_url.trim();
  if (!IMAGE_URL.test(imageUrl) || imageUrl.length > 2048) errors.image_url = "Enter an http(s) image URL";
  const width = integerIn(form.image_width, 1, IMAGE_SIDE_MAX);
  const height = integerIn(form.image_height, 1, IMAGE_SIDE_MAX);
  errors.image_width = width.error;
  errors.image_height = height.error;

  const x0 = fraction(form.box_x0);
  const y0 = fraction(form.box_y0);
  const x1 = fraction(form.box_x1);
  const y1 = fraction(form.box_y1);
  errors.box_x0 = x0.error;
  errors.box_y0 = y0.error;
  errors.box_x1 = x1.error;
  errors.box_y1 = y1.error;
  if (x0.value !== undefined && x1.value !== undefined && x0.value >= x1.value) {
    errors.box_x1 = "Right edge must be greater than the left edge";
  }
  if (y0.value !== undefined && y1.value !== undefined && y0.value >= y1.value) {
    errors.box_y1 = "Bottom edge must be greater than the top edge";
  }

  return finish(errors, () => ({
    collab_primary: form.collab_primary.trim(),
    collab_partner: form.collab_partner.trim(),
    season: form.season.trim(),
    slug,
    image_url: imageUrl,
    image_width: width.value as number,
    image_height: height.value as number,
    box_x0: x0.value as number,
    box_y0: y0.value as number,
    box_x1: x1.value as number,
    box_y1: y1.value as number,
    size_range: form.size_range.trim(),
    is_published: form.is_published,
  }));
}

/** Raw inputs of the product form. */
export interface ProductForm {
  code: string;
  title: string;
  category: Category;
  price: string;
  colour_name: string;
  tag_side: TagSide;
  swatches: string[];
  crop_zoom: number;
  hotspot_x: string;
  hotspot_y: string;
  sizes: string;
  description: string;
  composition: string;
  fit_care: string;
  is_published: boolean;
}

/**
 * Builds form inputs from a stored product.
 * @param product - The product.
 * @returns Form state.
 */
export function productToForm(product: ProductInput): ProductForm {
  return {
    code: product.code,
    title: product.title,
    category: product.category,
    price: product.price_usd.toFixed(2),
    colour_name: product.colour_name,
    tag_side: product.tag_side,
    swatches: [...product.swatches],
    crop_zoom: product.crop_zoom,
    hotspot_x: product.hotspot_x.toFixed(4),
    hotspot_y: product.hotspot_y.toFixed(4),
    sizes: product.sizes.join(", "),
    description: product.description,
    composition: product.composition,
    fit_care: product.fit_care,
    is_published: product.is_published,
  };
}

/**
 * Splits a comma-separated size list into labels.
 * @param text - For example "S, M, L, XL".
 * @returns Trimmed, non-empty labels in order.
 */
export function parseSizes(text: string): string[] {
  return text
    .split(",")
    .map((size) => size.trim())
    .filter(Boolean);
}

/**
 * Validates the product form.
 * @param form - Raw inputs.
 * @returns The product payload or field errors.
 */
export function validateProductForm(form: ProductForm): Validation<ProductInput, keyof ProductForm> {
  const price = money(form.price);
  const x = fraction(form.hotspot_x);
  const y = fraction(form.hotspot_y);
  const sizes = parseSizes(form.sizes);
  const errors: FieldErrors<keyof ProductForm> = {
    code: shortText(form.code, "Code"),
    title: shortText(form.title, "Title"),
    colour_name: shortText(form.colour_name, "Colour name"),
    price: price.error,
    hotspot_x: x.error,
    hotspot_y: y.error,
    description: longText(form.description),
    composition: longText(form.composition),
    fit_care: longText(form.fit_care),
  };
  if (sizes.length === 0) errors.sizes = NO_SIZES;
  else if (sizes.some((size) => size.length > SIZE_LABEL_MAX)) {
    errors.sizes = `Each size must be at most ${SIZE_LABEL_MAX} characters`;
  } else if (new Set(sizes).size !== sizes.length) errors.sizes = "Sizes must be unique";
  if (form.swatches.length > SWATCHES_MAX) errors.swatches = `Use at most ${SWATCHES_MAX} swatches`;
  else if (form.swatches.some((swatch) => !HEX.test(swatch))) errors.swatches = "Swatches must be #rrggbb colours";
  if (!(form.crop_zoom >= CROP_ZOOM_MIN && form.crop_zoom <= CROP_ZOOM_MAX)) {
    errors.crop_zoom = `Choose a zoom from ${CROP_ZOOM_MIN} to ${CROP_ZOOM_MAX}`;
  }

  return finish(errors, () => ({
    code: form.code.trim(),
    title: form.title.trim(),
    category: form.category,
    price_usd: price.value as number,
    hotspot_x: x.value as number,
    hotspot_y: y.value as number,
    tag_side: form.tag_side,
    colour_name: form.colour_name.trim(),
    swatches: form.swatches.map((swatch) => swatch.toLowerCase()),
    crop_zoom: Math.round(form.crop_zoom * 10) / 10,
    description: form.description.trim(),
    composition: form.composition.trim(),
    fit_care: form.fit_care.trim(),
    sizes,
    is_published: form.is_published,
  }));
}

/** Raw inputs of a currency row. */
export interface CurrencyForm {
  symbol: string;
  rate: string;
  decimals: string;
  sort_order: string;
  is_active: boolean;
}

/**
 * Builds form inputs from a stored currency.
 * @param currency - The currency.
 * @returns Form state.
 */
export function currencyToForm(currency: Currency): CurrencyForm {
  return {
    symbol: currency.symbol,
    rate: String(currency.rate),
    decimals: String(currency.decimals),
    sort_order: String(currency.sort_order),
    is_active: currency.is_active,
  };
}

/** Context a currency row is validated in. */
export interface CurrencyRules {
  /** Whether this is the store's default currency, which the API keeps active. */
  isDefault?: boolean;
}

/**
 * Validates a currency row.
 * @param form - Raw inputs.
 * @param rules - Whether the row is the store's default currency.
 * @returns The update payload or field errors.
 */
export function validateCurrencyForm(
  form: CurrencyForm,
  rules: CurrencyRules = {},
): Validation<Required<CurrencyPatch>, keyof CurrencyForm> {
  const rate = parseDecimal(form.rate);
  const places = integerIn(form.decimals, 0, 4);
  const order = integerIn(form.sort_order, -1_000_000, 1_000_000);
  const symbol = form.symbol.trim();
  const errors: FieldErrors<keyof CurrencyForm> = {
    symbol: symbol.length < 1 || symbol.length > 4 ? "Use 1–4 characters" : undefined,
    rate: rate === null || rate <= 0 || rate > RATE_MAX ? "Enter a rate above 0" : undefined,
    decimals: places.error,
    sort_order: order.error,
    is_active: rules.isDefault && !form.is_active ? "The default currency must stay active" : undefined,
  };
  return finish(errors, () => ({
    symbol,
    rate: rate as number,
    decimals: places.value as number,
    sort_order: order.value as number,
    is_active: form.is_active,
  }));
}

/** Raw inputs of the settings form. */
export interface SettingsForm {
  store_name: string;
  free_shipping_threshold_usd: string;
  shipping_fee_usd: string;
  shipping_note: string;
  default_currency: string;
  live_exchange_rates: boolean;
}

/**
 * Builds form inputs from the stored settings.
 * @param settings - The settings.
 * @returns Form state.
 */
export function settingsToForm(settings: StoreSettings): SettingsForm {
  return {
    store_name: settings.store_name,
    free_shipping_threshold_usd: settings.free_shipping_threshold_usd.toFixed(2),
    shipping_fee_usd: settings.shipping_fee_usd.toFixed(2),
    shipping_note: settings.shipping_note,
    default_currency: settings.default_currency,
    live_exchange_rates: settings.live_exchange_rates,
  };
}

/**
 * Validates the settings form.
 * @param form - Raw inputs.
 * @param activeCodes - Codes of the active currencies; the default must be one of them.
 * @returns The settings payload or field errors.
 */
export function validateSettingsForm(
  form: SettingsForm,
  activeCodes: readonly string[],
): Validation<StoreSettings, keyof SettingsForm> {
  const threshold = money(form.free_shipping_threshold_usd);
  const fee = money(form.shipping_fee_usd);
  const errors: FieldErrors<keyof SettingsForm> = {
    store_name: shortText(form.store_name, "Store name", STORE_NAME_MAX),
    free_shipping_threshold_usd: threshold.error,
    shipping_fee_usd: fee.error,
    shipping_note: longText(form.shipping_note),
    default_currency: activeCodes.includes(form.default_currency) ? undefined : "Choose an active currency",
  };
  return finish(errors, () => ({
    store_name: form.store_name.trim(),
    free_shipping_threshold_usd: threshold.value as number,
    shipping_fee_usd: fee.value as number,
    shipping_note: form.shipping_note.trim(),
    default_currency: form.default_currency,
    live_exchange_rates: form.live_exchange_rates,
  }));
}

/**
 * Keeps only the settings that differ from the stored ones. Sending just the changes keeps a
 * save independent of fields the admin did not touch (for example columns a database has not
 * been migrated to yet).
 * @param next - The validated settings.
 * @param stored - The settings as last loaded or saved.
 * @returns The fields to PATCH; empty when nothing changed.
 */
export function settingsPatch(next: StoreSettings, stored: StoreSettings): StoreSettingsPatch {
  const patch: StoreSettingsPatch = {};
  for (const key of Object.keys(next) as (keyof StoreSettings)[]) {
    if (next[key] !== stored[key]) Object.assign(patch, { [key]: next[key] });
  }
  return patch;
}
