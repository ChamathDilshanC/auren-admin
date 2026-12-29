"use client";

/**
 * @file order-view.tsx
 * @description One order: its lines with cost and profit, the customer, the history, and the
 * buttons that move it to its next status. Cancelling asks first, because it puts the units back
 * in stock. If someone else changed the order meanwhile, the page reloads it.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-29
 * @module admin/orders
 */

import Link from "next/link";
import { type ReactNode, useState } from "react";

import { ConfirmDelete } from "@/components/admin/confirm-delete";
import { useMoney } from "@/components/admin/money-provider";
import { OrderStatusBadge, STATUS_ICONS } from "@/components/admin/order-status-badge";
import { LoadError, PageHeader } from "@/components/admin/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, describeError } from "@/lib/api/client";
import type { Currency, OrderDetail, OrderStatus } from "@/lib/api/types";
import { useAdminApi } from "@/lib/api/use-admin-api";
import { countLabel, formatDateTime } from "@/lib/format";
import { notifyError, notifySuccess } from "@/lib/notify";
import { amountsNote, paymentLabel, shopperTotal, statusAction, statusLabel } from "@/lib/orders";
import { useResource } from "@/lib/use-resource";

/** Longest history note; the API's limit. */
const NOTE_MAX = 300;

const breadcrumb = (
  <Link href="/orders" className="hover:text-foreground">
    Orders
  </Link>
);

function Total({ label, children, strong = false }: { label: string; children: ReactNode; strong?: boolean }) {
  return (
    <div className={strong ? "flex justify-between gap-4 font-medium" : "flex justify-between gap-4 text-muted-foreground"}>
      <dt>{label}</dt>
      <dd className="tabular-nums">{children}</dd>
    </div>
  );
}

function OrderLines({ order, currencies }: { order: OrderDetail; currencies: readonly Currency[] }) {
  const money = useMoney();
  const amount = (usd: number) => money.formatOrder(usd, order);
  const inShopperCurrency = shopperTotal(order, currencies, money.code);
  const costed = order.items.filter((item) => item.cost_usd !== null);
  const profit = costed.reduce((sum, item) => sum + item.quantity * item.unit_price_usd - (item.cost_usd ?? 0), 0);
  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle>{countLabel(order.units, "unit")}</CardTitle>
        <CardDescription>{amountsNote(order, money.code)} Cost follows first in, first out.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <Table className="max-sm:[&_td]:px-2 max-sm:[&_th]:px-2">
          <TableHeader>
            <TableRow>
              <TableHead>Product</TableHead>
              <TableHead>Size</TableHead>
              <TableHead className="text-end">Qty</TableHead>
              <TableHead className="hidden text-end sm:table-cell">Cost</TableHead>
              <TableHead className="text-end">Amount</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {order.items.map((item) => (
              <TableRow key={item.id}>
                <TableCell className="whitespace-normal">
                  {item.product_id ? (
                    <Link href={`/stock/${item.product_id}`} className="font-medium hover:underline">
                      {item.code} {item.title}
                    </Link>
                  ) : (
                    <span className="font-medium">
                      {item.code} {item.title}
                    </span>
                  )}
                  <span className="block text-xs text-muted-foreground">
                    {item.colour_name} · {amount(item.unit_price_usd)} each
                    {item.product_id ? "" : " · product deleted"}
                  </span>
                </TableCell>
                <TableCell>{item.size}</TableCell>
                <TableCell className="text-end">{item.quantity}</TableCell>
                <TableCell className="hidden text-end text-muted-foreground sm:table-cell">
                  {item.cost_usd === null ? "—" : amount(item.cost_usd)}
                </TableCell>
                <TableCell className="text-end">{amount(item.quantity * item.unit_price_usd)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <dl className="flex flex-col gap-1.5 text-sm sm:ms-auto sm:w-72">
          <Total label="Subtotal">{amount(order.subtotal_usd)}</Total>
          <Total label={order.fulfilment === "pickup" ? "Pickup" : "Delivery"}>
            {order.delivery_usd === 0 ? "Free" : amount(order.delivery_usd)}
          </Total>
          <Total label="Total" strong>
            {amount(order.total_usd)}
          </Total>
          {inShopperCurrency ? <Total label={`Shown to the shopper (${order.currency_code})`}>{inShopperCurrency}</Total> : null}
          {costed.length > 0 && order.status !== "cancelled" ? (
            <Total label={costed.length < order.items.length ? "Gross profit (known costs)" : "Gross profit"}>{amount(profit)}</Total>
          ) : null}
        </dl>
      </CardContent>
    </Card>
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="break-words">{children}</dd>
    </div>
  );
}

function Customer({ order }: { order: OrderDetail }) {
  const cityLine = [order.postal_code, order.city].filter(Boolean).join(" ");
  return (
    <Card>
      <CardHeader>
        <CardTitle>Customer</CardTitle>
      </CardHeader>
      <CardContent>
        <dl className="flex flex-col gap-3 text-sm">
          <Detail label="Name">{order.customer_name}</Detail>
          <Detail label="Email">
            <a href={`mailto:${order.email}`} className="underline underline-offset-4">
              {order.email}
            </a>
          </Detail>
          <Detail label="Phone">
            <a href={`tel:${order.phone}`} className="underline underline-offset-4">
              {order.phone}
            </a>
          </Detail>
          <Detail label={order.fulfilment === "pickup" ? "Pickup" : "Deliver to"}>
            {order.fulfilment === "pickup"
              ? "Collects the order at the store"
              : [order.address_line1, order.address_line2, cityLine, order.country].filter(Boolean).map((line) => (
                  <span key={line} className="block">
                    {line}
                  </span>
                ))}
          </Detail>
          <Detail label="Payment">{paymentLabel(order.payment_method)}</Detail>
        </dl>
      </CardContent>
    </Card>
  );
}

function History({ order }: { order: OrderDetail }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>History</CardTitle>
      </CardHeader>
      <CardContent>
        <ol className="flex flex-col gap-4">
          {[...order.events].reverse().map((event) => {
            const Icon = STATUS_ICONS[event.status];
            return (
              <li key={event.id} className="flex gap-3 text-sm">
                <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="font-medium">{event.status === "new" ? "Order placed" : statusLabel(event.status, order.fulfilment)}</p>
                  {event.note ? <p className="break-words">{event.note}</p> : null}
                  <p className="text-xs break-words text-muted-foreground">
                    {formatDateTime(event.created_at)}
                    {event.actor ? ` · ${event.actor}` : ""}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      </CardContent>
    </Card>
  );
}

function NextStep({
  order,
  onChange,
}: {
  order: OrderDetail;
  onChange: (to: OrderStatus, note: string) => Promise<void>;
}) {
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const forward = order.next_statuses.filter((status) => status !== "cancelled");

  async function move(to: OrderStatus) {
    setPending(true);
    try {
      await onChange(to, note.trim());
      setNote("");
    } finally {
      setPending(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Next step</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <Field>
          <FieldLabel htmlFor="order-note">Note (optional)</FieldLabel>
          <Textarea id="order-note" rows={2} maxLength={NOTE_MAX} value={note} onChange={(event) => setNote(event.target.value)} />
          <FieldDescription>Kept in the history, for example a tracking number. Customers do not see it.</FieldDescription>
        </Field>
        <div className="flex flex-wrap gap-2">
          {forward.map((status) => (
            <Button key={status} disabled={pending} onClick={() => void move(status).catch(() => undefined)}>
              {pending && !cancelling ? "Saving…" : statusAction(status, order.fulfilment)}
            </Button>
          ))}
          {order.next_statuses.includes("cancelled") ? (
            <Button variant="destructive" disabled={pending} onClick={() => setCancelling(true)}>
              {statusAction("cancelled", order.fulfilment)}
            </Button>
          ) : null}
        </div>
        <ConfirmDelete
          open={cancelling}
          onOpenChange={setCancelling}
          title={`Cancel ${order.number}?`}
          description="Tracked units go back in stock, and the order leaves the sales figures. It cannot be reopened, and the customer is not notified."
          confirmLabel="Cancel order"
          pendingLabel="Cancelling…"
          cancelLabel="Keep order"
          onConfirm={() => move("cancelled")}
        />
      </CardContent>
    </Card>
  );
}

/**
 * Loads and renders an order.
 * @param props - `orderId`: the order's UUID from the route.
 * @returns The order, a loading state, or a not-found/error state.
 */
export function OrderView({ orderId }: { orderId: string }) {
  const api = useAdminApi();
  const loaded = useResource(`order:${orderId}`, () => api.getOrder(orderId));
  const currencies = useResource("currencies", () => api.listCurrencies());
  const order = loaded.data;

  if (loaded.error && !order) {
    const notFound = loaded.error instanceof ApiError && (loaded.error.status === 404 || loaded.error.status === 422);
    return (
      <>
        <PageHeader breadcrumb={breadcrumb} title={notFound ? "Order not found" : "Order"} />
        {notFound ? (
          <p className="text-sm text-muted-foreground">This order does not exist.</p>
        ) : (
          <LoadError message={describeError(loaded.error)} onRetry={loaded.reload} />
        )}
      </>
    );
  }
  if (!order) {
    return (
      <>
        <PageHeader breadcrumb={breadcrumb} title={<Skeleton className="h-8 w-48" />} />
        <Skeleton className="h-96 w-full rounded-xl" />
      </>
    );
  }

  async function changeStatus(to: OrderStatus, note: string) {
    if (!order) return;
    try {
      const updated = await api.changeOrderStatus(order.id, { from_status: order.status, to_status: to, note });
      loaded.setData(() => updated);
      notifySuccess(`Order ${statusLabel(updated.status, updated.fulfilment).toLowerCase()}`, updated.number);
    } catch (error) {
      notifyError("Could not change the order", error);
      // A conflict means someone else moved it: show where it stands now.
      if (error instanceof ApiError && error.status === 409) loaded.reload();
      throw error;
    }
  }

  return (
    <>
      <PageHeader
        breadcrumb={breadcrumb}
        title={order.number}
        description={`Placed ${formatDateTime(order.created_at)}`}
        actions={<OrderStatusBadge status={order.status} fulfilment={order.fulfilment} />}
      />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-6">
          <OrderLines order={order} currencies={currencies.data ?? []} />
          <History order={order} />
        </div>
        {/* Phones and tablets: what to do next and where it goes come before the lines. */}
        <div className="flex flex-col gap-6 max-lg:order-first">
          {order.next_statuses.length > 0 ? <NextStep order={order} onChange={changeStatus} /> : null}
          <Customer order={order} />
        </div>
      </div>
    </>
  );
}
