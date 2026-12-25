/**
 * @file proxy.ts
 * @description Session refresh for the Next.js proxy: keeps the Supabase auth cookies fresh on
 * every navigation and applies the optimistic route rules (sign-in and admin-role redirects).
 * Follows the Supabase SSR guide for Next.js; authorisation itself is enforced by the API.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-25
 * @module admin/supabase
 */

import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";

import { accessFromClaims, redirectFor } from "@/lib/auth/routes";
import { supabaseEnv } from "@/lib/env";

/**
 * Refreshes the session cookies and redirects when the visitor may not see the page.
 * @param request - The incoming request.
 * @returns The pass-through response (with refreshed cookies) or a redirect.
 */
export async function updateSession(request: NextRequest): Promise<NextResponse> {
  let response = NextResponse.next({ request });
  const { url, key } = supabaseEnv();

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
        // Cache headers stop a CDN from caching a response that carries a refreshed session.
        for (const [header, value] of Object.entries(headers)) response.headers.set(header, value);
      },
    },
  });

  // Nothing may run between creating the client and getClaims(): it refreshes an expired
  // session and verifies the JWT (locally against the JWKS for asymmetric keys).
  const { data } = await supabase.auth.getClaims();
  const access = accessFromClaims(data?.claims);

  const target = redirectFor(request.nextUrl.pathname, request.nextUrl.search, access);
  if (!target) return response;

  const redirect = NextResponse.redirect(new URL(target, request.url));
  // Carry any refreshed session cookies over so the redirect does not sign the visitor out.
  for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
  return redirect;
}
