"use client";

/**
 * @file drops-page.tsx
 * @description The drops page: every timed release with its state, countdown, window, limit and
 * products, and the actions to create, edit or delete one.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module admin/drops
 */

import { CalendarClock, CircleCheck, type LucideIcon, Pencil, Plus, Radio, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { ConfirmDelete } from "@/components/admin/confirm-delete";
import { DropDialog } from "@/components/admin/drop-dialog";
import { LoadError, PageHeader } from "@/components/admin/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { describeError } from "@/lib/api/client";
import type { Drop, Product } from "@/lib/api/types";
import { useAdminApi } from "@/lib/api/use-admin-api";
import { type DropState, dropState, dropTiming } from "@/lib/drops";
import { formatDateTime } from "@/lib/format";
import { notifyError, notifySuccess } from "@/lib/notify";
import { useNow } from "@/lib/use-now";
import { useResource } from "@/lib/use-resource";

const STATES: Record<DropState, { label: string; icon: LucideIcon }> = {
  scheduled: { label: "Scheduled", icon: CalendarClock },
  live: { label: "Live", icon: Radio },
  ended: { label: "Ended", icon: CircleCheck },
};

function DropCard({
  drop,
  products,
  now,
  onEdit,
  onDelete,
}: {
  drop: Drop;
  products: readonly Product[];
  now: number;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const state = dropState(drop, now);
  const { label, icon: Icon } = STATES[state];
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2">
          {drop.name}
          <Badge variant="outline" className={state === "live" ? "border-transparent bg-primary text-primary-foreground" : undefined}>
            <Icon data-icon="inline-start" aria-hidden="true" />
            {label}
          </Badge>
        </CardTitle>
        <CardDescription>{dropTiming(drop, now)}</CardDescription>
        <CardAction className="flex gap-1">
          <Button variant="ghost" size="icon-sm" aria-label={`Edit ${drop.name}`} onClick={onEdit}>
            <Pencil aria-hidden="true" />
          </Button>
          <Button variant="ghost" size="icon-sm" aria-label={`Delete ${drop.name}`} onClick={onDelete}>
            <Trash2 aria-hidden="true" />
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 text-sm">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
          <div>
            <dt className="text-xs text-muted-foreground">Opens</dt>
            <dd>{formatDateTime(drop.starts_at)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Closes</dt>
            <dd>{drop.ends_at ? formatDateTime(drop.ends_at) : "No end"}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Limit per order</dt>
            <dd>{drop.max_per_order ? `${drop.max_per_order} of each` : "None"}</dd>
          </div>
        </dl>
        {drop.note ? <p className="text-muted-foreground">{drop.note}</p> : null}
        <ul className="flex flex-wrap gap-1.5">
          {products.map((product) => (
            <li key={product.id}>
              <Link
                href={`/stock/${product.id}`}
                className="inline-flex h-7 items-center rounded-md border border-border px-2 text-xs outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {product.code} {product.title}
              </Link>
            </li>
          ))}
          {products.length === 0 ? <li className="text-muted-foreground">No products: edit the drop to add some.</li> : null}
        </ul>
      </CardContent>
    </Card>
  );
}

/**
 * The drops page body.
 * @returns The page.
 */
export function DropsPage() {
  const api = useAdminApi();
  const now = useNow();
  const loaded = useResource("drops", async () => {
    const [drops, looks] = await Promise.all([api.listDrops(), api.listLooks()]);
    return { drops, looks };
  });
  const [editing, setEditing] = useState<{ drop: Drop | null } | null>(null);
  const [toDelete, setToDelete] = useState<Drop | null>(null);
  const data = loaded.data;
  const products = new Map(data?.looks.flatMap((look) => look.products.map((product) => [product.id, product] as const)));

  async function remove(drop: Drop) {
    try {
      await api.deleteDrop(drop.id);
      notifySuccess("Drop deleted", drop.name);
      loaded.reload();
    } catch (error) {
      notifyError("Could not delete the drop", error);
      throw error;
    }
  }

  return (
    <>
      <PageHeader
        title="Drops"
        description="Release products at a set time. They stay visible before and after, but can only be ordered while the drop is open."
        actions={
          <Button disabled={!data} onClick={() => setEditing({ drop: null })}>
            <Plus aria-hidden="true" />
            New drop
          </Button>
        }
      />
      {loaded.error && !data ? <LoadError message={describeError(loaded.error)} onRetry={loaded.reload} /> : null}
      {!data && !loaded.error ? (
        <div className="grid gap-4 xl:grid-cols-2">
          <Skeleton className="h-56 w-full rounded-xl" />
          <Skeleton className="h-56 w-full rounded-xl" />
        </div>
      ) : null}
      {data?.drops.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
          No drops yet. Create one to release products at a set time, with an optional end and a limit per order.
        </p>
      ) : null}
      {data && now !== null ? (
        <div className="grid items-start gap-4 xl:grid-cols-2">
          {data.drops.map((drop) => (
            <DropCard
              key={drop.id}
              drop={drop}
              products={drop.product_ids.flatMap((id) => products.get(id) ?? [])}
              now={now}
              onEdit={() => setEditing({ drop })}
              onDelete={() => setToDelete(drop)}
            />
          ))}
        </div>
      ) : null}
      {editing && data ? (
        <DropDialog
          drop={editing.drop}
          looks={data.looks}
          drops={data.drops}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            loaded.reload();
          }}
        />
      ) : null}
      <ConfirmDelete
        open={toDelete !== null}
        onOpenChange={(open) => !open && setToDelete(null)}
        title={toDelete ? `Delete ${toDelete.name}?` : "Delete drop?"}
        description={
          toDelete && toDelete.product_ids.length > 0
            ? "Everything in it can then be ordered at once, without a countdown or limit. To keep a product off sale, unpublish it first."
            : "The drop has no products, so nothing else changes."
        }
        confirmLabel="Delete drop"
        onConfirm={() => (toDelete ? remove(toDelete) : Promise.resolve())}
      />
    </>
  );
}
