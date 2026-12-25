"use client";

/**
 * @file settings-form.tsx
 * @description Store settings: store name (logo and page titles), free-shipping threshold and
 * flat shipping fee in USD, and the shipping note shown in the quick-view accordion.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-25
 * @module admin/settings
 */

import { type FormEvent, useState } from "react";

import { LoadError, PageHeader } from "@/components/admin/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { describeError } from "@/lib/api/client";
import type { StoreSettings } from "@/lib/api/types";
import { useAdminApi } from "@/lib/api/use-admin-api";
import { notifyError, notifySuccess } from "@/lib/notify";
import { useResource } from "@/lib/use-resource";
import {
  clearErrors,
  type FieldErrors,
  type SettingsForm as Form,
  settingsToForm,
  validateSettingsForm,
} from "@/lib/validation";

function SettingsEditor({ initial }: { initial: StoreSettings }) {
  const api = useAdminApi();
  const [stored, setStored] = useState(initial);
  const [form, setForm] = useState<Form>(() => settingsToForm(initial));
  const [errors, setErrors] = useState<FieldErrors<keyof Form>>({});
  const [pending, setPending] = useState(false);
  const baseline = settingsToForm(stored);
  const dirty = (Object.keys(form) as (keyof Form)[]).some((key) => form[key] !== baseline[key]);

  function set(key: keyof Form, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => clearErrors(current, [key]));
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = validateSettingsForm(form);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    setPending(true);
    try {
      const updated = await api.updateSettings(result.value);
      setStored(updated);
      setForm(settingsToForm(updated));
      notifySuccess("Settings saved", "The storefront picks them up within about 30 seconds.");
    } catch (error) {
      notifyError("Could not save the settings", error);
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <Card>
        <CardContent>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="store-name">Store name</FieldLabel>
              <Input id="store-name" value={form.store_name} onChange={(event) => set("store_name", event.target.value)} aria-invalid={Boolean(errors.store_name) || undefined} />
              {errors.store_name ? <FieldError>{errors.store_name}</FieldError> : <FieldDescription>Shown as the storefront logo and in page titles.</FieldDescription>}
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="free-shipping">Free shipping from (USD)</FieldLabel>
                <Input
                  id="free-shipping"
                  inputMode="decimal"
                  value={form.free_shipping_threshold_usd}
                  onChange={(event) => set("free_shipping_threshold_usd", event.target.value)}
                  aria-invalid={Boolean(errors.free_shipping_threshold_usd) || undefined}
                />
                <FieldError>{errors.free_shipping_threshold_usd}</FieldError>
              </Field>
              <Field>
                <FieldLabel htmlFor="shipping-fee">Flat shipping fee (USD)</FieldLabel>
                <Input
                  id="shipping-fee"
                  inputMode="decimal"
                  value={form.shipping_fee_usd}
                  onChange={(event) => set("shipping_fee_usd", event.target.value)}
                  aria-invalid={Boolean(errors.shipping_fee_usd) || undefined}
                />
                <FieldError>{errors.shipping_fee_usd}</FieldError>
              </Field>
            </div>
            <Field>
              <FieldLabel htmlFor="shipping-note">Shipping note</FieldLabel>
              <Textarea id="shipping-note" rows={4} value={form.shipping_note} onChange={(event) => set("shipping_note", event.target.value)} aria-invalid={Boolean(errors.shipping_note) || undefined} />
              {errors.shipping_note ? <FieldError>{errors.shipping_note}</FieldError> : <FieldDescription>Shown under “Shipping” in the quick view.</FieldDescription>}
            </Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" disabled={!dirty || pending} onClick={() => { setForm(baseline); setErrors({}); }}>
                Reset
              </Button>
              <Button type="submit" disabled={!dirty || pending}>
                {pending ? "Saving…" : "Save settings"}
              </Button>
            </div>
          </FieldGroup>
        </CardContent>
      </Card>
    </form>
  );
}

/**
 * The settings page body.
 * @returns The form, or its loading/error state.
 */
export function SettingsPanel() {
  const api = useAdminApi();
  const settings = useResource("settings", () => api.getSettings());
  return (
    <>
      <PageHeader title="Settings" description="Store-wide values the storefront reads with the catalog." />
      <div className="max-w-2xl">
        {settings.error && !settings.data ? (
          <LoadError message={describeError(settings.error)} onRetry={settings.reload} />
        ) : settings.data ? (
          <SettingsEditor initial={settings.data} />
        ) : (
          <Skeleton className="h-96 w-full rounded-2xl" />
        )}
      </div>
    </>
  );
}
