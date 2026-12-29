"use client";

/**
 * @file money-provider.tsx
 * @description The currency amounts are shown in across the admin: a provider that loads the
 * store's currencies, default currency and current rates once, the `useMoney` hook the pages
 * format with, and the picker in the shell. The choice is kept in this browser; without one the
 * store's default currency is used. Amounts are still stored and entered in USD.
 * @author ChamathDilshanC
 * @created 2026-12-29
 * @lastModified 2026-12-29
 * @module admin/money
 */

import { createContext, type ReactNode, useContext, useMemo } from "react";

import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { Currency } from "@/lib/api/types";
import { useAdminApi } from "@/lib/api/use-admin-api";
import { formatRate, withSymbol } from "@/lib/format";
import { BASE_CURRENCY, createMoney, type DisplayCurrency, type Money, resolveDisplayCurrency } from "@/lib/money";
import { useResource } from "@/lib/use-resource";
import { useStoredValue, writeStoredValue } from "@/lib/use-stored-value";

const STORAGE_KEY = "auren.admin.currency.v1";

interface MoneyContextValue {
  money: Money;
  /** The currency in use; null while it is loading. */
  currency: DisplayCurrency | null;
  /** Currencies that can be picked. */
  options: readonly Currency[];
  choose: (code: string) => void;
  refresh: () => void;
}

const MoneyContext = createContext<MoneyContextValue | null>(null);

function useMoneyContext(): MoneyContextValue {
  const value = useContext(MoneyContext);
  if (!value) throw new Error("useMoney needs a MoneyProvider above it.");
  return value;
}

/**
 * Provides the display currency to the admin pages.
 * @param props - `children`: the admin.
 * @returns The provider.
 */
export function MoneyProvider({ children }: { children: ReactNode }) {
  const api = useAdminApi();
  const stored = useStoredValue(STORAGE_KEY);
  const { data, error, reload } = useResource("display-currency", async () => {
    const [currencies, settings, published] = await Promise.all([
      api.listCurrencies(),
      // Extras: without them the picked currency still works, at the stored rate.
      api.getSettings().catch(() => null),
      api.publishedRates().catch(() => null),
    ]);
    return { currencies, storeDefault: settings?.default_currency, rates: published?.rates };
  });

  const value = useMemo<MoneyContextValue>(() => {
    // When the currencies cannot be loaded, plain USD is better than no amounts at all.
    const known = data ?? (error ? { currencies: [], storeDefault: undefined, rates: undefined } : null);
    const ready = known !== null && stored !== undefined;
    const currency = ready ? resolveDisplayCurrency(known.currencies, stored, known.storeDefault, known.rates) : null;
    return {
      money: createMoney(currency),
      currency,
      options: known?.currencies.filter((option) => option.is_active) ?? [],
      // Picking the store's default clears the choice, so this browser follows a later change of it.
      choose: (code) => writeStoredValue(STORAGE_KEY, code === known?.storeDefault ? null : code),
      refresh: reload,
    };
  }, [data, error, stored, reload]);

  return <MoneyContext value={value}>{children}</MoneyContext>;
}

/**
 * Formats USD amounts in the display currency.
 * @returns The formatters; they show "…" until the currency is known.
 */
export function useMoney(): Money {
  return useMoneyContext().money;
}

/**
 * Reloads currencies, default and rates after an admin changed one of them.
 * @returns The function to call after saving.
 */
export function useRefreshMoney(): () => void {
  return useMoneyContext().refresh;
}

/**
 * The display-currency picker.
 * @param props - `showRate` adds the current rate under it; `className` sizes it.
 * @returns The picker; nothing while there is no choice to make.
 */
export function CurrencyPicker({ showRate = false, className }: { showRate?: boolean; className?: string }) {
  const { currency, options, choose } = useMoneyContext();
  if (!currency || options.length < 2) return null;
  return (
    <div className={className}>
      <label className="flex flex-col gap-1.5">
        <span className={showRate ? "text-xs text-muted-foreground" : "sr-only"}>Show amounts in</span>
        <NativeSelect
          size="sm"
          className={showRate ? "w-full" : undefined}
          value={currency.code}
          onChange={(event) => choose(event.target.value)}
        >
          {options.map((option) => (
            <NativeSelectOption key={option.code} value={option.code}>
              {showRate ? `${option.code} (${option.symbol})` : option.code}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </label>
      {showRate && currency.code !== BASE_CURRENCY ? (
        <p className="mt-1.5 text-xs text-muted-foreground tabular-nums">
          1 USD = {withSymbol(currency.symbol, formatRate(currency.rate))}
        </p>
      ) : null}
    </div>
  );
}
