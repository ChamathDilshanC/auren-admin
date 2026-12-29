"use client";

/**
 * @file products-panel.tsx
 * @description The products of a look, in tag order: select one to place its hotspot on the
 * canvas, reorder, edit (dialog) or delete (confirmation). Presentational: the editor owns the
 * data and performs the requests.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-29
 * @module admin/editor
 */

import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from "lucide-react";

import { useMoney } from "@/components/admin/money-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Product } from "@/lib/api/types";
import { cn } from "@/lib/utils";

/**
 * Renders the product list.
 * @param props - `products`; `selectedId` with `onSelect`; `busy` (disables ordering while a
 *   request runs); `onAdd`, `onEdit`, `onDelete` and `onMove(index, offset)` callbacks.
 * @returns The panel.
 */
export function ProductsPanel({
  products,
  selectedId,
  busy,
  onSelect,
  onAdd,
  onEdit,
  onDelete,
  onMove,
}: {
  products: Product[];
  selectedId: string | null;
  busy: boolean;
  onSelect: (id: string) => void;
  onAdd: () => void;
  onEdit: (product: Product) => void;
  onDelete: (product: Product) => void;
  onMove: (index: number, offset: -1 | 1) => void;
}) {
  const money = useMoney();
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Select a product, then click the image to place its hotspot. The order sets the tag order.
        </p>
        <Button size="sm" onClick={onAdd}>
          <Plus aria-hidden="true" />
          Add product
        </Button>
      </div>
      {products.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          No products on this look yet.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {products.map((product, index) => {
            const selected = product.id === selectedId;
            const name = `${product.code} ${product.title}`;
            return (
              <li
                key={product.id}
                className={cn(
                  "flex items-center gap-2 rounded-xl border border-border bg-card p-2 ps-3 transition-colors",
                  selected && "border-[#1747e6] ring-3 ring-[#1747e6]/15",
                )}
              >
                <button
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onSelect(product.id)}
                  className="flex min-w-0 flex-1 items-center gap-3 rounded-md text-start outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "size-3 shrink-0 rounded-full border-2 border-white bg-[#0d0d0d] shadow-[0_1px_4px_rgba(0,0,0,.3)]",
                      selected && "bg-[#1747e6]",
                    )}
                  />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{name}</span>
                    <span className="block text-xs text-muted-foreground tabular-nums">
                      <span className="text-price">{money.format(product.price_usd)}</span> · {product.colour_name} ·{" "}
                      {product.sizes.join("/")}
                    </span>
                  </span>
                </button>
                {!product.is_published ? <Badge variant="outline">Hidden</Badge> : null}
                <div className="flex shrink-0 items-center">
                  <Button variant="ghost" size="icon-xs" aria-label={`Move ${name} up`} disabled={busy || index === 0} onClick={() => onMove(index, -1)}>
                    <ArrowUp aria-hidden="true" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    aria-label={`Move ${name} down`}
                    disabled={busy || index === products.length - 1}
                    onClick={() => onMove(index, 1)}
                  >
                    <ArrowDown aria-hidden="true" />
                  </Button>
                  <Button variant="ghost" size="icon-sm" aria-label={`Edit ${name}`} onClick={() => onEdit(product)}>
                    <Pencil aria-hidden="true" />
                  </Button>
                  <Button variant="ghost" size="icon-sm" aria-label={`Delete ${name}`} onClick={() => onDelete(product)}>
                    <Trash2 aria-hidden="true" />
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
