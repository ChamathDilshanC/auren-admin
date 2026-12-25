/**
 * @file page.tsx
 * @description Shown to signed-in accounts without the admin role.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-25
 * @module admin/app/not-authorised
 */

import type { Metadata } from "next";

import { SignOutButton } from "@/components/admin/sign-out-button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "Not authorised" };

/**
 * Explains why access was refused and offers to switch account.
 * @returns The page.
 */
export default function NotAuthorisedPage() {
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-10">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <p className="text-[13.5px] font-semibold tracking-tight">AUREN</p>
          <CardTitle className="text-xl">Not authorised</CardTitle>
          <CardDescription>
            This account is signed in but does not have the admin role. Ask an existing admin to grant
            it, or sign in with a different account.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <SignOutButton variant="default" block>
            Sign in with another account
          </SignOutButton>
        </CardContent>
      </Card>
    </main>
  );
}
