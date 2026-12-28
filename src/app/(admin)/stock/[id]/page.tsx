/**
 * @file page.tsx
 * @description Product stock route. The id is runtime data under Cache Components, so it is read inside a
 * Suspense boundary.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module admin/app/stock
 */

import type { Metadata } from "next";
import { Suspense } from "react";

import { ProductStockView } from "@/components/admin/product-stock-view";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Product stock" };

/**
 * Renders one product's stock.
 * @param props - Route params (a promise of `{ id }`).
 * @returns The page.
 */
export default function ProductStockRoute({ params }: PageProps<"/stock/[id]">) {
  return (
    <Suspense fallback={<Skeleton className="h-[70dvh] w-full rounded-xl" />}>
      {params.then(({ id }) => (
        <ProductStockView productId={id} />
      ))}
    </Suspense>
  );
}
