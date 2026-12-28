/**
 * @file types.ts
 * @description Types for the AUREN admin API (`/v1/admin/*`). They mirror the API's Pydantic
 * models one-to-one (snake_case JSON); see the parent repository's docs/API_SPEC.md.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-28
 * @module admin/api
 */

export type TagSide = "left" | "right";

/** Editable product attributes (body of `POST /v1/admin/looks/{id}/products`). */
export interface ProductInput {
  code: string;
  title: string;
  price_usd: number;
  hotspot_x: number;
  hotspot_y: number;
  tag_side: TagSide;
  colour_name: string;
  swatches: string[];
  crop_zoom: number;
  description: string;
  composition: string;
  fit_care: string;
  sizes: string[];
  is_published: boolean;
}

/** A stored product. */
export interface Product extends ProductInput {
  id: string;
  look_id: string;
  sort_order: number;
}

/** Partial product update; `sort_order` is only settable here. */
export type ProductPatch = Partial<ProductInput> & { sort_order?: number };

/** Editable look attributes (body of `POST /v1/admin/looks`). */
export interface LookInput {
  slug: string;
  collab_primary: string;
  collab_partner: string;
  season: string;
  image_url: string;
  image_width: number;
  image_height: number;
  box_x0: number;
  box_y0: number;
  box_x1: number;
  box_y1: number;
  size_range: string;
  is_published: boolean;
}

/** A stored look with its products ordered by `sort_order`. */
export interface Look extends LookInput {
  id: string;
  sort_order: number;
  products: Product[];
}

export type LookPatch = Partial<LookInput>;

/** A display currency; `rate` converts USD into it. */
export interface Currency {
  code: string;
  symbol: string;
  rate: number;
  decimals: number;
  sort_order: number;
  is_active: boolean;
}

export type CurrencyPatch = Partial<Omit<Currency, "code">>;

/** Store-wide settings. */
export interface StoreSettings {
  store_name: string;
  free_shipping_threshold_usd: number;
  shipping_fee_usd: number;
  shipping_note: string;
  /** Code of the currency a first-time storefront visitor sees; must be an active currency. */
  default_currency: string;
  /** Whether the public catalog uses the API's daily market rates instead of the stored ones. */
  live_exchange_rates: boolean;
}

export type StoreSettingsPatch = Partial<StoreSettings>;

/** Where the rates in the public catalog came from (`exchange_rates` of `GET /v1/catalog`). */
export interface ExchangeRates {
  source: "live" | "stored";
  /** Date of the live rates (YYYY-MM-DD); null when the stored rates are used. */
  as_of: string | null;
}

/** The rates the storefront uses right now, read from the public catalog. */
export interface PublishedRates {
  exchange_rates: ExchangeRates;
  /** Rate per USD of every active currency, by code. */
  rates: Record<string, number>;
}

/** Result of `POST /v1/admin/uploads`. */
export interface UploadResult {
  url: string;
  path: string;
  content_type: string;
  size: number;
}

/** The authenticated admin (`GET /v1/admin/me`). */
export interface AdminMe {
  user_id: string;
  email: string | null;
  role: string;
}

/** One entry of a 422 `validation_error` envelope. */
export interface ValidationDetail {
  loc: (string | number)[];
  msg: string;
  type: string;
}
