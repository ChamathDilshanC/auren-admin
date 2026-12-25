/**
 * @file page.tsx
 * @description Looks list route.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-25
 * @module admin/app/looks
 */

import type { Metadata } from "next";

import { LooksTable } from "@/components/admin/looks-table";

export const metadata: Metadata = { title: "Looks" };

/**
 * Renders the looks list.
 * @returns The page.
 */
export default function LooksPage() {
  return <LooksTable />;
}
