/**
 * @file proxy.ts
 * @description Next.js proxy (formerly middleware): refreshes the Supabase session and gates
 * navigation for every page request. Static assets and the app icon are excluded.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-25
 * @module admin
 */

import type { NextRequest } from "next/server";

import { updateSession } from "@/lib/supabase/proxy";

/**
 * Runs before every matched request.
 * @param request - The incoming request.
 * @returns The response from the session refresh.
 */
export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
