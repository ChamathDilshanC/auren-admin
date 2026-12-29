/**
 * @file stat.tsx
 * @description A headline figure on a card, used at the top of the dashboard, orders and stock
 * pages.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module admin/charts
 */

import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Renders a figure with its label.
 * @param props - `label`, `value` (undefined shows a placeholder while loading) and an optional
 *   `hint` line.
 * @returns The card.
 */
export function Stat({ label, value, hint }: { label: string; value: string | undefined; hint?: string }) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <CardTitle className="text-2xl font-light tracking-tight sm:text-3xl">
          {value ?? <Skeleton className="h-9 w-16" />}
        </CardTitle>
        {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      </CardHeader>
    </Card>
  );
}
