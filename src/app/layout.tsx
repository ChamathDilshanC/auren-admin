/**
 * @file layout.tsx
 * @description Root layout of the AUREN admin: Inter Tight, the theme, the toast viewport and
 * metadata that keeps the panel out of search engines.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-25
 * @module admin/app
 */

import type { Metadata, Viewport } from "next";
import { Inter_Tight } from "next/font/google";

import { Toaster } from "@/components/ui/toast";

import "./globals.css";

const interTight = Inter_Tight({
  subsets: ["latin"],
  variable: "--font-inter-tight",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "AUREN Admin", template: "%s — AUREN Admin" },
  description: "Manage AUREN lookbook looks, products, currencies and store settings.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#f4f4f4",
};

/**
 * Wraps every page.
 * @param props - The page tree.
 * @returns The document.
 */
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // Browser extensions inject attributes into <html> before hydration; only this element's own
    // attributes are exempt from the mismatch warning.
    <html lang="en" className={interTight.variable} suppressHydrationWarning>
      <body className="min-h-dvh">
        <Toaster>{children}</Toaster>
      </body>
    </html>
  );
}
