/**
 * @file client.ts
 * @description Browser Supabase client (cookie-backed session shared with the proxy). Used for
 * sign-in, sign-out and reading the access token sent to the AUREN API.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-25
 * @module admin/supabase
 */

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

import { supabaseEnv } from "@/lib/env";

let browserClient: SupabaseClient | undefined;

/**
 * Returns the shared browser client, creating it on first use. Call it only in the browser
 * (effects and event handlers), never during server rendering.
 * @returns The Supabase client.
 * @throws Error when the Supabase environment variables are missing.
 */
export function getSupabase(): SupabaseClient {
  if (!browserClient) {
    const { url, key } = supabaseEnv();
    browserClient = createBrowserClient(url, key);
  }
  return browserClient;
}

/**
 * Reads the current access token, refreshing the session first when it has expired.
 * The token is only forwarded to the API, which verifies it; it is never used for
 * authorisation decisions in the browser.
 * @returns The JWT, or null when signed out.
 */
export async function getAccessToken(): Promise<string | null> {
  const { data } = await getSupabase().auth.getSession();
  return data.session?.access_token ?? null;
}
