/**
 * @file security-headers.ts
 * @description HTTP security headers for every admin response, applied from
 * `next.config.ts`. The Content-Security-Policy and framing protection are sent by
 * production builds only, so local development keeps hot reload and iframe previews.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module admin/security
 */

/** One response header, in the shape `next.config.ts` `headers()` expects. */
export interface HeaderEntry {
  key: string;
  value: string;
}

/** Browser features the admin never uses, switched off for the page and any embeds. */
export const PERMISSIONS_POLICY = "camera=(), microphone=(), geolocation=(), browsing-topics=()";

/**
 * Reduces a configured URL to the origin a CSP source expects.
 *
 * @param url - A configured base URL such as `NEXT_PUBLIC_API_URL`.
 * @returns The URL's origin (`scheme://host[:port]`), or `null` when it is unset or invalid,
 *   so a missing variable narrows the policy instead of widening it.
 * @example
 * originOf("https://api.example.com/v1/"); // "https://api.example.com"
 */
export function originOf(url: string | undefined): string | null {
  if (!url) return null;
  try {
    const { origin, protocol } = new URL(url);
    return protocol === "https:" || protocol === "http:" ? origin : null;
  } catch {
    return null;
  }
}

/**
 * Builds the admin's Content-Security-Policy.
 *
 * Scripts and styles allow `'unsafe-inline'` because Partial Prerendering serves static
 * shells whose inline bootstrap scripts cannot carry a per-request nonce (Next.js CSP guide,
 * "Without Nonces"). The browser talks only to this origin, the AUREN API and Supabase Auth.
 * Look images may sit on any HTTPS host, and upload previews use `blob:` URLs.
 *
 * @param connectOrigins - Origins the browser may call besides this one (API, Supabase).
 * @returns The policy, directives separated by `; `.
 */
export function contentSecurityPolicy(connectOrigins: readonly string[]): string {
  const connect = ["'self'", ...new Set(connectOrigins)].join(" ");
  return [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self'",
    `connect-src ${connect}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

/** Inputs for {@link securityHeaders}. */
export interface SecurityHeaderOptions {
  /** Whether this is a production build (`next build`); adds the CSP and `X-Frame-Options`. */
  production: boolean;
  /** Base URL of the AUREN API (`NEXT_PUBLIC_API_URL`). */
  apiUrl?: string;
  /** Supabase project URL (`NEXT_PUBLIC_SUPABASE_URL`). */
  supabaseUrl?: string;
}

/**
 * Lists the headers to send with every admin route.
 *
 * The admin is private, so every response also asks search engines not to index it.
 *
 * @param options - Build mode and the origins the browser may call.
 * @returns Header entries for `next.config.ts`.
 * @example
 * securityHeaders({
 *   production: process.env.NODE_ENV === "production",
 *   apiUrl: process.env.NEXT_PUBLIC_API_URL,
 *   supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
 * });
 */
export function securityHeaders({ production, apiUrl, supabaseUrl }: SecurityHeaderOptions): HeaderEntry[] {
  const headers: HeaderEntry[] = [
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: PERMISSIONS_POLICY },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
    { key: "X-Robots-Tag", value: "noindex, nofollow" },
  ];
  if (production) {
    const connectOrigins = [originOf(apiUrl), originOf(supabaseUrl)].filter(
      (origin): origin is string => origin !== null,
    );
    headers.push(
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Content-Security-Policy", value: contentSecurityPolicy(connectOrigins) },
    );
  }
  return headers;
}
