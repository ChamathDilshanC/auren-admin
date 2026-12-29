/**
 * @file stock.ts
 * @description Stock helpers: how a size's level reads (sold out, low, in stock), the totals and
 * filters of the stock page, chart rows, and validation of the receive and write-off forms.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module admin/stock
 */

import type {
  MovementKind,
  ProductStock,
  StockActivityDay,
  StockLot,
  StockOverview,
  StockReceipt,
  StockWriteOff,
} from "@/lib/api/types";
import { type FieldErrors, finish, integerIn, money, type Validation } from "@/lib/validation";

/** Most units one form line accepts; the API's limit. */
export const QUANTITY_MAX = 100_000;
export const STOCK_NOTE_MAX = 200;

export type SizeLevel = "out" | "low" | "ok";

/** Which products the stock table shows. */
export type StockFilter = "all" | "attention" | "untracked";

/**
 * Reads a size's level.
 * @param onHand - Units on hand.
 * @param threshold - The level at and under which a size is low.
 * @returns "out", "low" or "ok".
 */
export function sizeLevel(onHand: number, threshold: number): SizeLevel {
  if (onHand <= 0) return "out";
  return onHand <= threshold ? "low" : "ok";
}

/** Figures at the top of the stock page. Sizes of untracked products are never low or sold out. */
export interface StockTotals {
  units: number;
  valueUsd: number;
  lowSizes: number;
  soldOutSizes: number;
  untracked: number;
}

/**
 * Adds up the stock page's figures.
 * @param overview - The stock overview.
 * @returns The totals.
 */
export function stockTotals({ products, low_stock_threshold }: StockOverview): StockTotals {
  const tracked = products.filter((product) => product.track_stock);
  const levels = tracked.flatMap((product) =>
    product.sizes.map((size) => sizeLevel(size.on_hand, low_stock_threshold)),
  );
  return {
    units: products.reduce((sum, product) => sum + product.on_hand, 0),
    valueUsd: products.reduce((sum, product) => sum + product.value_usd, 0),
    lowSizes: levels.filter((level) => level === "low").length,
    soldOutSizes: levels.filter((level) => level === "out").length,
    untracked: products.length - tracked.length,
  };
}

/**
 * Whether a product has a size that is low or sold out.
 * @param product - The product.
 * @param threshold - The low-stock threshold.
 * @returns False for products whose stock is not tracked.
 */
export function needsAttention(product: ProductStock, threshold: number): boolean {
  return product.track_stock && product.sizes.some((size) => sizeLevel(size.on_hand, threshold) !== "ok");
}

/**
 * Filters the stock table.
 * @param overview - The stock overview.
 * @param filter - Which products to keep.
 * @param search - Text to find in the code, title or look; empty for all.
 * @returns The matching products, in store order.
 */
export function filterStock(overview: StockOverview, filter: StockFilter, search: string): ProductStock[] {
  const needle = search.trim().toLowerCase();
  return overview.products.filter((product) => {
    if (filter === "attention" && !needsAttention(product, overview.low_stock_threshold)) return false;
    if (filter === "untracked" && product.track_stock) return false;
    return `${product.code} ${product.title} ${product.look_name}`.toLowerCase().includes(needle);
  });
}

/**
 * The lots that sell before a newer one of the same size.
 * @param lots - Open lots, oldest first.
 * @returns The id of the first lot of every size that has more than one.
 */
export function nextLots(lots: readonly Pick<StockLot, "id" | "size">[]): Set<string> {
  const isFirst = (index: number) => lots.findIndex((lot) => lot.size === lots[index].size) === index;
  const hasLater = (index: number) => lots.some((lot, other) => other > index && lot.size === lots[index].size);
  return new Set(lots.filter((_, index) => isFirst(index) && hasLater(index)).map((lot) => lot.id));
}

/** One day of the in-and-out chart: `out` is negative, so it is drawn below the baseline. */
export interface FlowDay extends StockActivityDay {
  in: number;
  out: number;
}

/**
 * Turns daily activity into chart rows.
 * @param days - The API's activity.
 * @returns The days with their units in and (negative) units out.
 */
export function flowDays(days: readonly StockActivityDay[]): FlowDay[] {
  return days.map((day) => ({
    ...day,
    in: day.received + day.returned,
    // `|| 0` turns -0 into 0, which would otherwise be shown as "-0".
    out: -(day.sold + day.written_off) || 0,
  }));
}

const MOVEMENT_LABELS: Record<MovementKind, string> = {
  receipt: "Received",
  sale: "Sold",
  return: "Returned",
  write_off: "Written off",
};

/**
 * Names a stock movement.
 * @param kind - The movement's kind.
 * @returns For example "Written off".
 */
export function movementLabel(kind: MovementKind): string {
  return MOVEMENT_LABELS[kind];
}

/** Raw inputs of the receive form: a quantity per size, blank for sizes not in the delivery. */
export interface ReceiptForm {
  quantities: Record<string, string>;
  unit_cost: string;
  /** Local date and time (`datetime-local`); blank for now. */
  received_at: string;
  note: string;
}

/**
 * Validates a delivery.
 * @param form - Raw inputs.
 * @returns The receipt payload or field errors.
 */
export function validateReceipt(form: ReceiptForm): Validation<StockReceipt, keyof ReceiptForm> {
  const errors: FieldErrors<keyof ReceiptForm> = {};
  const lines: StockReceipt["lines"] = [];
  for (const [size, text] of Object.entries(form.quantities)) {
    if (!text.trim() || text.trim() === "0") continue;
    const quantity = integerIn(text, 1, QUANTITY_MAX);
    if (quantity.error) errors.quantities = `Size ${size}: ${quantity.error.toLowerCase()}`;
    else lines.push({ size, quantity: quantity.value as number });
  }
  if (!errors.quantities && lines.length === 0) errors.quantities = "Enter the units received for at least one size";
  const cost = money(form.unit_cost);
  errors.unit_cost = cost.error;
  errors.note = noteProblem(form.note);
  const receivedAt = form.received_at ? new Date(form.received_at) : null;
  if (receivedAt && Number.isNaN(receivedAt.getTime())) errors.received_at = "Enter a date and time";
  else if (receivedAt && receivedAt.getTime() > Date.now()) errors.received_at = "A delivery cannot be in the future";
  return finish(errors, () => ({
    lines,
    unit_cost_usd: cost.value as number,
    ...(receivedAt && { received_at: receivedAt.toISOString() }),
    note: form.note.trim(),
  }));
}

/** Raw inputs of the write-off form. */
export interface WriteOffForm {
  size: string;
  quantity: string;
  note: string;
}

/**
 * Validates a write-off.
 * @param form - Raw inputs.
 * @param onHand - Units on hand in the chosen size.
 * @returns The write-off payload or field errors.
 */
export function validateWriteOff(form: WriteOffForm, onHand: number): Validation<StockWriteOff, keyof WriteOffForm> {
  const quantity = integerIn(form.quantity, 1, Math.max(1, onHand));
  const note = form.note.trim();
  return finish<StockWriteOff, keyof WriteOffForm>(
    {
      size: form.size ? undefined : "Choose a size",
      quantity: quantity.error,
      note: note ? noteProblem(note) : "Say why the units are gone",
    },
    () => ({ size: form.size, quantity: quantity.value as number, note }),
  );
}

function noteProblem(note: string): string | undefined {
  return note.trim().length > STOCK_NOTE_MAX ? `Must be at most ${STOCK_NOTE_MAX} characters` : undefined;
}
