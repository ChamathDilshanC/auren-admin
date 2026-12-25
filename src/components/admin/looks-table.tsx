"use client";

/**
 * @file looks-table.tsx
 * @description The looks list: storefront order with move up/down, thumbnail, collaboration,
 * season, product count, a publish switch, edit and delete (with confirmation). Publish and
 * order changes apply optimistically and roll back if the API rejects them.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-25
 * @module admin/looks
 */

import { ArrowDown, ArrowUp, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { ConfirmDelete } from "@/components/admin/confirm-delete";
import { CreateLookDialog } from "@/components/admin/create-look-dialog";
import { LookThumb } from "@/components/admin/look-thumb";
import { LoadError, PageHeader } from "@/components/admin/page-header";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { describeError } from "@/lib/api/client";
import type { Look } from "@/lib/api/types";
import { useAdminApi } from "@/lib/api/use-admin-api";
import { collabName, countLabel } from "@/lib/format";
import { moveItem } from "@/lib/order";
import { notifyError, notifySuccess } from "@/lib/notify";
import { useResource } from "@/lib/use-resource";
import { cn } from "@/lib/utils";

/**
 * The looks page body.
 * @returns The list.
 */
export function LooksTable() {
  const api = useAdminApi();
  const looks = useResource("looks", () => api.listLooks());
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<Look | null>(null);

  async function togglePublished(look: Look, published: boolean) {
    looks.setData((list) => list?.map((item) => (item.id === look.id ? { ...item, is_published: published } : item)));
    setBusyId(look.id);
    try {
      await api.updateLook(look.id, { is_published: published });
      notifySuccess(published ? "Look published" : "Look hidden", collabName(look));
    } catch (error) {
      looks.setData((list) => list?.map((item) => (item.id === look.id ? { ...item, is_published: !published } : item)));
      notifyError("Could not change publication", error);
    } finally {
      setBusyId(null);
    }
  }

  async function move(index: number, offset: -1 | 1) {
    const current = looks.data;
    if (!current) return;
    const reordered = moveItem(current, index, index + offset);
    if (reordered === current) return;
    looks.setData(() => reordered);
    setBusyId(current[index].id);
    try {
      const saved = await api.reorderLooks(reordered.map((look) => look.id));
      looks.setData(() => saved);
    } catch (error) {
      looks.setData(() => current);
      notifyError("Could not reorder the looks", error);
    } finally {
      setBusyId(null);
    }
  }

  async function remove(look: Look) {
    try {
      await api.deleteLook(look.id);
      looks.setData((list) => list?.filter((item) => item.id !== look.id));
      notifySuccess("Look deleted", collabName(look));
    } catch (error) {
      notifyError("Could not delete the look", error);
      throw error;
    }
  }

  return (
    <>
      <PageHeader
        title="Looks"
        description="Each look is one storefront slide. The order here is the slide order."
        actions={<CreateLookDialog />}
      />
      {looks.error && !looks.data ? (
        <LoadError message={describeError(looks.error)} onRetry={looks.reload} />
      ) : (
        <Card className="py-0">
          {/* Phones: tighter cells, and the look column takes the remaining width and truncates. */}
          <Table className="max-sm:[&_td]:px-2 max-sm:[&_th]:px-2">
            <TableHeader>
              <TableRow>
                <TableHead className="w-24 max-sm:w-auto">Order</TableHead>
                <TableHead>Look</TableHead>
                <TableHead className="hidden sm:table-cell">Season</TableHead>
                <TableHead className="hidden lg:table-cell">Products</TableHead>
                <TableHead>Published</TableHead>
                <TableHead className="text-end">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {!looks.data
                ? Array.from({ length: 4 }, (_, index) => (
                    <TableRow key={index}>
                      <TableCell colSpan={6}>
                        <Skeleton className="h-14 w-full" />
                      </TableCell>
                    </TableRow>
                  ))
                : null}
              {looks.data?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-sm text-muted-foreground">
                    No looks yet. Use “New look” to add the first slide.
                  </TableCell>
                </TableRow>
              ) : null}
              {looks.data?.map((look, index, list) => {
                const name = collabName(look);
                return (
                  <TableRow key={look.id}>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <span className="w-6 text-xs text-muted-foreground tabular-nums max-sm:hidden">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          aria-label={`Move ${name} up`}
                          disabled={index === 0 || busyId !== null}
                          onClick={() => void move(index, -1)}
                        >
                          <ArrowUp aria-hidden="true" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          aria-label={`Move ${name} down`}
                          disabled={index === list.length - 1 || busyId !== null}
                          onClick={() => void move(index, 1)}
                        >
                          <ArrowDown aria-hidden="true" />
                        </Button>
                      </div>
                    </TableCell>
                    <TableCell className="max-sm:w-full max-sm:max-w-0">
                      <Link
                        href={`/looks/${look.id}`}
                        className="flex items-center gap-3 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                      >
                        <LookThumb src={look.image_url} alt="" />
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{name}</span>
                          <span className="block truncate text-xs text-muted-foreground">/{look.slug}</span>
                        </span>
                      </Link>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">{look.season}</TableCell>
                    <TableCell className="hidden lg:table-cell">{countLabel(look.products.length, "product")}</TableCell>
                    <TableCell>
                      <Switch
                        size="sm"
                        checked={look.is_published}
                        disabled={busyId === look.id}
                        onCheckedChange={(checked) => void togglePublished(look, checked)}
                        aria-label={`Published: ${name}`}
                      />
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Link
                          href={`/looks/${look.id}`}
                          // Phones open the editor from the look name; the extra button would not fit.
                          className={cn(buttonVariants({ variant: "ghost", size: "icon-sm" }), "max-sm:hidden")}
                          aria-label={`Edit ${name}`}
                        >
                          <Pencil aria-hidden="true" />
                        </Link>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Delete ${name}`}
                          onClick={() => setToDelete(look)}
                        >
                          <Trash2 aria-hidden="true" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      )}
      <ConfirmDelete
        open={toDelete !== null}
        onOpenChange={(open) => !open && setToDelete(null)}
        title={toDelete ? `Delete ${collabName(toDelete)}?` : "Delete look?"}
        description={
          toDelete
            ? `This removes the look and its ${countLabel(toDelete.products.length, "product")} from the store. It cannot be undone.`
            : ""
        }
        onConfirm={() => (toDelete ? remove(toDelete) : Promise.resolve())}
      />
    </>
  );
}
