"use client";

/**
 * @file product-stock-view.tsx
 * @description One product's stock: units per size, the first-in, first-out queue of lots with
 * the lot each size sells from next, and the latest movements.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-29
 * @module admin/stock
 */

import { PackageMinus, PackagePlus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { useMoney } from "@/components/admin/money-provider";
import { LoadError, PageHeader } from "@/components/admin/page-header";
import { SizeLevels } from "@/components/admin/size-levels";
import { Stat } from "@/components/admin/stat";
import { ReceiveStockDialog, WriteOffDialog } from "@/components/admin/stock-dialogs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ApiError, describeError } from "@/lib/api/client";
import type { ProductStockDetail, StockLot, StockMovement } from "@/lib/api/types";
import { useAdminApi } from "@/lib/api/use-admin-api";
import { formatDate, formatDateTime } from "@/lib/format";
import { movementLabel, nextLots } from "@/lib/stock";
import { useResource } from "@/lib/use-resource";

const breadcrumb = (
  <Link href="/stock" className="hover:text-foreground">
    Stock
  </Link>
);

function LotQueue({ lots }: { lots: readonly StockLot[] }) {
  const money = useMoney();
  const next = nextLots(lots);
  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle>Queue</CardTitle>
        <CardDescription>Oldest first. Each size sells from its first lot until that lot is empty.</CardDescription>
      </CardHeader>
      <CardContent>
        {lots.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No units on hand.</p>
        ) : (
          <Table className="max-sm:[&_td]:px-2 max-sm:[&_th]:px-2">
            <TableHeader>
              <TableRow>
                <TableHead>Arrived</TableHead>
                <TableHead>Size</TableHead>
                <TableHead className="text-end">Left</TableHead>
                <TableHead className="text-end">Unit cost</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {lots.map((lot) => (
                <TableRow key={lot.id}>
                  <TableCell className="whitespace-normal">
                    <span className="whitespace-nowrap sm:hidden">{formatDate(lot.received_at)}</span>
                    <span className="max-sm:hidden">{formatDateTime(lot.received_at)}</span>
                    {lot.note ? <span className="block text-xs break-words text-muted-foreground">{lot.note}</span> : null}
                  </TableCell>
                  <TableCell>
                    <span className="flex flex-wrap items-center gap-2">
                      {lot.size}
                      {next.has(lot.id) ? <Badge variant="outline">Sells next</Badge> : null}
                    </span>
                  </TableCell>
                  <TableCell className="text-end">
                    {lot.quantity_remaining} <span className="text-muted-foreground">of {lot.quantity_received}</span>
                  </TableCell>
                  <TableCell className="text-end">{money.format(lot.unit_cost_usd)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

function Movements({ movements }: { movements: readonly StockMovement[] }) {
  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle>Movements</CardTitle>
        <CardDescription>The latest 50, newest first.</CardDescription>
      </CardHeader>
      <CardContent>
        {movements.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Nothing has moved yet.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border text-sm">
            {movements.map((movement) => (
              <li key={movement.id} className="flex items-baseline justify-between gap-4 py-2.5">
                <span className="min-w-0">
                  <span className="font-medium">{movementLabel(movement.kind)}</span> · size {movement.size}
                  <span className="block text-xs break-words text-muted-foreground">
                    {formatDateTime(movement.created_at)}
                    {movement.note ? ` · ${movement.note}` : ""}
                  </span>
                </span>
                <span className="shrink-0 tabular-nums">
                  {movement.quantity > 0 ? "+" : "−"}
                  {Math.abs(movement.quantity)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

/**
 * Loads and renders a product's stock.
 * @param props - `productId`: the product's UUID from the route.
 * @returns The page, a loading state, or a not-found/error state.
 */
export function ProductStockView({ productId }: { productId: string }) {
  const api = useAdminApi();
  const money = useMoney();
  const [dialog, setDialog] = useState<"receive" | "write-off" | null>(null);
  const loaded = useResource(`product-stock:${productId}`, async () => {
    // The threshold belongs to the overview, so the boxes here read the same as on the list.
    const [detail, overview] = await Promise.all([api.productStock(productId), api.stock()]);
    return { detail, threshold: overview.low_stock_threshold };
  });

  if (loaded.error && !loaded.data) {
    const notFound = loaded.error instanceof ApiError && (loaded.error.status === 404 || loaded.error.status === 422);
    return (
      <>
        <PageHeader breadcrumb={breadcrumb} title={notFound ? "Product not found" : "Product stock"} />
        {notFound ? (
          <p className="text-sm text-muted-foreground">This product does not exist or was deleted.</p>
        ) : (
          <LoadError message={describeError(loaded.error)} onRetry={loaded.reload} />
        )}
      </>
    );
  }
  if (!loaded.data) {
    return (
      <>
        <PageHeader breadcrumb={breadcrumb} title={<Skeleton className="h-8 w-64" />} />
        <Skeleton className="h-96 w-full rounded-xl" />
      </>
    );
  }

  const { detail, threshold } = loaded.data;
  const { product, lots, movements } = detail;
  const dialogProps = {
    product,
    onClose: () => setDialog(null),
    onSaved: (next: ProductStockDetail) => {
      loaded.setData(() => ({ detail: next, threshold }));
      setDialog(null);
    },
  };

  return (
    <>
      <PageHeader
        breadcrumb={breadcrumb}
        title={`${product.code} ${product.title}`}
        description={
          <>
            <Link href={`/looks/${product.look_id}`} className="underline underline-offset-4">
              {product.look_name}
            </Link>
            {product.is_published ? "" : " · hidden on the storefront"}
          </>
        }
        actions={
          <>
            <Button variant="outline" disabled={product.on_hand === 0} onClick={() => setDialog("write-off")}>
              <PackageMinus aria-hidden="true" />
              Write off
            </Button>
            <Button onClick={() => setDialog("receive")}>
              <PackagePlus aria-hidden="true" />
              Receive
            </Button>
          </>
        }
      />
      <div className="flex flex-col gap-6">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Stat label="Units on hand" value={product.track_stock ? String(product.on_hand) : "—"} />
          <Stat label="Value at cost" value={product.track_stock ? money.figure(product.value_usd) : "—"} />
          <Card size="sm" className="col-span-2">
            <CardHeader>
              <CardDescription>Units per size</CardDescription>
              {product.track_stock ? (
                <SizeLevels sizes={product.sizes} threshold={threshold} />
              ) : (
                <p className="text-sm text-muted-foreground">
                  Not tracked: shoppers can always order it. Receiving its first delivery turns tracking on.
                </p>
              )}
            </CardHeader>
          </Card>
        </div>
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <LotQueue lots={lots} />
          <Movements movements={movements} />
        </div>
      </div>
      {dialog === "receive" ? <ReceiveStockDialog {...dialogProps} /> : null}
      {dialog === "write-off" ? <WriteOffDialog {...dialogProps} /> : null}
    </>
  );
}
