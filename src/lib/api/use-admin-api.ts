/**
 * @file use-admin-api.ts
 * @description React hook that binds the admin API client to the browser Supabase session and
 * the router: 401 sends the user to sign in again, 403 to the "not authorised" page.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-25
 * @module admin/api
 */

import { useRouter } from "next/navigation";
import { useMemo } from "react";

import { LOGIN_PATH, NOT_AUTHORISED_PATH } from "@/lib/auth/routes";
import { apiBaseUrl } from "@/lib/env";
import { getAccessToken } from "@/lib/supabase/client";

import { type AdminApi, createAdminApi } from "./client";

/**
 * Returns the admin API client for the signed-in user.
 * @returns A stable client instance.
 */
export function useAdminApi(): AdminApi {
  const router = useRouter();
  return useMemo(
    () =>
      createAdminApi({
        baseUrl: apiBaseUrl,
        getToken: getAccessToken,
        onAuthError: (status) => {
          if (status === 403) {
            router.replace(NOT_AUTHORISED_PATH);
            return;
          }
          const next = `${window.location.pathname}${window.location.search}`;
          router.replace(`${LOGIN_PATH}?next=${encodeURIComponent(next)}`);
        },
      }),
    [router],
  );
}
