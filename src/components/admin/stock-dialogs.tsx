"use client";

/**
 * @file stock-dialogs.tsx
 * @description The two ways an admin changes stock (suiss/ui Dialog): receiving a delivery, which
 * adds one lot per size, and writing units off. Mount each only while it is open, so its form
 * starts fresh.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-29
 * @module admin/stock
 */

import { type FormEvent, type ReactNode, useState } from "react";

import { useMoney } from "@/components/admin/money-provider";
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
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { ProductStock, ProductStockDetail } from "@/lib/api/types";
import { useAdminApi } from "@/lib/api/use-admin-api";
import { toLocalInput } from "@/lib/drops";
import { countLabel } from "@/lib/format";
import { notifyError, notifySuccess } from "@/lib/notify";
import { type ReceiptForm, STOCK_NOTE_MAX, validateReceipt, validateWriteOff, type WriteOffForm } from "@/lib/stock";
import { clearErrors, type FieldErrors } from "@/lib/validation";

interface StockDialogProps {
  product: ProductStock;
  onClose: () => void;
  /** Receives the product's stock after the change. */
  onSaved: (detail: ProductStockDetail) => void;
}

/** The frame both dialogs share. */
function StockDialog({
  title,
  description,
  formId,
  submitLabel,
  destructive = false,
  pending,
  onClose,
  onSubmit,
  children,
}: {
  title: string;
  description: string;
  formId: string;
  submitLabel: string;
  destructive?: boolean;
  pending: boolean;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  children: ReactNode;
}) {
  return (
    <Dialog open onOpenChange={(open) => !open && !pending && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <form id={formId} onSubmit={onSubmit} noValidate>
          <FieldGroup className="gap-5">{children}</FieldGroup>
        </form>
        <DialogFooter>
          <DialogClose render={<Button variant="secondary" disabled={pending} />}>Cancel</DialogClose>
          <Button type="submit" form={formId} variant={destructive ? "destructive" : "default"} disabled={pending}>
            {pending ? "Saving…" : submitLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Records a delivery of one product.
 * @param props - `product`, `onClose` and `onSaved(detail)`.
 * @returns The dialog.
 */
export function ReceiveStockDialog({ product, onClose, onSaved }: StockDialogProps) {
  const api = useAdminApi();
  const money = useMoney();
  const [form, setForm] = useState<ReceiptForm>({ quantities: {}, unit_cost: "", received_at: "", note: "" });
  const [errors, setErrors] = useState<FieldErrors<keyof ReceiptForm>>({});
  const [pending, setPending] = useState(false);
  // The picker's upper limit: a delivery is something that already arrived.
  const [now] = useState(() => toLocalInput(new Date().toISOString()));

  function set(patch: Partial<ReceiptForm>) {
    setForm((current) => ({ ...current, ...patch }));
    setErrors((current) => clearErrors(current, Object.keys(patch) as (keyof ReceiptForm)[]));
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = validateReceipt(form);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setPending(true);
    try {
      const detail = await api.receiveStock(product.product_id, result.value);
      const units = result.value.lines.reduce((sum, line) => sum + line.quantity, 0);
      notifySuccess("Stock received", `${countLabel(units, "unit")} of ${product.code} ${product.title}`);
      onSaved(detail);
    } catch (error) {
      notifyError("Could not receive the stock", error);
      setPending(false);
    }
  }

  return (
    <StockDialog
      title={`Receive ${product.code} ${product.title}`}
      description={
        product.track_stock
          ? "Units join the back of the queue and are sold after the ones already here."
          : "This is its first delivery. From now on the product can sell out: sizes you leave empty show as sold out."
      }
      formId="receive-form"
      submitLabel="Receive stock"
      pending={pending}
      onClose={onClose}
      onSubmit={(event) => void onSubmit(event)}
    >
      <FieldSet className="min-w-0 gap-3">
        <FieldLegend variant="label">Units per size</FieldLegend>
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {product.sizes.map(({ size }) => (
            <Field key={size} className="gap-1.5">
              <FieldLabel htmlFor={`receive-${size}`} className="text-xs text-muted-foreground">
                {size}
              </FieldLabel>
              <Input
                id={`receive-${size}`}
                size="md"
                inputMode="numeric"
                placeholder="0"
                value={form.quantities[size] ?? ""}
                aria-invalid={Boolean(errors.quantities) || undefined}
                aria-describedby={errors.quantities ? "receive-quantities-error" : undefined}
                onChange={(event) => set({ quantities: { ...form.quantities, [size]: event.target.value } })}
              />
            </Field>
          ))}
        </div>
        <FieldError id="receive-quantities-error">{errors.quantities}</FieldError>
      </FieldSet>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field>
          <FieldLabel htmlFor="receive-cost">Cost per unit (USD)</FieldLabel>
          <Input
            id="receive-cost"
            inputMode="decimal"
            placeholder="0.00"
            value={form.unit_cost}
            aria-invalid={Boolean(errors.unit_cost) || undefined}
            onChange={(event) => set({ unit_cost: event.target.value })}
          />
          {errors.unit_cost ? <FieldError>{errors.unit_cost}</FieldError> : <FieldDescription>{money.hint(form.unit_cost) ?? "Used for profit and stock value."}</FieldDescription>}
        </Field>
        <Field>
          <FieldLabel htmlFor="receive-date">Arrived (optional)</FieldLabel>
          <Input
            id="receive-date"
            type="datetime-local"
            max={now}
            value={form.received_at}
            aria-invalid={Boolean(errors.received_at) || undefined}
            onChange={(event) => set({ received_at: event.target.value })}
          />
          {errors.received_at ? <FieldError>{errors.received_at}</FieldError> : <FieldDescription>Now, unless you choose. The oldest is sold first.</FieldDescription>}
        </Field>
      </div>
      <Field>
        <FieldLabel htmlFor="receive-note">Note (optional)</FieldLabel>
        <Input
          id="receive-note"
          placeholder="Supplier or invoice number"
          maxLength={STOCK_NOTE_MAX}
          value={form.note}
          onChange={(event) => set({ note: event.target.value })}
        />
        <FieldError>{errors.note}</FieldError>
      </Field>
    </StockDialog>
  );
}

/**
 * Writes off lost or damaged units of one product, oldest first.
 * @param props - `product`, `onClose` and `onSaved(detail)`.
 * @returns The dialog.
 */
export function WriteOffDialog({ product, onClose, onSaved }: StockDialogProps) {
  const api = useAdminApi();
  const stocked = product.sizes.filter((size) => size.on_hand > 0);
  const [form, setForm] = useState<WriteOffForm>({ size: stocked[0]?.size ?? "", quantity: "1", note: "" });
  const [errors, setErrors] = useState<FieldErrors<keyof WriteOffForm>>({});
  const [pending, setPending] = useState(false);
  const onHand = stocked.find((size) => size.size === form.size)?.on_hand ?? 0;

  function set(patch: Partial<WriteOffForm>) {
    setForm((current) => ({ ...current, ...patch }));
    setErrors((current) => clearErrors(current, Object.keys(patch) as (keyof WriteOffForm)[]));
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = validateWriteOff(form, onHand);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setPending(true);
    try {
      const detail = await api.writeOffStock(product.product_id, result.value);
      notifySuccess("Stock written off", `${countLabel(result.value.quantity, "unit")} of size ${result.value.size}`);
      onSaved(detail);
    } catch (error) {
      notifyError("Could not write off the stock", error);
      setPending(false);
    }
  }

  return (
    <StockDialog
      title={`Write off ${product.code} ${product.title}`}
      description="For lost or damaged units. They leave the oldest lots first, and the reason stays in the history."
      formId="write-off-form"
      submitLabel="Write off"
      destructive
      pending={pending}
      onClose={onClose}
      onSubmit={(event) => void onSubmit(event)}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field>
          <FieldLabel htmlFor="write-off-size">Size</FieldLabel>
          <NativeSelect id="write-off-size" className="w-full" value={form.size} onChange={(event) => set({ size: event.target.value })}>
            {stocked.map(({ size, on_hand }) => (
              <NativeSelectOption key={size} value={size}>
                {size} ({on_hand} on hand)
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <FieldError>{errors.size}</FieldError>
        </Field>
        <Field>
          <FieldLabel htmlFor="write-off-quantity">Units</FieldLabel>
          <Input
            id="write-off-quantity"
            inputMode="numeric"
            value={form.quantity}
            aria-invalid={Boolean(errors.quantity) || undefined}
            onChange={(event) => set({ quantity: event.target.value })}
          />
          <FieldError>{errors.quantity}</FieldError>
        </Field>
      </div>
      <Field>
        <FieldLabel htmlFor="write-off-note">Reason</FieldLabel>
        <Input
          id="write-off-note"
          placeholder="Damaged in storage"
          maxLength={STOCK_NOTE_MAX}
          value={form.note}
          aria-invalid={Boolean(errors.note) || undefined}
          onChange={(event) => set({ note: event.target.value })}
        />
        <FieldError>{errors.note}</FieldError>
      </Field>
    </StockDialog>
  );
}
