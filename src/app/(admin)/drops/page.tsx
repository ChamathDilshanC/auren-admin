/**
 * @file page.tsx
 * @description Drops route.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module admin/app/drops
 */

import type { Metadata } from "next";

import { DropsPage } from "@/components/admin/drops-page";

export const metadata: Metadata = { title: "Drops" };

/**
 * Renders the timed drops.
 * @returns The page.
 */
export default function DropsRoute() {
  return <DropsPage />;
}
