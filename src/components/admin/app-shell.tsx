"use client";

/**
 * @file app-shell.tsx
 * @description The admin frame: a 240 px sidebar (Dashboard, Orders, Stock, Drops, Looks,
 * Currencies, Settings, the currency amounts are shown in, View storefront, the signed-in admin
 * and Sign out) beside a content column capped at 1200 px. Below 768 px the sidebar becomes a
 * top bar whose nav row scrolls sideways and brings the current page's link into view.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-29
 * @module admin/shell
 */

import { Boxes, Coins, ExternalLink, Images, LayoutDashboard, Settings, ShoppingBag, Timer } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, Suspense, useEffect, useRef } from "react";

import { CurrencyPicker, MoneyProvider } from "@/components/admin/money-provider";
import { SignOutButton } from "@/components/admin/sign-out-button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAdminApi } from "@/lib/api/use-admin-api";
import { storefrontUrl } from "@/lib/env";
import { cn } from "@/lib/utils";
import { useResource } from "@/lib/use-resource";

const NAV = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/orders", label: "Orders", icon: ShoppingBag },
  { href: "/stock", label: "Stock", icon: Boxes },
  { href: "/drops", label: "Drops", icon: Timer },
  { href: "/looks", label: "Looks", icon: Images },
  { href: "/currencies", label: "Currencies", icon: Coins },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

function isActive(pathname: string | null, href: string): boolean {
  if (!pathname) return false;
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

function NavLinks({ pathname }: { pathname: string | null }) {
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    // Phones: the row is wider than the screen, so the current link may start out of sight.
    list.current?.querySelector("[aria-current=page]")?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [pathname]);

  return (
    <ul ref={list} className="flex w-max gap-1 md:w-auto md:flex-col">
      {NAV.map(({ href, label, icon: Icon }) => {
        const active = isActive(pathname, href);
        return (
          <li key={href}>
            <Link
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm whitespace-nowrap sm:px-3 text-muted-foreground transition-colors outline-none hover:bg-accent hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
                active && "bg-accent font-medium text-foreground",
              )}
            >
              {/* Icons are dropped on phones so more links fit before the row scrolls. */}
              <Icon className="size-4 max-sm:hidden" aria-hidden="true" />
              {label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Reads the pathname; isolated so only the nav suspends on routes with unknown params. */
function ActiveNavLinks() {
  return <NavLinks pathname={usePathname()} />;
}

function CurrentAdmin() {
  const api = useAdminApi();
  const me = useResource("me", () => api.me());
  if (me.loading && !me.data) return <Skeleton className="h-4 w-36" />;
  return (
    <p className="truncate text-xs text-muted-foreground" title={me.data?.email ?? undefined}>
      {me.data?.email ?? "Admin"}
    </p>
  );
}

/**
 * Lays out the admin pages.
 * @param props - `children`: the current page.
 * @returns The shell.
 */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <MoneyProvider>
      <div className="min-h-dvh md:grid md:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="sticky top-0 z-20 flex flex-col gap-3 border-b border-border bg-card px-4 py-3 md:h-dvh md:gap-6 md:border-r md:border-b-0 md:px-3 md:py-5">
          <div className="flex items-center justify-between gap-3 md:px-3">
            <Link href="/" className="text-[13.5px] font-semibold tracking-tight">
              AUREN <span className="font-normal text-muted-foreground">Admin</span>
            </Link>
            <div className="flex items-center gap-2 md:hidden">
              <CurrencyPicker />
              <SignOutButton size="sm">Sign out</SignOutButton>
            </div>
          </div>
          <nav aria-label="Admin" className="-mx-1 overflow-x-auto px-1 [scrollbar-width:none] md:mx-0 md:px-0">
            {/* The active state needs the pathname, which is unknown while prerendering the
                look editor (a dynamic route); the fallback renders the same links unhighlighted. */}
            <Suspense fallback={<NavLinks pathname={null} />}>
              <ActiveNavLinks />
            </Suspense>
          </nav>
          <div className="mt-auto hidden flex-col gap-3 md:flex">
            <CurrencyPicker showRate className="px-3" />
            <a
              href={storefrontUrl()}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <ExternalLink className="size-4" aria-hidden="true" />
              View storefront
            </a>
            <div className="flex flex-col gap-2 border-t border-border px-3 pt-4">
              <CurrentAdmin />
              <SignOutButton size="sm" variant="outline" className="self-start">
                Sign out
              </SignOutButton>
            </div>
          </div>
        </aside>
        <main className="px-4 py-6 md:px-10 md:py-10">
          <div className="mx-auto w-full max-w-[1200px]">{children}</div>
        </main>
      </div>
    </MoneyProvider>
  );
}
