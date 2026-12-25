/**
 * @file page.tsx
 * @description Store settings route.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-25
 * @module admin/app/settings
 */

import type { Metadata } from "next";

import { SettingsPanel } from "@/components/admin/settings-form";

export const metadata: Metadata = { title: "Settings" };

/**
 * Renders the settings page.
 * @returns The page.
 */
export default function SettingsPage() {
  return <SettingsPanel />;
}
