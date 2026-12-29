/**
 * @file size-levels.tsx
 * @description A product's units per size as a row of boxes. Low and sold-out sizes carry an icon
 * and a spoken label as well as a colour.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module admin/stock
 */

import { CircleX, TriangleAlert } from "lucide-react";

import type { SizeStock } from "@/lib/api/types";
import { type SizeLevel, sizeLevel } from "@/lib/stock";
import { cn } from "@/lib/utils";

const SPOKEN: Record<SizeLevel, string> = { out: ", sold out", low: ", low", ok: "" };

/**
 * Renders the units on hand per size.
 * @param props - `sizes` and `threshold` (at and under which a size is low).
 * @returns The list.
 */
export function SizeLevels({ sizes, threshold }: { sizes: readonly SizeStock[]; threshold: number }) {
  return (
    <ul className="flex flex-wrap gap-1.5">
      {sizes.map(({ size, on_hand }) => {
        const level = sizeLevel(on_hand, threshold);
        return (
          <li
            key={size}
            className={cn(
              "inline-flex h-7 items-stretch overflow-hidden rounded-md border border-border bg-background text-xs tabular-nums",
              level === "low" && "border-warning/40 text-warning",
              level === "out" && "border-destructive/30 text-destructive",
            )}
          >
            {/* The size sits on a shaded cell: beside a plain count, a shoe size reads as a number of units. */}
            <span className="flex items-center border-e border-inherit bg-muted px-2 font-medium text-foreground">{size}</span>
            <span className="flex items-center gap-1 px-2">
              {level === "low" ? <TriangleAlert className="size-3" aria-hidden="true" /> : null}
              {level === "out" ? <CircleX className="size-3" aria-hidden="true" /> : null}
              {on_hand}
              <span className="sr-only">on hand{SPOKEN[level]}</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
