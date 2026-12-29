"use client";

/**
 * @file stock-page.tsx
 * @description The stock page: what is on hand and what it cost, which sizes run low or are sold
 * out, units in and out per day, and every product's sizes with a button to receive a delivery.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-29
 * @module admin/stock
 */

import { PackagePlus, Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { FlowChart, type Range, RangePicker, RankedChart } from "@/components/admin/charts";
import { useMoney } from "@/components/admin/money-provider";
import { LoadError, PageHeader } from "@/components/admin/page-header";
import { SizeLevels } from "@/components/admin/size-levels";
import { Stat } from "@/components/admin/stat";
import { ReceiveStockDialog } from "@/components/admin/stock-dialogs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { describeError } from "@/lib/api/client";
import type { ProductStock, StockOverview } from "@/lib/api/types";
import { useAdminApi } from "@/lib/api/use-admin-api";
import { countLabel } from "@/lib/format";
import { filterStock, type StockFilter, stockTotals } from "@/lib/stock";
import { useResource } from "@/lib/use-resource";

const FILTERS: Record<StockFilter, string> = {
  all: "Every product",
  attention: "Low or sold out",
  untracked: "Not tracked yet",
};

const VALUE_BARS = 6;

/** The products that hold the most money, for the ranked chart. */
function byValue(products: readonly ProductStock[]) {
  return products
    .filter((product) => product.value_usd > 0)
    .sort((a, b) => b.value_usd - a.value_usd)
    .slice(0, VALUE_BARS)
    .map((product) => ({ label: `${product.code} ${product.title}`, units: product.on_hand, usd: product.value_usd }));
}

function ProductTable({ overview, onReceive }: { overview: StockOverview; onReceive: (product: ProductStock) => void }) {
  const money = useMoney();
  const [filter, setFilter] = useState<StockFilter>("all");
  const [search, setSearch] = useState("");
  const products = filterStock(overview, filter, search);

  return (
    <section aria-labelledby="stock-list" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="stock-list" className="me-auto text-base font-medium">
          Products
        </h2>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute inset-y-0 start-3 my-auto size-4 text-muted-foreground" aria-hidden="true" />
          <Input
            type="search"
            size="md"
            className="ps-9"
            placeholder="Code, title or look"
            aria-label="Search products"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <NativeSelect
          aria-label="Show"
          value={filter}
          onChange={(event) => setFilter(event.target.value as StockFilter)}
        >
          {Object.entries(FILTERS).map(([value, label]) => (
            <NativeSelectOption key={value} value={value}>
              {label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <Card className="py-0">
        <Table className="max-sm:[&_td]:px-2 max-sm:[&_th]:px-2">
          <TableHeader>
            <TableRow>
              <TableHead>Product</TableHead>
              <TableHead className="hidden md:table-cell">Units per size</TableHead>
              <TableHead className="text-end">On hand</TableHead>
              <TableHead className="hidden text-end lg:table-cell">Value at cost</TableHead>
              <TableHead className="text-end">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {products.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="py-10 text-center text-sm whitespace-normal text-muted-foreground">
                  {overview.products.length === 0 ? "No products yet. Add them to a look first." : "No product matches these filters."}
                </TableCell>
              </TableRow>
            ) : null}
            {products.map((product) => {
              const levels = product.track_stock ? (
                <SizeLevels sizes={product.sizes} threshold={overview.low_stock_threshold} />
              ) : (
                <span className="text-xs text-muted-foreground">Not tracked: always available</span>
              );
              return (
                <TableRow key={product.product_id}>
                  <TableCell className="whitespace-normal">
                    <Link
                      href={`/stock/${product.product_id}`}
                      className="rounded-md font-medium outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      {product.code} {product.title}
                    </Link>
                    <span className="block text-xs text-muted-foreground">
                      {product.look_name}
                      {product.is_published ? "" : " · hidden"}
                    </span>
                    <div className="mt-2 md:hidden">{levels}</div>
                  </TableCell>
                  <TableCell className="hidden whitespace-normal md:table-cell">{levels}</TableCell>
                  <TableCell className="text-end">{product.track_stock ? product.on_hand : "—"}</TableCell>
                  <TableCell className="hidden text-end lg:table-cell">{product.track_stock ? money.format(product.value_usd) : "—"}</TableCell>
                  <TableCell className="text-end">
                    <Button
                      variant="outline"
                      size="sm"
                      aria-label={`Receive ${product.code} ${product.title}`}
                      onClick={() => onReceive(product)}
                    >
                      <PackagePlus aria-hidden="true" />
                      <span className="max-sm:sr-only">Receive</span>
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Card>
    </section>
  );
}

/**
 * The stock page body.
 * @returns The page.
 */
export function StockPage() {
  const api = useAdminApi();
  const money = useMoney();
  const [days, setDays] = useState<Range>(30);
  const [receiving, setReceiving] = useState<ProductStock | null>(null);
  const stock = useResource("stock", () => api.stock());
  const activity = useResource(`stock-activity:${days}`, () => api.stockActivity(days));
  const overview = stock.data;
  const totals = overview && stockTotals(overview);

  return (
    <>
      <PageHeader
        title="Stock"
        description="First in, first out: orders take the oldest units first."
        actions={
          totals && totals.untracked > 0 ? (
            <Badge variant="outline">{countLabel(totals.untracked, "product")} not tracked yet</Badge>
          ) : null
        }
      />
      {stock.error && !overview ? (
        <LoadError message={describeError(stock.error)} onRetry={stock.reload} />
      ) : (
        <div className="flex flex-col gap-10">
          <section aria-label="Stock figures" className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <Stat label="Units on hand" value={totals && totals.units.toLocaleString("en-US")} />
              <Stat label="Stock value" value={totals && money.figure(totals.valueUsd)} hint="What the units on hand cost" />
              <Stat
                label="Low sizes"
                value={totals && String(totals.lowSizes)}
                hint={overview && `${countLabel(overview.low_stock_threshold, "unit")} or fewer left`}
              />
              <Stat label="Sold-out sizes" value={totals && String(totals.soldOutSizes)} hint="Shoppers cannot order these" />
            </div>
            <RangePicker value={days} onChange={setDays} />
            <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
              {activity.error && !activity.latest ? (
                <LoadError message={describeError(activity.error)} onRetry={activity.reload} />
              ) : (
                <FlowChart days={activity.latest} stale={activity.loading && activity.latest !== undefined} />
              )}
              <RankedChart
                title="Where the money sits"
                description="Products by the cost of their units on hand today."
                amountLabel="Value"
                items={overview && byValue(overview.products)}
                empty="Receive a delivery with its cost to see this."
              />
            </div>
          </section>
          {overview ? <ProductTable overview={overview} onReceive={setReceiving} /> : <Skeleton className="h-96 w-full rounded-xl" />}
        </div>
      )}
      {receiving ? (
        <ReceiveStockDialog
          product={receiving}
          onClose={() => setReceiving(null)}
          onSaved={() => {
            setReceiving(null);
            stock.reload();
            activity.reload();
          }}
        />
      ) : null}
    </>
  );
}
