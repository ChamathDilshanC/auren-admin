/**
 * @file order-status-badge.tsx
 * @description An order's status as an icon and a word, so it never depends on colour. New orders
 * are filled with ink because they are the ones waiting for someone.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module admin/orders
 */

import { CircleCheck, CircleX, Inbox, type LucideIcon, Package, Truck } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import type { OrderStatus, OrderSummary } from "@/lib/api/types";
import { statusLabel } from "@/lib/orders";
import { cn } from "@/lib/utils";

/** The icon of each status, shared by the badge and the order history. */
export const STATUS_ICONS: Record<OrderStatus, LucideIcon> = {
  new: Inbox,
  packed: Package,
  shipped: Truck,
  delivered: CircleCheck,
  cancelled: CircleX,
};

/**
 * Renders a status badge.
 * @param props - The order's `status` and `fulfilment`.
 * @returns The badge.
 */
export function OrderStatusBadge({ status, fulfilment }: Pick<OrderSummary, "status" | "fulfilment">) {
  const Icon = STATUS_ICONS[status];
  return (
    <Badge
      variant="outline"
      className={cn(
        status === "new" && "border-transparent bg-primary text-primary-foreground",
        status === "cancelled" && "text-muted-foreground",
      )}
    >
      <Icon data-icon="inline-start" aria-hidden="true" />
      {statusLabel(status, fulfilment)}
    </Badge>
  );
}
