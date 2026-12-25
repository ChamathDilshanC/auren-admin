"use client";

/**
 * @file sign-out-button.tsx
 * @description Signs out of Supabase (clearing the session cookies) and returns to sign-in.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-25
 * @module admin/auth
 */

import { useRouter } from "next/navigation";
import { type ComponentProps, useState } from "react";

import { Button } from "@/components/ui/button";
import { LOGIN_PATH } from "@/lib/auth/routes";
import { notifyError } from "@/lib/notify";
import { getSupabase } from "@/lib/supabase/client";

/**
 * A button that signs the user out.
 * @param props - Button props; `children` defaults to "Sign out".
 * @returns The button.
 */
export function SignOutButton({ children = "Sign out", ...props }: ComponentProps<typeof Button>) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function signOut() {
    setPending(true);
    try {
      const { error } = await getSupabase().auth.signOut();
      if (error) throw error;
      router.replace(LOGIN_PATH);
      router.refresh();
    } catch (error) {
      notifyError("Could not sign out", error);
      setPending(false);
    }
  }

  return (
    <Button variant="ghost" {...props} disabled={pending || props.disabled} onClick={signOut}>
      {children}
    </Button>
  );
}
