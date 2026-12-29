"use client";

/**
 * @file drop-dialog.tsx
 * @description Create/edit dialog for a timed drop (suiss/ui Dialog): name, note, opening and
 * closing time in the admin's time zone, a limit per order, and the products it releases. Mount
 * it only while it is open, so its form starts fresh.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module admin/drops
 */

import { type FormEvent, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Drop, Look } from "@/lib/api/types";
import { useAdminApi } from "@/lib/api/use-admin-api";
import { DROP_NAME_MAX, DROP_NOTE_MAX, type DropForm, dropToForm, PER_ORDER_MAX, validateDropForm } from "@/lib/drops";
import { collabName } from "@/lib/format";
import { notifyError, notifySuccess } from "@/lib/notify";
import { clearErrors, type FieldErrors } from "@/lib/validation";

function ProductPicker({
  looks,
  drops,
  dropId,
  selected,
  onChange,
}: {
  looks: readonly Look[];
  drops: readonly Drop[];
  dropId: string | undefined;
  selected: readonly string[];
  onChange: (ids: string[]) => void;
}) {
  const names = new Map(drops.map((drop) => [drop.id, drop.name]));
  return (
    <div className="max-h-64 overflow-y-auto rounded-xl border border-border">
      {looks
        .filter((look) => look.products.length > 0)
        .map((look) => (
          <div key={look.id} role="group" aria-label={collabName(look)} className="border-b border-border last:border-b-0">
            <p className="sticky top-0 bg-popover px-3 pt-3 pb-1 text-xs text-muted-foreground">
              {collabName(look)}
              {look.is_published ? "" : " · hidden"}
            </p>
            {look.products.map((product) => {
              const other = product.drop_id && product.drop_id !== dropId ? names.get(product.drop_id) : undefined;
              return (
                <label key={product.id} className="flex min-h-10 cursor-pointer items-center gap-3 px-3 py-1.5 text-sm hover:bg-accent">
                  <input
                    type="checkbox"
                    className="size-4 shrink-0 accent-primary"
                    checked={selected.includes(product.id)}
                    onChange={(event) =>
                      onChange(event.target.checked ? [...selected, product.id] : selected.filter((id) => id !== product.id))
                    }
                  />
                  <span className="min-w-0">
                    {product.code} {product.title}
                    {other ? <span className="block text-xs text-muted-foreground">Moves here from “{other}”</span> : null}
                  </span>
                </label>
              );
            })}
          </div>
        ))}
    </div>
  );
}

/**
 * The drop dialog.
 * @param props - `drop` (null creates one), `looks` (for the product list), `drops` (to say where
 *   a product moves from), `onClose` and `onSaved`.
 * @returns The dialog.
 */
export function DropDialog({
  drop,
  looks,
  drops,
  onClose,
  onSaved,
}: {
  drop: Drop | null;
  looks: readonly Look[];
  drops: readonly Drop[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const api = useAdminApi();
  const [form, setForm] = useState<DropForm>(() => dropToForm(drop));
  const [errors, setErrors] = useState<FieldErrors<keyof DropForm>>({});
  const [pending, setPending] = useState(false);
  const [timeZone] = useState(() => Intl.DateTimeFormat().resolvedOptions().timeZone);

  function set(patch: Partial<DropForm>) {
    setForm((current) => ({ ...current, ...patch }));
    setErrors((current) => clearErrors(current, Object.keys(patch) as (keyof DropForm)[]));
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = validateDropForm(form);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setPending(true);
    try {
      const saved = drop ? await api.replaceDrop(drop.id, result.value) : await api.createDrop(result.value);
      notifySuccess("Drop saved", saved.name);
      onSaved();
    } catch (error) {
      notifyError("Could not save the drop", error);
      setPending(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !pending && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-[min(56rem,calc(100%-2rem))]">
        <DialogHeader>
          <DialogTitle>{drop ? `Edit ${drop.name}` : "New drop"}</DialogTitle>
          <DialogDescription>
            Shoppers see the products with a countdown, and can order them only while the drop is open.
          </DialogDescription>
        </DialogHeader>
        <form id="drop-form" onSubmit={(event) => void onSubmit(event)} noValidate className="grid gap-x-8 gap-y-5 md:grid-cols-2">
          <FieldGroup className="gap-5">
            <Field>
              <FieldLabel htmlFor="drop-name">Name</FieldLabel>
              <Input
                id="drop-name"
                placeholder="Winter Drop 01"
                maxLength={DROP_NAME_MAX}
                value={form.name}
                aria-invalid={Boolean(errors.name) || undefined}
                onChange={(event) => set({ name: event.target.value })}
              />
              <FieldError>{errors.name}</FieldError>
            </Field>
            <Field>
              <FieldLabel htmlFor="drop-starts">Opens</FieldLabel>
              <Input
                id="drop-starts"
                type="datetime-local"
                value={form.starts_at}
                aria-invalid={Boolean(errors.starts_at) || undefined}
                onChange={(event) => set({ starts_at: event.target.value })}
              />
              {errors.starts_at ? <FieldError>{errors.starts_at}</FieldError> : <FieldDescription>Your time zone: {timeZone}.</FieldDescription>}
            </Field>
            <Field>
              <FieldLabel htmlFor="drop-ends">Closes (optional)</FieldLabel>
              <Input
                id="drop-ends"
                type="datetime-local"
                value={form.ends_at}
                aria-invalid={Boolean(errors.ends_at) || undefined}
                onChange={(event) => set({ ends_at: event.target.value })}
              />
              {errors.ends_at ? (
                <FieldError>{errors.ends_at}</FieldError>
              ) : (
                <FieldDescription>Leave empty to keep it open until the stock is gone.</FieldDescription>
              )}
            </Field>
            <Field>
              <FieldLabel htmlFor="drop-limit">Limit per order (optional)</FieldLabel>
              <Input
                id="drop-limit"
                inputMode="numeric"
                placeholder={`1–${PER_ORDER_MAX}`}
                value={form.max_per_order}
                aria-invalid={Boolean(errors.max_per_order) || undefined}
                onChange={(event) => set({ max_per_order: event.target.value })}
              />
              {errors.max_per_order ? (
                <FieldError>{errors.max_per_order}</FieldError>
              ) : (
                <FieldDescription>Units of each product in one order.</FieldDescription>
              )}
            </Field>
          </FieldGroup>
          <FieldGroup className="gap-5">
            <FieldSet className="min-w-0 gap-3">
              <FieldLegend variant="label">Products ({form.product_ids.length})</FieldLegend>
              <ProductPicker
                looks={looks}
                drops={drops}
                dropId={drop?.id}
                selected={form.product_ids}
                onChange={(product_ids) => set({ product_ids })}
              />
              <FieldError>{errors.product_ids}</FieldError>
            </FieldSet>
            <Field>
              <FieldLabel htmlFor="drop-note">Note to shoppers (optional)</FieldLabel>
              <Textarea
                id="drop-note"
                rows={3}
                maxLength={DROP_NOTE_MAX}
                value={form.note}
                aria-invalid={Boolean(errors.note) || undefined}
                onChange={(event) => set({ note: event.target.value })}
              />
              <FieldError>{errors.note}</FieldError>
            </Field>
          </FieldGroup>
        </form>
        <DialogFooter>
          <DialogClose render={<Button variant="secondary" disabled={pending} />}>Cancel</DialogClose>
          <Button type="submit" form="drop-form" disabled={pending}>
            {pending ? "Saving…" : drop ? "Save drop" : "Create drop"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
