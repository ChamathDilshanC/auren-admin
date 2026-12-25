/**
 * @file page.tsx
 * @description Look editor route. The look id is runtime data under Cache Components, so it is
 * read inside a Suspense boundary and the static shell shows the loading state.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-25
 * @module admin/app/looks
 */

import type { Metadata } from "next";
import { Suspense } from "react";

import { LookEditor } from "@/components/admin/look-editor";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Edit look" };

/**
 * Renders the editor for one look.
 * @param props - Route params (a promise of `{ id }`).
 * @returns The page.
 */
export default function LookPage({ params }: PageProps<"/looks/[id]">) {
  return (
    <Suspense fallback={<Skeleton className="h-[70dvh] w-full rounded-xl" />}>
      {params.then(({ id }) => (
        <LookEditor lookId={id} />
      ))}
    </Suspense>
  );
}
