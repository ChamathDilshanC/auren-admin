/**
 * @file page.tsx
 * @description Order detail route. The id is runtime data under Cache Components, so it is read inside a
 * Suspense boundary.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module admin/app/orders
 */

import type { Metadata } from "next";
import { Suspense } from "react";

import { OrderView } from "@/components/admin/order-view";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Order" };

/**
 * Renders one order.
 * @param props - Route params (a promise of `{ id }`).
 * @returns The page.
 */
export default function OrderRoute({ params }: PageProps<"/orders/[id]">) {
  return (
    <Suspense fallback={<Skeleton className="h-[70dvh] w-full rounded-xl" />}>
      {params.then(({ id }) => (
        <OrderView orderId={id} />
      ))}
    </Suspense>
  );
}
