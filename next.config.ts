/**
 * @file next.config.ts
 * @description Next.js configuration for the admin: Cache Components, partial prefetching,
 * the Tailwind v4 Turbopack CSS loader, and the response security headers
 * (`src/lib/security-headers.ts`).
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-28
 * @module admin
 */

import type { NextConfig } from "next";

import { securityHeaders } from "./src/lib/security-headers";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        // NEXT_PUBLIC_* values are fixed at build time, so the policy matches the bundle.
        headers: securityHeaders({
          production: process.env.NODE_ENV === "production",
          apiUrl: process.env.NEXT_PUBLIC_API_URL,
          supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
        }),
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
