/**
 * @file page.tsx
 * @description Sign-in page. Signed-in visitors never see it: the proxy redirects them.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-25
 * @module admin/app/login
 */

import type { Metadata } from "next";
import { Suspense } from "react";

import { LoginForm } from "@/components/admin/login-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "Sign in" };

/**
 * Renders the sign-in card.
 * @returns The page.
 */
export default function LoginPage() {
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-10">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <p className="text-[13.5px] font-semibold tracking-tight">AUREN</p>
          <CardTitle className="text-xl">Sign in to the admin</CardTitle>
          <CardDescription>Use the email and password of an AUREN admin account.</CardDescription>
        </CardHeader>
        <CardContent>
          {/* The form reads ?next= (request data), so it renders inside a Suspense boundary. */}
          <Suspense fallback={<div className="h-[244px]" aria-hidden="true" />}>
            <LoginForm />
          </Suspense>
        </CardContent>
      </Card>
    </main>
  );
}
