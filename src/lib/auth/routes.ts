/**
 * @file routes.ts
 * @description Pure routing rules for authentication: which redirect (if any) a request needs
 * given the visitor's session, and a guard against open redirects in `?next=`. The proxy uses
 * these for optimistic navigation checks; the API remains the authority for every write.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-25
 * @module admin/auth
 */

export const LOGIN_PATH = "/login";
export const NOT_AUTHORISED_PATH = "/not-authorised";
export const HOME_PATH = "/";

/** What the proxy knows about the visitor from the verified session claims. */
export interface Access {
  signedIn: boolean;
  isAdmin: boolean;
}

/**
 * Reads the admin flag from JWT claims. Only `app_metadata` counts: it is writable solely with
 * the service role, whereas `user_metadata` is user-editable and must never grant access.
 * @param claims - Verified JWT claims, or null when signed out.
 * @returns The visitor's access.
 */
export function accessFromClaims(claims: Record<string, unknown> | null | undefined): Access {
  if (!claims) return { signedIn: false, isAdmin: false };
  const appMetadata = claims.app_metadata;
  const role =
    appMetadata && typeof appMetadata === "object" ? (appMetadata as Record<string, unknown>).role : undefined;
  return { signedIn: true, isAdmin: role === "admin" };
}

/**
 * Returns a same-origin path from an untrusted `next` value, or the home path.
 * @param value - Raw query value.
 * @returns A path starting with a single `/`.
 * @example
 * safeNextPath("/looks"); // "/looks"
 * safeNextPath("//evil.example"); // "/"
 */
export function safeNextPath(value: string | null | undefined): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return HOME_PATH;
  if (value === LOGIN_PATH || value.startsWith(`${LOGIN_PATH}?`)) return HOME_PATH;
  return value;
}

/**
 * Decides where a request should go.
 * @param pathname - Requested path.
 * @param search - Requested query string including `?` (kept in `next` for the login redirect).
 * @param access - The visitor's access.
 * @returns A path to redirect to, or null to let the request through.
 */
export function redirectFor(pathname: string, search: string, access: Access): string | null {
  if (pathname === LOGIN_PATH) {
    if (!access.signedIn) return null;
    return access.isAdmin ? HOME_PATH : NOT_AUTHORISED_PATH;
  }
  if (!access.signedIn) {
    const next = `${pathname}${search}`;
    return next === HOME_PATH ? LOGIN_PATH : `${LOGIN_PATH}?next=${encodeURIComponent(next)}`;
  }
  if (pathname === NOT_AUTHORISED_PATH) return access.isAdmin ? HOME_PATH : null;
  return access.isAdmin ? null : NOT_AUTHORISED_PATH;
}
