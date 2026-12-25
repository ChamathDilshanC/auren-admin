/**
 * @file page.tsx
 * @description Currencies route.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-25
 * @module admin/app/currencies
 */

import type { Metadata } from "next";

import { CurrenciesTable } from "@/components/admin/currencies-table";

export const metadata: Metadata = { title: "Currencies" };

/**
 * Renders the currencies page.
 * @returns The page.
 */
export default function CurrenciesPage() {
  return <CurrenciesTable />;
}
