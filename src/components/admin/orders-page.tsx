"use client";

/**
 * @file orders-page.tsx
 * @description The orders page: sales figures and charts for a chosen period, then every order
 * with a status filter, a search over number, customer, email and phone, and paging.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-29
 * @module admin/orders
 */

import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { type Range, RangePicker, RankedChart, SalesChart } from "@/components/admin/charts";
import { useMoney } from "@/components/admin/money-provider";
import { OrderStatusBadge } from "@/components/admin/order-status-badge";
import { LoadError, PageHeader } from "@/components/admin/page-header";
import { Stat } from "@/components/admin/stat";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { describeError } from "@/lib/api/client";
import type { OrderStatus, SalesStats } from "@/lib/api/types";
import { useAdminApi } from "@/lib/api/use-admin-api";
import { countLabel, formatDateTime } from "@/lib/format";
import type { Money } from "@/lib/money";
import { ORDER_STATUSES, paymentLabel, statusLabel } from "@/lib/orders";
import { useDebounced } from "@/lib/use-debounced";
import { useResource } from "@/lib/use-resource";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 20;

function profitHint(stats: SalesStats, money: Money): string {
  if (stats.costed_revenue_usd === 0) return "Receive stock with its cost to see profit";
  return `On ${money.figure(stats.costed_revenue_usd)} of sales with a known cost`;
}

function SalesSection() {
  const api = useAdminApi();
  const money = useMoney();
  const [days, setDays] = useState<Range>(30);
  const sales = useResource(`sales:${days}`, () => api.salesStats(days));
  const stats = sales.latest;
  const stale = sales.loading && stats !== undefined;

  if (sales.error && !stats) return <LoadError message={describeError(sales.error)} onRetry={sales.reload} />;
  return (
    <section aria-label="Sales" className="flex flex-col gap-4">
      <RangePicker value={days} onChange={setDays} />
      <div className={cn("grid grid-cols-2 gap-4 transition-opacity lg:grid-cols-4", stale && "opacity-50")}>
        <Stat label="Revenue" value={stats && money.figure(stats.revenue_usd)} hint="Without cancelled orders" />
        <Stat label="Orders" value={stats && String(stats.orders)} hint={stats && countLabel(stats.units, "unit") + " sold"} />
        <Stat label="Average order" value={stats && money.figure(stats.average_order_usd)} />
        <Stat label="Gross profit" value={stats && money.figure(stats.gross_profit_usd)} hint={stats && profitHint(stats, money)} />
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <SalesChart days={stats?.days} stale={stale} />
        <RankedChart
          title="Best sellers"
          description="By revenue, without delivery."
          amountLabel="Revenue"
          items={stats?.top_products.map((product) => ({
            label: `${product.code} ${product.title}`,
            units: product.units,
            usd: product.revenue_usd,
          }))}
          empty="Your best sellers appear here after the first order."
          stale={stale}
        />
      </div>
    </section>
  );
}

function OrderList() {
  const api = useAdminApi();
  const money = useMoney();
  const [status, setStatus] = useState<OrderStatus | "">("");
  const [search, setSearch] = useState("");
  const [offset, setOffset] = useState(0);
  const needle = useDebounced(search.trim());
  const orders = useResource(`orders:${status}:${needle}:${offset}`, () =>
    api.listOrders({ status: status || undefined, search: needle || undefined, limit: PAGE_SIZE, offset }),
  );
  const page = orders.latest;
  const filtered = status !== "" || needle !== "";

  return (
    <section aria-labelledby="orders-list" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="orders-list" className="me-auto text-base font-medium">
          All orders
        </h2>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute inset-y-0 start-3 my-auto size-4 text-muted-foreground" aria-hidden="true" />
          <Input
            type="search"
            size="md"
            className="ps-9"
            placeholder="Number, name, email or phone"
            aria-label="Search orders"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setOffset(0);
            }}
          />
        </div>
        <NativeSelect
          aria-label="Status"
          value={status}
          onChange={(event) => {
            setStatus(ORDER_STATUSES.find((entry) => entry === event.target.value) ?? "");
            setOffset(0);
          }}
        >
          <NativeSelectOption value="">Every status</NativeSelectOption>
          {ORDER_STATUSES.map((entry) => (
            <NativeSelectOption key={entry} value={entry}>
              {statusLabel(entry)}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      {orders.error && !page ? (
        <LoadError message={describeError(orders.error)} onRetry={orders.reload} />
      ) : (
        <Card className="py-0">
          <Table
            aria-busy={orders.loading}
            className={cn("transition-opacity max-sm:[&_td]:px-2 max-sm:[&_th]:px-2", orders.loading && page && "opacity-50")}
          >
            <TableHeader>
              <TableRow>
                <TableHead>Order</TableHead>
                <TableHead className="hidden sm:table-cell">Customer</TableHead>
                <TableHead className="hidden lg:table-cell">Payment</TableHead>
                <TableHead className="hidden text-end lg:table-cell">Units</TableHead>
                <TableHead className="text-end">Total</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {!page
                ? Array.from({ length: 5 }, (_, index) => (
                    <TableRow key={index}>
                      <TableCell colSpan={6}>
                        <Skeleton className="h-10 w-full" />
                      </TableCell>
                    </TableRow>
                  ))
                : null}
              {page?.items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-sm whitespace-normal text-muted-foreground">
                    {filtered ? "No order matches these filters." : "No orders yet. They appear here as soon as shoppers check out."}
                  </TableCell>
                </TableRow>
              ) : null}
              {page?.items.map((order) => (
                <TableRow key={order.id}>
                  <TableCell>
                    <Link
                      href={`/orders/${order.id}`}
                      className="block rounded-md font-medium outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      {order.number}
                    </Link>
                    <span className="text-xs text-muted-foreground">{formatDateTime(order.created_at)}</span>
                  </TableCell>
                  <TableCell className="hidden max-w-56 sm:table-cell">
                    <span className="block truncate">{order.customer_name}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {order.fulfilment === "pickup" ? "Pickup" : [order.city, order.country].filter(Boolean).join(", ")}
                    </span>
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">{paymentLabel(order.payment_method)}</TableCell>
                  <TableCell className="hidden text-end lg:table-cell">{order.units}</TableCell>
                  <TableCell className="text-end">{money.formatOrder(order.total_usd, order)}</TableCell>
                  <TableCell>
                    <OrderStatusBadge status={order.status} fulfilment={order.fulfilment} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
      {page && page.total > PAGE_SIZE ? (
        <nav aria-label="Order pages" className="flex items-center justify-end gap-3 text-sm text-muted-foreground tabular-nums">
          {offset + 1}–{Math.min(offset + PAGE_SIZE, page.total)} of {page.total}
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Newer orders"
            disabled={offset === 0 || orders.loading}
            onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
          >
            <ChevronLeft aria-hidden="true" />
          </Button>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Older orders"
            disabled={offset + PAGE_SIZE >= page.total || orders.loading}
            onClick={() => setOffset(offset + PAGE_SIZE)}
          >
            <ChevronRight aria-hidden="true" />
          </Button>
        </nav>
      ) : null}
    </section>
  );
}

/**
 * The orders page body.
 * @returns The page.
 */
export function OrdersPage() {
  return (
    <>
      <PageHeader title="Orders" description="What sold, and what still has to be packed and sent." />
      <div className="flex flex-col gap-10">
        <SalesSection />
        <OrderList />
      </div>
    </>
  );
}
