/**
 * @file layout.tsx
 * @description Layout for every signed-in admin page (the proxy has already redirected
 * signed-out and non-admin visitors).
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-25
 * @module admin/app
 */

import { AppShell } from "@/components/admin/app-shell";

/**
 * Wraps the admin pages in the sidebar shell.
 * @param props - The page.
 * @returns The shell.
 */
export default function AdminLayout({ children }: LayoutProps<"/">) {
  return <AppShell>{children}</AppShell>;
}
