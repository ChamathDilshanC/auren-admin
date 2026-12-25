/**
 * @file page-header.tsx
 * @description Page title row shared by the admin pages: optional breadcrumb, heading,
 * description and right-aligned actions.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-25
 * @module admin/shell
 */

import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";

/**
 * Renders a page heading.
 * @param props - `title`, optional `description`, `breadcrumb` and `actions`.
 * @returns The header.
 */
export function PageHeader({
  title,
  description,
  breadcrumb,
  actions,
}: {
  title: ReactNode;
  description?: ReactNode;
  breadcrumb?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {breadcrumb ? <div className="mb-2 text-sm text-muted-foreground">{breadcrumb}</div> : null}
        <h1 className="truncate text-2xl font-medium tracking-tight">{title}</h1>
        {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

/**
 * Inline error panel with a retry action, used when a page's data fails to load.
 * @param props - `message` and `onRetry`.
 * @returns The panel.
 */
export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-5 text-sm">
      <p className="font-medium text-destructive">Could not load this page</p>
      <p className="mt-1 text-muted-foreground">{message}</p>
      <Button type="button" variant="outline" size="sm" className="mt-3" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}
