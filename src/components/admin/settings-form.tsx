"use client";

/**
 * @file settings-form.tsx
 * @description Store settings: store name (logo and page titles), free-shipping threshold and
 * flat shipping fee in USD, the shipping note shown in the quick-view accordion, the default
 * currency a first-time visitor sees and whether the storefront uses live exchange rates.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-29
 * @module admin/settings
 */

import { type FormEvent, useState } from "react";

import { useMoney, useRefreshMoney } from "@/components/admin/money-provider";
import { LoadError, PageHeader } from "@/components/admin/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { describeError } from "@/lib/api/client";
import type { Currency, StoreSettings } from "@/lib/api/types";
import { useAdminApi } from "@/lib/api/use-admin-api";
import { notifyError, notifySuccess } from "@/lib/notify";
import { useResource } from "@/lib/use-resource";
import {
  clearErrors,
  type FieldErrors,
  type SettingsForm as Form,
  settingsPatch,
  settingsToForm,
  validateSettingsForm,
} from "@/lib/validation";

interface SettingsEditorProps {
  initial: StoreSettings;
  /** Every currency; only active ones can be the default. */
  currencies: Currency[];
}

function SettingsEditor({ initial, currencies }: SettingsEditorProps) {
  const api = useAdminApi();
  const money = useMoney();
  const refreshMoney = useRefreshMoney();
  const [stored, setStored] = useState(initial);
  const [form, setForm] = useState<Form>(() => settingsToForm(initial));
  const [errors, setErrors] = useState<FieldErrors<keyof Form>>({});
  const [pending, setPending] = useState(false);
  const thresholdHint = money.hint(form.free_shipping_threshold_usd);
  const feeHint = money.hint(form.shipping_fee_usd);
  const baseline = settingsToForm(stored);
  const dirty = (Object.keys(form) as (keyof Form)[]).some((key) => form[key] !== baseline[key]);
  const active = currencies.filter((currency) => currency.is_active);
  const activeCodes = active.map((currency) => currency.code);
  // Keep an inactive stored default selectable so the select shows the real value; validation
  // then asks for an active one.
  const choices = activeCodes.includes(form.default_currency)
    ? active
    : [...active, ...currencies.filter((currency) => currency.code === form.default_currency)];

  function set<K extends keyof Form>(key: K, value: Form[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => clearErrors(current, [key]));
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = validateSettingsForm(form, activeCodes);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    setPending(true);
    try {
      const updated = await api.updateSettings(settingsPatch(result.value, stored));
      setStored(updated);
      setForm(settingsToForm(updated));
      refreshMoney();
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
                {errors.free_shipping_threshold_usd ? (
                  <FieldError>{errors.free_shipping_threshold_usd}</FieldError>
                ) : thresholdHint ? (
                  <FieldDescription>{thresholdHint}</FieldDescription>
                ) : null}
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
                {errors.shipping_fee_usd ? (
                  <FieldError>{errors.shipping_fee_usd}</FieldError>
                ) : feeHint ? (
                  <FieldDescription>{feeHint}</FieldDescription>
                ) : null}
              </Field>
            </div>
            <Field>
              <FieldLabel htmlFor="shipping-note">Shipping note</FieldLabel>
              <Textarea id="shipping-note" rows={4} value={form.shipping_note} onChange={(event) => set("shipping_note", event.target.value)} aria-invalid={Boolean(errors.shipping_note) || undefined} />
              {errors.shipping_note ? <FieldError>{errors.shipping_note}</FieldError> : <FieldDescription>Shown under “Shipping” in the quick view.</FieldDescription>}
            </Field>
            <Field>
              <FieldLabel htmlFor="default-currency">Default currency</FieldLabel>
              <NativeSelect
                id="default-currency"
                className="w-full sm:w-64"
                value={form.default_currency}
                onChange={(event) => set("default_currency", event.target.value)}
                aria-invalid={Boolean(errors.default_currency) || undefined}
              >
                {choices.map((currency) => (
                  <NativeSelectOption key={currency.code} value={currency.code}>
                    {`${currency.code} (${currency.symbol})${currency.is_active ? "" : " — inactive"}`}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
              {errors.default_currency ? (
                <FieldError>{errors.default_currency}</FieldError>
              ) : (
                <FieldDescription>
                  What a first-time visitor sees, and what this admin shows amounts in. Both can switch, and their
                  choice is remembered. Only active currencies can be the default.
                </FieldDescription>
              )}
            </Field>
            <Field orientation="horizontal">
              <Switch
                id="live-rates"
                checked={form.live_exchange_rates}
                onCheckedChange={(checked) => set("live_exchange_rates", checked)}
              />
              <FieldContent>
                <FieldLabel htmlFor="live-rates">Live exchange rates</FieldLabel>
                <FieldDescription>
                  Convert prices with the daily market rate (a free, keyless feed the API refreshes every hour). The
                  rates on the Currencies page are the fallback, and are used for every currency when this is off.
                </FieldDescription>
              </FieldContent>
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
  const currencies = useResource("currencies", () => api.listCurrencies());
  const failed = (settings.error && !settings.data) || (currencies.error && !currencies.data);
  return (
    <>
      <PageHeader title="Settings" description="Store-wide values the storefront reads with the catalog." />
      <div className="max-w-2xl">
        {failed ? (
          <LoadError
            message={describeError(settings.error ?? currencies.error)}
            onRetry={() => {
              if (settings.error) settings.reload();
              if (currencies.error) currencies.reload();
            }}
          />
        ) : settings.data && currencies.data ? (
          <SettingsEditor initial={settings.data} currencies={currencies.data} />
        ) : (
          <Skeleton className="h-96 w-full rounded-2xl" />
        )}
      </div>
    </>
  );
}
