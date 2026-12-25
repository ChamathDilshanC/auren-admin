"use client";

/**
 * @file currencies-table.tsx
 * @description Currencies page: one editable row per currency (symbol, rate against USD,
 * decimals, sort order, active flag) with a live price example and a per-row save. USD is the
 * base currency, so its rate stays fixed at 1.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-25
 * @module admin/currencies
 */

import { useState } from "react";

import { LoadError, PageHeader } from "@/components/admin/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { describeError } from "@/lib/api/client";
import type { Currency } from "@/lib/api/types";
import { useAdminApi } from "@/lib/api/use-admin-api";
import { formatConverted } from "@/lib/format";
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

/** Catalog prices are stored in USD; its rate is fixed. */
const BASE_CURRENCY = "USD";
/** Example amount for the preview column. */
const EXAMPLE_USD = 1240;

function CurrencyRow({ currency, onSaved }: { currency: Currency; onSaved: (currency: Currency) => void }) {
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
    const result = validateCurrencyForm(form);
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
      <TableCell className="font-medium">{currency.code}</TableCell>
      <TableCell>{input("symbol", "symbol", "h-9 w-16")}</TableCell>
      <TableCell>
        {input("rate", "rate against USD", "h-9 w-28", isBase)}
        {isBase ? <span className="text-xs text-muted-foreground">Base currency</span> : null}
      </TableCell>
      <TableCell>{input("decimals", "decimals", "h-9 w-16")}</TableCell>
      <TableCell className="hidden md:table-cell">{input("sort_order", "sort order", "h-9 w-16")}</TableCell>
      <TableCell>
        <Switch
          size="sm"
          checked={form.is_active}
          onCheckedChange={(checked) => setForm((current) => ({ ...current, is_active: checked }))}
          aria-label={`${currency.code} active`}
        />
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
 * The currencies page body.
 * @returns The table.
 */
export function CurrenciesTable() {
  const api = useAdminApi();
  const currencies = useResource("currencies", () => api.listCurrencies());

  return (
    <>
      <PageHeader
        title="Currencies"
        description="Prices are stored in USD and converted for display (USD × rate). Inactive currencies are hidden from the storefront menu."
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
                <TableHead className="hidden lg:table-cell">{`$${EXAMPLE_USD.toLocaleString("en-US")} shows as`}</TableHead>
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
                      onSaved={(updated) =>
                        currencies.setData((list) => list?.map((item) => (item.code === updated.code ? updated : item)))
                      }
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
