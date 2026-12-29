/**
 * @file page.tsx
 * @description Stock route.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module admin/app/stock
 */

import type { Metadata } from "next";

import { StockPage } from "@/components/admin/stock-page";

export const metadata: Metadata = { title: "Stock" };

/**
 * Renders stock figures and every product's level.
 * @returns The page.
 */
export default function StockRoute() {
  return <StockPage />;
}
