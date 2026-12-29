/**
 * @file orders.ts
 * @description Wording for orders: status names, the button that moves an order to a status,
 * payment and delivery labels, and the amount the shopper saw in their own currency.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-29
 * @module admin/orders
 */

import type { Currency, OrderStatus, OrderSummary, PaymentMethod } from "@/lib/api/types";
import { formatConverted } from "@/lib/format";
import { BASE_CURRENCY } from "@/lib/money";

/** Every status, in the order an order goes through them. */
export const ORDER_STATUSES: readonly OrderStatus[] = ["new", "packed", "shipped", "delivered", "cancelled"];

const STATUS_LABELS: Record<OrderStatus, string> = {
  new: "New",
  packed: "Packed",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  card: "Card (test mode)",
  cod: "Cash on delivery",
  pickup: "Pay at pickup",
};

/**
 * Names a status.
 * @param status - The status.
 * @param fulfilment - Pickups are collected rather than delivered.
 * @returns For example "Packed", or "Collected" for a delivered pickup.
 */
export function statusLabel(status: OrderStatus, fulfilment: OrderSummary["fulfilment"] = "delivery"): string {
  if (fulfilment === "pickup" && status === "packed") return "Ready for pickup";
  if (fulfilment === "pickup" && status === "delivered") return "Collected";
  return STATUS_LABELS[status];
}

/**
 * Names the button that moves an order to a status.
 * @param status - The status it moves to.
 * @param fulfilment - How the order is handed over.
 * @returns For example "Mark as shipped".
 */
export function statusAction(status: OrderStatus, fulfilment: OrderSummary["fulfilment"]): string {
  if (status === "cancelled") return "Cancel order";
  return `Mark as ${statusLabel(status, fulfilment).toLowerCase()}`;
}

/**
 * Names a payment method.
 * @param method - The method stored with the order.
 * @returns For example "Cash on delivery".
 */
export function paymentLabel(method: PaymentMethod): string {
  return PAYMENT_LABELS[method];
}

/**
 * The order total as the shopper saw it, at the rate stored with the order.
 * @param order - The order.
 * @param currencies - The store's currencies, for the symbol and decimals.
 * @param shownIn - Code of the currency the admin already shows the order in.
 * @returns For example "Rs 412,920.00"; null when that currency is already shown.
 */
export function shopperTotal(
  order: Pick<OrderSummary, "currency_code" | "currency_rate" | "total_usd">,
  currencies: readonly Currency[],
  shownIn: string | undefined,
): string | null {
  if (order.currency_code === shownIn) return null;
  const currency = currencies.find((entry) => entry.code === order.currency_code);
  return formatConverted(order.total_usd, {
    symbol: currency?.symbol ?? order.currency_code,
    decimals: currency?.decimals ?? 2,
    rate: order.currency_rate,
  });
}

/**
 * Says which rate an order's amounts are shown at.
 * @param order - The order.
 * @param shownIn - Code of the currency the admin shows it in; undefined while loading.
 * @returns For example "Prices are the ones the shopper paid."
 */
export function amountsNote(order: Pick<OrderSummary, "currency_code">, shownIn: string | undefined): string {
  // USD needs no rate, and the shopper's own currency uses the rate stored with the order.
  const exact = shownIn === undefined || shownIn === BASE_CURRENCY || shownIn === order.currency_code;
  return exact
    ? "Prices are the ones the shopper paid."
    : `Prices are the ones the shopper paid in ${order.currency_code}, converted at today's rate.`;
}
