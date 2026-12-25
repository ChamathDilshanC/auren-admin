/**
 * @file stats.ts
 * @description Dashboard figures derived from the admin look list.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-25
 * @module admin/dashboard
 */

import type { Look } from "@/lib/api/types";

/** Counts and average shown on the dashboard. */
export interface CatalogStats {
  looks: number;
  publishedLooks: number;
  products: number;
  /** Published products on published looks: what the storefront shows. */
  liveProducts: number;
  /** Mean USD price over every product; null when there are none. */
  averagePriceUsd: number | null;
}

/**
 * Computes the dashboard figures.
 * @param looks - Every look with its products.
 * @returns The figures.
 */
export function catalogStats(looks: readonly Look[]): CatalogStats {
  const products = looks.flatMap((look) => look.products);
  const total = products.reduce((sum, product) => sum + product.price_usd, 0);
  return {
    looks: looks.length,
    publishedLooks: looks.filter((look) => look.is_published).length,
    products: products.length,
    liveProducts: looks
      .filter((look) => look.is_published)
      .reduce((count, look) => count + look.products.filter((product) => product.is_published).length, 0),
    averagePriceUsd: products.length ? Math.round((total / products.length) * 100) / 100 : null,
  };
}
