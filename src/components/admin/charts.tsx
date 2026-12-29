"use client";

/**
 * @file charts.tsx
 * @description The admin's charts, built on the suiss/ui chart (Recharts): sales per day, units
 * in and out per day, and ranked horizontal bars. Each sits in a card that can switch to a table
 * of the same numbers, so no value depends on colour or on hovering.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-29
 * @module admin/charts
 */

import { ChartColumn, Table2 } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Bar, BarChart, CartesianGrid, LabelList, ReferenceLine, XAxis, YAxis } from "recharts";

import { useMoney } from "@/components/admin/money-provider";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  type ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { SalesDay, StockActivityDay } from "@/lib/api/types";
import { countLabel, formatDay } from "@/lib/format";
import { flowDays } from "@/lib/stock";
import { cn } from "@/lib/utils";

/** Periods offered above the charts, in days. */
export const RANGES = [7, 30, 90] as const;
export type Range = (typeof RANGES)[number];

const BAR_SIZE = 24;
const BAR_CORNER = 4;
const RANKED_ROW_HEIGHT = 40;
const RANKED_LABEL_WIDTH = 132;
/** Two lines beside the bars; the axis wraps longer labels by itself. */
const RANKED_LABEL_LENGTH = 36;
/** Room for the amount after the longest bar: a wide digit at 12 px, and the gap before it. */
const RANKED_AMOUNT_CHAR_WIDTH = 7;
const RANKED_AMOUNT_GAP = 12;

/**
 * The period filter. It scopes everything below it.
 * @param props - `value` in days and `onChange(days)`.
 * @returns The segmented control.
 */
export function RangePicker({ value, onChange }: { value: Range; onChange: (days: Range) => void }) {
  return (
    <ToggleGroup
      value={[String(value)]}
      onValueChange={(next: string[]) => {
        const chosen = RANGES.find((days) => String(days) === next[0]);
        if (chosen) onChange(chosen);
      }}
      spacing={0}
      aria-label="Period"
    >
      {RANGES.map((days) => (
        <ToggleGroupItem key={days} value={String(days)}>
          {days} days
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

/** The numbers behind a chart. The first column names the row. */
interface ChartTable {
  columns: string[];
  rows: string[][];
}

/**
 * A card holding a chart and its table twin.
 * @param props - `title`, `description`, `table` (the same numbers as rows), `loading` (no data
 *   yet), `stale` (dims the previous period while the next one loads), `empty` (shown instead of
 *   a chart without data; omit when there is data) and `children` (the chart).
 * @returns The card.
 */
export function ChartCard({
  title,
  description,
  table,
  loading,
  stale = false,
  empty,
  children,
}: {
  title: string;
  description: string;
  table: ChartTable;
  loading: boolean;
  stale?: boolean;
  empty?: string;
  children: ReactNode;
}) {
  const [asTable, setAsTable] = useState(false);
  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
        {loading || empty ? null : (
          <CardAction>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-pressed={asTable}
              aria-label={`Show “${title}” as a table`}
              title={asTable ? "Show the chart" : "Show as a table"}
              onClick={() => setAsTable(!asTable)}
            >
              {asTable ? <ChartColumn aria-hidden="true" /> : <Table2 aria-hidden="true" />}
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className={cn("transition-opacity", stale && "opacity-50")} aria-busy={loading || stale}>
        {loading ? (
          <Skeleton className="h-56 w-full" />
        ) : empty ? (
          <p className="flex h-56 items-center justify-center px-6 text-center text-sm text-balance text-muted-foreground">{empty}</p>
        ) : asTable ? (
          <div className="max-h-56 overflow-y-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  {table.columns.map((column, index) => (
                    <TableHead key={column} className={cn("h-9", index > 0 && "text-end")}>
                      {column}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {table.rows.map((row) => (
                  <TableRow key={row[0]}>
                    {row.map((cell, index) => (
                      <TableCell key={table.columns[index]} className={cn("py-2", index > 0 && "text-end")}>
                        {cell}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          children
        )}
      </CardContent>
    </Card>
  );
}

/** One line of a tooltip: the value first, its name after it. */
function TooltipRow({ color, value, label }: { color?: string; value: string; label: string }) {
  return (
    <span className="flex w-full items-center gap-2">
      {color ? <span aria-hidden="true" className="h-0.5 w-3 shrink-0 rounded-full" style={{ background: color }} /> : null}
      <span className="font-semibold text-foreground tabular-nums">{value}</span>
      <span className="text-muted-foreground">{label}</span>
    </span>
  );
}

const SALES_CONFIG = { revenue: { label: "Revenue", color: "var(--chart-1)" } } satisfies ChartConfig;

/**
 * Revenue per day.
 * @param props - `days` (undefined while loading) and `stale` (another period is loading).
 * @returns The chart card.
 */
export function SalesChart({ days, stale }: { days: SalesDay[] | undefined; stale?: boolean }) {
  const money = useMoney();
  const sold = days?.some((day) => day.orders > 0);
  // Plotted converted, so the axis gets round numbers in the currency it shows.
  const bars = days?.map((day) => ({ ...day, revenue: money.convert(day.revenue_usd) }));
  return (
    <ChartCard
      title="Revenue per day"
      description={`${money.code ?? "Amounts"}, delivery included, without cancelled orders.`}
      loading={!days}
      stale={stale}
      empty={days && !sold ? "No orders in this period yet. They appear here as soon as shoppers check out." : undefined}
      table={{
        columns: ["Day", "Orders", "Units", "Revenue"],
        rows: (days ?? []).map((day) => [formatDay(day.date), String(day.orders), String(day.units), money.format(day.revenue_usd)]),
      }}
    >
      <ChartContainer config={SALES_CONFIG} className="aspect-auto h-56 w-full" aria-label="Column chart of revenue per day">
        <BarChart data={bars} margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="date" tickFormatter={formatDay} tickLine={false} axisLine={false} tickMargin={8} minTickGap={28} />
          <YAxis tickFormatter={money.short} tickLine={false} axisLine={false} width="auto" tickCount={4} />
          <ChartTooltip
            content={
              <ChartTooltipContent
                labelFormatter={(_, payload) => formatDay(String(payload[0]?.payload?.date))}
                formatter={(_value, _name, item) => (
                  <span className="grid gap-1">
                    <TooltipRow value={money.format(item.payload.revenue_usd)} label="revenue" />
                    <TooltipRow value={String(item.payload.orders)} label={item.payload.orders === 1 ? "order" : "orders"} />
                    <TooltipRow value={String(item.payload.units)} label={item.payload.units === 1 ? "unit" : "units"} />
                  </span>
                )}
              />
            }
          />
          <Bar dataKey="revenue" fill="var(--color-revenue)" radius={[BAR_CORNER, BAR_CORNER, 0, 0]} maxBarSize={BAR_SIZE} />
        </BarChart>
      </ChartContainer>
    </ChartCard>
  );
}

const FLOW_CONFIG = {
  in: { label: "Units in", color: "var(--chart-1)" },
  out: { label: "Units out", color: "var(--chart-2)" },
} satisfies ChartConfig;

/**
 * Units in (above the line) and out (below it) per day.
 * @param props - `days` (undefined while loading) and `stale` (another period is loading).
 * @returns The chart card.
 */
export function FlowChart({ days, stale }: { days: StockActivityDay[] | undefined; stale?: boolean }) {
  const rows = flowDays(days ?? []);
  const moved = rows.some((day) => day.in !== 0 || day.out !== 0);
  return (
    <ChartCard
      title="Units in and out"
      description="In: received and returned. Out: sold and written off."
      loading={!days}
      stale={stale}
      empty={days && !moved ? "No stock moved in this period. Receive a delivery to start tracking a product." : undefined}
      table={{
        columns: ["Day", "Received", "Returned", "Sold", "Written off"],
        rows: rows.map((day) => [
          formatDay(day.date),
          String(day.received),
          String(day.returned),
          String(day.sold),
          String(day.written_off),
        ]),
      }}
    >
      <ChartContainer config={FLOW_CONFIG} className="aspect-auto h-56 w-full" aria-label="Column chart of units in and out per day">
        <BarChart data={rows} stackOffset="sign" margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="date" tickFormatter={formatDay} tickLine={false} axisLine={false} tickMargin={8} minTickGap={28} />
          <YAxis
            tickFormatter={(units: number) => Math.abs(units).toLocaleString("en-US")}
            allowDecimals={false}
            tickLine={false}
            axisLine={false}
            width="auto"
          />
          <ReferenceLine y={0} stroke="var(--border)" />
          <ChartTooltip
            content={
              <ChartTooltipContent
                labelFormatter={(_, payload) => formatDay(String(payload[0]?.payload?.date))}
                formatter={(_value, name, item) =>
                  name === "in" ? (
                    <span className="grid gap-1">
                      <TooltipRow color="var(--color-in)" value={String(item.payload.received)} label="received" />
                      <TooltipRow color="var(--color-in)" value={String(item.payload.returned)} label="returned" />
                    </span>
                  ) : (
                    <span className="grid gap-1">
                      <TooltipRow color="var(--color-out)" value={String(item.payload.sold)} label="sold" />
                      <TooltipRow color="var(--color-out)" value={String(item.payload.written_off)} label="written off" />
                    </span>
                  )
                }
              />
            }
          />
          <ChartLegend content={<ChartLegendContent />} />
          <Bar dataKey="in" stackId="flow" fill="var(--color-in)" radius={[BAR_CORNER, BAR_CORNER, 0, 0]} maxBarSize={BAR_SIZE} />
          <Bar dataKey="out" stackId="flow" fill="var(--color-out)" radius={[BAR_CORNER, BAR_CORNER, 0, 0]} maxBarSize={BAR_SIZE} />
        </BarChart>
      </ChartContainer>
    </ChartCard>
  );
}

/** One ranked bar. */
export interface RankedItem {
  label: string;
  /** Units behind the amount, shown in the tooltip and table. */
  units: number;
  usd: number;
}

const RANKED_CONFIG = { usd: { label: "Amount", color: "var(--chart-1)" } } satisfies ChartConfig;

/** Shortens a label to what fits beside the bars; the tooltip and table show it in full. */
function shorten(label: string): string {
  return label.length > RANKED_LABEL_LENGTH ? `${label.slice(0, RANKED_LABEL_LENGTH - 1).trimEnd()}…` : label;
}

/**
 * Horizontal bars, largest first, with their amount at the end.
 * @param props - `title`, `description`, `items` (undefined while loading; already ranked),
 *   `amountLabel` (what the amount is, for example "Revenue"), `empty` (text without items) and
 *   `stale` (another period is loading).
 * @returns The chart card.
 */
export function RankedChart({
  title,
  description,
  items,
  amountLabel,
  empty,
  stale,
}: {
  title: string;
  description: string;
  items: RankedItem[] | undefined;
  amountLabel: string;
  empty: string;
  stale?: boolean;
}) {
  const money = useMoney();
  const amountLabelOf = (usd: unknown) => money.short(money.convert(Number(usd)));
  const longest = Math.max(0, ...(items ?? []).map((item) => amountLabelOf(item.usd).length));
  return (
    <ChartCard
      title={title}
      description={description}
      loading={!items}
      stale={stale}
      empty={items?.length === 0 ? empty : undefined}
      table={{
        columns: ["Product", "Units", amountLabel],
        rows: (items ?? []).map((item) => [item.label, String(item.units), money.format(item.usd)]),
      }}
    >
      <ChartContainer
        config={RANKED_CONFIG}
        className="aspect-auto w-full"
        style={{ height: (items?.length ?? 0) * RANKED_ROW_HEIGHT }}
        aria-label={`Bar chart: ${title}`}
      >
        {/* The right margin leaves room for the amount after the longest bar. */}
        <BarChart data={items} layout="vertical" margin={{ top: 0, right: longest * RANKED_AMOUNT_CHAR_WIDTH + RANKED_AMOUNT_GAP, bottom: 0, left: 0 }}>
          <XAxis type="number" hide />
          <YAxis type="category" dataKey="label" width={RANKED_LABEL_WIDTH} tickFormatter={shorten} tickLine={false} axisLine={false} interval={0} />
          <ChartTooltip
            content={
              <ChartTooltipContent
                hideLabel
                formatter={(value, _name, item) => (
                  <span className="grid gap-1">
                    <span className="font-semibold">{item.payload.label}</span>
                    <TooltipRow value={money.format(Number(value))} label={amountLabel.toLowerCase()} />
                    <TooltipRow value={countLabel(item.payload.units, "unit")} label="" />
                  </span>
                )}
              />
            }
          />
          <Bar dataKey="usd" fill="var(--color-usd)" radius={[0, BAR_CORNER, BAR_CORNER, 0]} maxBarSize={18}>
            <LabelList
              dataKey="usd"
              position="right"
              className="fill-foreground"
              formatter={amountLabelOf}
            />
          </Bar>
        </BarChart>
      </ChartContainer>
    </ChartCard>
  );
}
