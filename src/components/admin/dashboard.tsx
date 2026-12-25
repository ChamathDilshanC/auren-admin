"use client";

/**
 * @file dashboard.tsx
 * @description Dashboard: look, publication and product counts, the average product price,
 * quick links, and an overview of every look in storefront order.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-25
 * @module admin/dashboard
 */

import { ChevronRight, Coins, ExternalLink, Images, Settings } from "lucide-react";
import Link from "next/link";

import { LookThumb } from "@/components/admin/look-thumb";
import { LoadError, PageHeader } from "@/components/admin/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { describeError } from "@/lib/api/client";
import { useAdminApi } from "@/lib/api/use-admin-api";
import { storefrontUrl } from "@/lib/env";
import { collabName, countLabel, formatUsd } from "@/lib/format";
import { catalogStats } from "@/lib/stats";
import { useResource } from "@/lib/use-resource";

function Stat({ label, value, hint }: { label: string; value: string | undefined; hint?: string }) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <CardTitle className="text-3xl font-light tracking-tight tabular-nums">
          {value ?? <Skeleton className="h-9 w-16" />}
        </CardTitle>
        {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      </CardHeader>
    </Card>
  );
}

const QUICK_LINKS = [
  { href: "/looks", label: "Manage looks", description: "Create, order and publish slides", icon: Images },
  { href: "/currencies", label: "Currencies", description: "Symbols, rates and decimals", icon: Coins },
  { href: "/settings", label: "Store settings", description: "Name and shipping rules", icon: Settings },
] as const;

/**
 * The dashboard page body.
 * @returns The dashboard.
 */
export function Dashboard() {
  const api = useAdminApi();
  const looks = useResource("looks", () => api.listLooks());
  const stats = looks.data ? catalogStats(looks.data) : null;

  return (
    <>
      <PageHeader title="Dashboard" description="What the storefront shows right now." />
      {looks.error ? (
        <LoadError message={describeError(looks.error)} onRetry={looks.reload} />
      ) : (
        <div className="flex flex-col gap-8">
          <section aria-label="Catalog figures" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Stat label="Looks" value={stats ? String(stats.looks) : undefined} />
            <Stat
              label="Published looks"
              value={stats ? String(stats.publishedLooks) : undefined}
              hint={stats ? `${stats.looks - stats.publishedLooks} hidden` : undefined}
            />
            <Stat
              label="Products"
              value={stats ? String(stats.products) : undefined}
              hint={stats ? `${stats.liveProducts} live on the storefront` : undefined}
            />
            <Stat
              label="Average price"
              value={stats ? (stats.averagePriceUsd === null ? "—" : formatUsd(stats.averagePriceUsd)) : undefined}
              hint="USD, across all products"
            />
          </section>

          <section aria-labelledby="quick-links" className="grid gap-4 md:grid-cols-[1fr_2fr]">
            <Card>
              <CardHeader>
                <CardTitle id="quick-links">Quick links</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-1">
                {QUICK_LINKS.map(({ href, label, description, icon: Icon }) => (
                  <Link
                    key={href}
                    href={href}
                    className="flex items-center gap-3 rounded-md px-2 py-2 outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
                    <span className="flex min-w-0 flex-col">
                      <span className="text-sm font-medium">{label}</span>
                      <span className="text-xs text-muted-foreground">{description}</span>
                    </span>
                    <ChevronRight className="ms-auto size-4 text-muted-foreground" aria-hidden="true" />
                  </Link>
                ))}
                <a
                  href={storefrontUrl()}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-3 rounded-md px-2 py-2 outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <ExternalLink className="size-4 text-muted-foreground" aria-hidden="true" />
                  <span className="text-sm font-medium">View storefront</span>
                </a>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Looks in storefront order</CardTitle>
                <CardDescription>Hidden looks are skipped by the storefront.</CardDescription>
              </CardHeader>
              <CardContent>
                {looks.data ? (
                  looks.data.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No looks yet.{" "}
                      <Link href="/looks" className="font-medium text-foreground underline underline-offset-4">
                        Create the first one
                      </Link>
                      .
                    </p>
                  ) : (
                    <ol className="flex flex-col divide-y divide-border">
                      {looks.data.map((look, index) => (
                        <li key={look.id}>
                          <Link
                            href={`/looks/${look.id}`}
                            className="flex items-center gap-3 rounded-md py-2 outline-none hover:bg-accent/60 focus-visible:ring-3 focus-visible:ring-ring/50"
                          >
                            <span className="w-6 text-xs text-muted-foreground tabular-nums">
                              {String(index + 1).padStart(2, "0")}
                            </span>
                            <LookThumb src={look.image_url} alt="" className="w-9" />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-medium">{collabName(look)}</span>
                              <span className="text-xs text-muted-foreground">
                                {look.season} · {countLabel(look.products.length, "product")}
                              </span>
                            </span>
                            <Badge variant={look.is_published ? "default" : "outline"}>
                              {look.is_published ? "Published" : "Hidden"}
                            </Badge>
                          </Link>
                        </li>
                      ))}
                    </ol>
                  )
                ) : (
                  <div className="flex flex-col gap-3">
                    {Array.from({ length: 4 }, (_, index) => (
                      <Skeleton key={index} className="h-12 w-full" />
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </section>
        </div>
      )}
    </>
  );
}
