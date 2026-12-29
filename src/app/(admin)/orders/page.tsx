/**
 * @file page.tsx
 * @description Orders route.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module admin/app/orders
 */

import type { Metadata } from "next";

import { OrdersPage } from "@/components/admin/orders-page";

export const metadata: Metadata = { title: "Orders" };

/**
 * Renders sales figures and the order list.
 * @returns The page.
 */
export default function OrdersRoute() {
  return <OrdersPage />;
}
