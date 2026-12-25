/**
 * @file env.ts
 * @description Typed access to the admin's public environment variables. Values are read
 * lazily (inside effects, handlers and the proxy), so a missing variable fails at use with a
 * clear message instead of breaking the static build.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-25
 * @module admin/config
 */

/** Default storefront location for the "View storefront" link in local development. */
const DEFAULT_STOREFRONT_URL = "http://localhost:3000";

function required(name: string, value: string | undefined): string {
  if (!value) throw new Error(`Missing ${name}. Copy .env.example to .env.local and set it.`);
  return value;
}

/**
 * Supabase connection details for the browser and the proxy.
 * @returns The project URL and publishable (or legacy anon) key.
 * @throws Error when either variable is unset.
 */
export function supabaseEnv(): { url: string; key: string } {
  // Each variable is referenced literally so Next.js can inline it into the client bundle.
  return {
    url: required("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL),
    key: required("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY),
  };
}

/**
 * Base URL of the AUREN API.
 * @returns The configured URL.
 * @throws Error when `NEXT_PUBLIC_API_URL` is unset.
 */
export function apiBaseUrl(): string {
  return required("NEXT_PUBLIC_API_URL", process.env.NEXT_PUBLIC_API_URL);
}

/**
 * Storefront URL for links; optional, defaults to the local storefront.
 * @returns The storefront URL.
 */
export function storefrontUrl(): string {
  return process.env.NEXT_PUBLIC_STOREFRONT_URL || DEFAULT_STOREFRONT_URL;
}
