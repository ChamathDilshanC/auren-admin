"use client";

/**
 * @file currencies-table.tsx
 * @description Currencies page: one editable row per currency (symbol, rate against USD,
 * decimals, sort order, active flag) with a price example and a per-row save. USD is the base
 * currency, so its rate stays fixed at 1. The store's default currency is marked and must stay
 * active; when live exchange rates are on, each row also shows the daily rate the storefront
 * uses, and the stored rate becomes the fallback.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-29
 * @module admin/currencies
 */

import { useState } from "react";

import { useRefreshMoney } from "@/components/admin/money-provider";
import { LoadError, PageHeader } from "@/components/admin/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { describeError } from "@/lib/api/client";
import type { Currency, PublishedRates } from "@/lib/api/types";
import { useAdminApi } from "@/lib/api/use-admin-api";
import { formatConverted, formatRate, formatRateDate } from "@/lib/format";
import { BASE_CURRENCY } from "@/lib/money";
import { notifyError, notifySuccess } from "@/lib/notify";
import { useResource } from "@/lib/use-resource";
import {
  clearErrors,
  type CurrencyForm,
  currencyToForm,
  type FieldErrors,
  parseDecimal,
  validateCurrencyForm,
} from "@/lib/validation";

/** Example amount for the preview column. */
const EXAMPLE_USD = 1240;

interface CurrencyRowProps {
  currency: Currency;
  onSaved: (currency: Currency) => void;
  /** Whether this is the store's default currency (it must stay active). */
  isDefault: boolean;
  /** The daily rate the storefront uses for this currency, when live rates apply to it. */
  liveRate?: { rate: number; asOf: string };
}

function CurrencyRow({ currency, onSaved, isDefault, liveRate }: CurrencyRowProps) {
  const api = useAdminApi();
  const [form, setForm] = useState<CurrencyForm>(() => currencyToForm(currency));
  const [errors, setErrors] = useState<FieldErrors<keyof CurrencyForm>>({});
  const [pending, setPending] = useState(false);
  const stored = currencyToForm(currency);
  const dirty = (Object.keys(form) as (keyof CurrencyForm)[]).some((key) => form[key] !== stored[key]);
  const isBase = currency.code === BASE_CURRENCY;

  const rate = parseDecimal(form.rate);
  const places = Number(form.decimals);
  const example =
    rate !== null && rate > 0 && Number.isInteger(places) && places >= 0 && places <= 4
      ? formatConverted(EXAMPLE_USD, { symbol: form.symbol, rate, decimals: places })
      : "—";

  async function save() {
    const result = validateCurrencyForm(form, { isDefault });
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    setPending(true);
    try {
      const updated = await api.updateCurrency(currency.code, result.value);
      setForm(currencyToForm(updated));
      onSaved(updated);
      notifySuccess("Currency saved", updated.code);
    } catch (error) {
      notifyError(`Could not save ${currency.code}`, error);
    } finally {
      setPending(false);
    }
  }

  const input = (key: "symbol" | "rate" | "decimals" | "sort_order", label: string, className: string, disabled = false) => (
    <div className="flex flex-col gap-1">
      <Input
        aria-label={`${currency.code} ${label}`}
        value={form[key]}
        disabled={disabled}
        inputMode={key === "symbol" ? undefined : "decimal"}
        onChange={(event) => {
          setForm((current) => ({ ...current, [key]: event.target.value }));
          setErrors((current) => clearErrors(current, [key]));
        }}
        aria-invalid={Boolean(errors[key]) || undefined}
        className={className}
      />
      {errors[key] ? <span className="text-xs text-destructive">{errors[key]}</span> : null}
    </div>
  );

  return (
    <TableRow>
      <TableCell className="font-medium">
        <div className="flex flex-col items-start gap-1">
          {currency.code}
          {isDefault ? <Badge variant="outline">Default</Badge> : null}
        </div>
      </TableCell>
      <TableCell>{input("symbol", "symbol", "h-9 w-16")}</TableCell>
      <TableCell>
        {input("rate", "rate against USD", "h-9 w-28", isBase)}
        {isBase ? <span className="text-xs text-muted-foreground">Base currency</span> : null}
        {liveRate ? (
          <span className="block text-xs text-muted-foreground tabular-nums">
            {`Live ${formatRate(liveRate.rate)} · ${formatRateDate(liveRate.asOf)}`}
          </span>
        ) : null}
      </TableCell>
      <TableCell>{input("decimals", "decimals", "h-9 w-16")}</TableCell>
      <TableCell className="hidden md:table-cell">{input("sort_order", "sort order", "h-9 w-16")}</TableCell>
      <TableCell>
        <Switch
          size="sm"
          checked={form.is_active}
          // The default currency cannot be switched off here; choose another default in Settings first.
          disabled={isDefault && form.is_active}
          onCheckedChange={(checked) => {
            setForm((current) => ({ ...current, is_active: checked }));
            setErrors((current) => clearErrors(current, ["is_active"]));
          }}
          aria-label={isDefault ? `${currency.code} active (default currency)` : `${currency.code} active`}
        />
        {errors.is_active ? <span className="block text-xs text-destructive">{errors.is_active}</span> : null}
      </TableCell>
      <TableCell className="hidden text-price tabular-nums lg:table-cell">{example}</TableCell>
      <TableCell className="text-end">
        <Button size="sm" variant={dirty ? "default" : "secondary"} disabled={!dirty || pending} onClick={() => void save()}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </TableCell>
    </TableRow>
  );
}

/**
 * The live rate the storefront uses for a currency, if any.
 * @param currency - The stored currency.
 * @param live - Whether live exchange rates are switched on.
 * @param published - Rates read from the public catalog.
 * @returns The rate and its date; undefined for USD, when live rates are off or unavailable, or
 * when the catalog still carries the stored rate (the feed had none for this currency).
 */
function liveRateFor(currency: Currency, live: boolean, published: PublishedRates | undefined) {
  const asOf = published?.exchange_rates.as_of;
  const rate = published?.rates[currency.code];
  if (!live || currency.code === BASE_CURRENCY || published?.exchange_rates.source !== "live" || !asOf) return undefined;
  if (rate === undefined || rate === currency.rate) return undefined;
  return { rate, asOf };
}

/**
 * The currencies page body.
 * @returns The table.
 */
export function CurrenciesTable() {
  const api = useAdminApi();
  const refreshMoney = useRefreshMoney();
  const currencies = useResource("currencies", () => api.listCurrencies());
  // Both are extras: the table still works when either fails to load.
  const settings = useResource("settings", () => api.getSettings());
  const published = useResource("published-rates", () => api.publishedRates());
  const live = settings.data?.live_exchange_rates === true;

  return (
    <>
      <PageHeader
        title="Currencies"
        description={
          live
            ? "Prices are stored in USD and converted for display. Live exchange rates are on (Settings): the storefront uses the daily market rate where one exists, and the rate below as the fallback. Inactive currencies are hidden from the storefront menu."
            : "Prices are stored in USD and converted for display (USD × rate). Inactive currencies are hidden from the storefront menu."
        }
      />
      {currencies.error && !currencies.data ? (
        <LoadError message={describeError(currencies.error)} onRetry={currencies.reload} />
      ) : (
        <Card className="py-0">
          {/* Tighter cells below 1024 px keep the grid inside the card on tablets; phones scroll it. */}
          <Table className="max-lg:[&_td]:px-2 max-lg:[&_th]:px-2">
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Symbol</TableHead>
                <TableHead>Rate (per USD)</TableHead>
                <TableHead>Decimals</TableHead>
                <TableHead className="hidden md:table-cell">Order</TableHead>
                <TableHead>Active</TableHead>
                <TableHead className="hidden lg:table-cell">
                  {`$${EXAMPLE_USD.toLocaleString("en-US")} ${live ? "at the stored rate" : "shows as"}`}
                </TableHead>
                <TableHead className="text-end">
                  <span className="sr-only">Save</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {currencies.data
                ? currencies.data.map((currency) => (
                    <CurrencyRow
                      key={currency.code}
                      currency={currency}
                      isDefault={currency.code === settings.data?.default_currency}
                      liveRate={liveRateFor(currency, live, published.data)}
                      onSaved={(updated) => {
                        currencies.setData((list) => list?.map((item) => (item.code === updated.code ? updated : item)));
                        refreshMoney();
                      }}
                    />
                  ))
                : Array.from({ length: 4 }, (_, index) => (
                    <TableRow key={index}>
                      <TableCell colSpan={8}>
                        <Skeleton className="h-9 w-full" />
                      </TableCell>
                    </TableRow>
                  ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </>
  );
}
