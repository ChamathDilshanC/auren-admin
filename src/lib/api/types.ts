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

/** What kind of garment a product is; it decides which sizes the product may use. */
export type Category = "outerwear" | "tops" | "dresses" | "bottoms" | "footwear" | "accessories";

/** The sizes one category may use, smallest first. */
export interface CategorySizes {
  key: Category;
  label: string;
  sizes: string[];
}

/** One row of the footwear conversion chart. */
export interface FootwearSize {
  eu: string;
  uk: number;
  us_men: number;
  us_women: number;
  foot_cm: number;
}

/** Sizes per category and the footwear chart (`GET /v1/size-guide`). */
export interface SizeGuide {
  categories: CategorySizes[];
  footwear: FootwearSize[];
}

/** Editable product attributes (body of `POST /v1/admin/looks/{id}/products`). */
export interface ProductInput {
  code: string;
  title: string;
  category: Category;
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
  /** Whether stock limits what can be sold; true once a delivery has been received. */
  track_stock: boolean;
  /** The drop that releases the product, if any. */
  drop_id: string | null;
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

export type OrderStatus = "new" | "packed" | "shipped" | "delivered" | "cancelled";
export type Fulfilment = "delivery" | "pickup";
export type PaymentMethod = "card" | "cod" | "pickup";

/** An order as listed. Amounts are USD; `currency_*` is what the shopper saw. */
export interface OrderSummary {
  id: string;
  number: string;
  status: OrderStatus;
  created_at: string;
  updated_at: string;
  fulfilment: Fulfilment;
  payment_method: PaymentMethod;
  customer_name: string;
  email: string;
  phone: string;
  address_line1: string | null;
  address_line2: string | null;
  city: string | null;
  postal_code: string | null;
  country: string | null;
  currency_code: string;
  currency_rate: number;
  units: number;
  subtotal_usd: number;
  delivery_usd: number;
  total_usd: number;
}

/** One page of `GET /v1/admin/orders`, newest first. */
export interface OrderPage {
  items: OrderSummary[];
  total: number;
}

/** A stored order line, with the product's details as they were when it was ordered. */
export interface OrderItem {
  id: string;
  /** Null once the product has been deleted. */
  product_id: string | null;
  line_no: number;
  code: string;
  title: string;
  colour_name: string;
  size: string;
  quantity: number;
  unit_price_usd: number;
  /** First-in, first-out cost of the line; null when stock was not tracked. */
  cost_usd: number | null;
}

/** A step in an order's history. */
export interface OrderEvent {
  id: number;
  status: OrderStatus;
  note: string;
  actor: string;
  created_at: string;
}

/** An order with its lines, history and the statuses it may move to. */
export interface OrderDetail extends OrderSummary {
  items: OrderItem[];
  events: OrderEvent[];
  next_statuses: OrderStatus[];
}

/** Filters of `GET /v1/admin/orders`. */
export interface OrderQuery {
  status?: OrderStatus;
  search?: string;
  limit: number;
  offset: number;
}

/** Body of `POST /v1/admin/orders/{id}/status`; `from_status` is the status on screen. */
export interface OrderStatusChange {
  from_status: OrderStatus;
  to_status: OrderStatus;
  note: string;
}

/** Sales on one day, without cancelled orders. */
export interface SalesDay {
  date: string;
  orders: number;
  units: number;
  revenue_usd: number;
}

export interface TopProduct {
  code: string;
  title: string;
  units: number;
  revenue_usd: number;
}

/** Aggregates of `GET /v1/admin/orders/stats`. */
export interface SalesStats {
  days: SalesDay[];
  orders: number;
  units: number;
  revenue_usd: number;
  average_order_usd: number;
  /** Revenue of the lines whose cost is known: what `gross_profit_usd` covers. */
  costed_revenue_usd: number;
  gross_profit_usd: number;
  status_counts: Record<OrderStatus, number>;
  top_products: TopProduct[];
}

export interface SizeStock {
  size: string;
  on_hand: number;
}

/** A product's row on the stock page. */
export interface ProductStock {
  product_id: string;
  look_id: string;
  look_name: string;
  code: string;
  title: string;
  category: Category;
  is_published: boolean;
  track_stock: boolean;
  sizes: SizeStock[];
  on_hand: number;
  /** What the units on hand cost. */
  value_usd: number;
}

/** `GET /v1/admin/stock`. A size at or under the threshold counts as low. */
export interface StockOverview {
  low_stock_threshold: number;
  products: ProductStock[];
}

/** A received lot. Lots are listed in the order they are sold. */
export interface StockLot {
  id: string;
  size: string;
  quantity_received: number;
  quantity_remaining: number;
  unit_cost_usd: number;
  received_at: string;
  note: string;
}

export type MovementKind = "receipt" | "sale" | "return" | "write_off";

/** One entry of the stock ledger; `quantity` is negative when units leave. */
export interface StockMovement {
  id: number;
  size: string;
  kind: MovementKind;
  quantity: number;
  unit_cost_usd: number;
  note: string;
  created_at: string;
}

/** `GET /v1/admin/stock/{product_id}`: a product's lot queue and latest movements. */
export interface ProductStockDetail {
  product: ProductStock;
  lots: StockLot[];
  movements: StockMovement[];
}

/** Units in and out on one day (all positive). */
export interface StockActivityDay {
  date: string;
  received: number;
  sold: number;
  returned: number;
  written_off: number;
}

/** Body of `POST /v1/admin/stock/{product_id}/receipts`: one delivery. */
export interface StockReceipt {
  lines: { size: string; quantity: number }[];
  unit_cost_usd: number;
  /** ISO time; now when omitted. */
  received_at?: string;
  note: string;
}

/** Body of `POST /v1/admin/stock/{product_id}/write-offs`. */
export interface StockWriteOff {
  size: string;
  quantity: number;
  note: string;
}

/** Body of `POST /v1/admin/drops` and `PUT /v1/admin/drops/{id}`. */
export interface DropInput {
  name: string;
  note: string;
  starts_at: string;
  /** Null for a drop that stays open. */
  ends_at: string | null;
  /** Units of each product per order; null for no limit. */
  max_per_order: number | null;
  /** The complete list: products left out leave the drop. */
  product_ids: string[];
}

/** A stored drop. */
export interface Drop extends DropInput {
  id: string;
}
