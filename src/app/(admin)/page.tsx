/**
 * @file page.tsx
 * @description Admin dashboard route.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-25
 * @module admin/app
 */

import type { Metadata } from "next";

import { Dashboard } from "@/components/admin/dashboard";

export const metadata: Metadata = { title: "Dashboard" };

/**
 * Renders the dashboard.
 * @returns The page.
 */
export default function DashboardPage() {
  return <Dashboard />;
}
