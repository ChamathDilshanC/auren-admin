"use client";

/**
 * @file look-editor.tsx
 * @description The look editor: the image canvas (subject box and hotspots) beside tabs for
 * the look's products and details. Hotspot moves and product changes save immediately; detail
 * edits (including a drawn box) are a draft saved with "Save look". Leaving with unsaved
 * details asks for confirmation. A new product starts with a suggested code (the look's code,
 * or the next number in the store) and the look's sizes.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-28
 * @module admin/editor
 */

import { ExternalLink } from "lucide-react";
import Link from "next/link";
import { type FormEvent, useEffect, useState } from "react";

import { ConfirmDelete } from "@/components/admin/confirm-delete";
import { type CanvasHotspot, type CanvasMode, LookCanvas } from "@/components/admin/look-canvas";
import { LookDetailsForm } from "@/components/admin/look-details-form";
import { LoadError, PageHeader } from "@/components/admin/page-header";
import { ProductDialog, type ProductDialogTarget } from "@/components/admin/product-dialog";
import { ProductsPanel } from "@/components/admin/products-panel";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ApiError, describeError } from "@/lib/api/client";
import type { Look, Product, SizeGuide } from "@/lib/api/types";
import { useAdminApi } from "@/lib/api/use-admin-api";
import { storefrontUrl } from "@/lib/env";
import { collabName } from "@/lib/format";
import { type Box, boxCentre, type Point } from "@/lib/geometry";
import { notifyError, notifySuccess } from "@/lib/notify";
import { moveItem, positionChanges } from "@/lib/order";
import { suggestProductCode } from "@/lib/product-code";
import { parseSizeRange } from "@/lib/sizes";
import { useResource } from "@/lib/use-resource";
import {
  clearErrors,
  type FieldErrors,
  type LookForm,
  lookToForm,
  parseDecimal,
  type ProductForm,
  productToForm,
  validateLookForm,
} from "@/lib/validation";

/** Crop zoom given to new products (the API default). */
const DEFAULT_CROP_ZOOM = 2.6;

type Tab = "products" | "details";

function savedBox(look: Look): Box {
  return { x0: look.box_x0, y0: look.box_y0, x1: look.box_x1, y1: look.box_y1 };
}

/** The draft box when all four values parse into a valid box; null otherwise. */
function draftBox(form: LookForm): Box | null {
  const [x0, y0, x1, y1] = [form.box_x0, form.box_y0, form.box_x1, form.box_y1].map(parseDecimal);
  if (x0 === null || y0 === null || x1 === null || y1 === null) return null;
  if (x1 > 1 || y1 > 1 || x0 >= x1 || y0 >= y1) return null;
  return { x0, y0, x1, y1 };
}

function sameForm(a: LookForm, b: LookForm): boolean {
  return (Object.keys(a) as (keyof LookForm)[]).every((key) => a[key] === b[key]);
}

/** Sizes given to a new product when its look has no size range. */
const DEFAULT_SIZES = ["S", "M", "L", "XL"];

/**
 * The form for a new product.
 * @param at - Where its hotspot starts.
 * @param code - The suggested code (see `suggestProductCode`).
 * @param sizeRange - The look's size range, which the product's sizes start from.
 * @returns The form state.
 */
function newProductForm(at: Point, code: string, sizeRange: string): ProductForm {
  const sizes = parseSizeRange(sizeRange);
  return {
    code,
    title: "",
    // The most common garment that shares the look's letter sizes; the admin picks the real one.
    category: "tops",
    price: "",
    colour_name: "",
    // Tags point away from the body: a dot right of centre gets its tag on the right.
    tag_side: at.x > 0.5 ? "right" : "left",
    swatches: [],
    crop_zoom: DEFAULT_CROP_ZOOM,
    hotspot_x: at.x.toFixed(4),
    hotspot_y: at.y.toFixed(4),
    sizes: (sizes.length > 0 ? sizes : DEFAULT_SIZES).join(", "),
    description: "",
    composition: "",
    fit_care: "",
    is_published: true,
  };
}

function EditorSkeleton() {
  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <Skeleton className="aspect-[3/4] w-full rounded-xl" />
      <div className="flex flex-col gap-3">
        <Skeleton className="h-9 w-56" />
        {Array.from({ length: 5 }, (_, index) => (
          <Skeleton key={index} className="h-16 w-full" />
        ))}
      </div>
    </div>
  );
}

/**
 * Loads a look and renders its editor.
 * @param props - `lookId`: the look's UUID from the route.
 * @returns The editor, a loading state, or a not-found/error state.
 */
export function LookEditor({ lookId }: { lookId: string }) {
  const api = useAdminApi();
  const look = useResource(`look:${lookId}`, async () => {
    // The product dialog cannot offer sizes without the guide, so the two load together.
    const [stored, sizeGuide] = await Promise.all([api.getLook(lookId), api.sizeGuide()]);
    return { stored, sizeGuide };
  });

  const breadcrumb = (
    <Link href="/looks" className="hover:text-foreground">
      Looks
    </Link>
  );

  if (look.error && !look.data) {
    const notFound = look.error instanceof ApiError && (look.error.status === 404 || look.error.status === 422);
    return (
      <>
        <PageHeader breadcrumb={breadcrumb} title={notFound ? "Look not found" : "Look"} />
        {notFound ? (
          <Card>
            <CardContent className="text-sm text-muted-foreground">
              This look does not exist or was deleted.{" "}
              <Link href="/looks" className="font-medium text-foreground underline underline-offset-4">
                Back to looks
              </Link>
            </CardContent>
          </Card>
        ) : (
          <LoadError message={describeError(look.error)} onRetry={look.reload} />
        )}
      </>
    );
  }
  if (!look.data) {
    return (
      <>
        <PageHeader breadcrumb={breadcrumb} title={<Skeleton className="h-8 w-64" />} />
        <EditorSkeleton />
      </>
    );
  }
  return <LookWorkspace key={look.data.stored.id} initial={look.data.stored} sizeGuide={look.data.sizeGuide} />;
}

function LookWorkspace({ initial, sizeGuide }: { initial: Look; sizeGuide: SizeGuide }) {
  const api = useAdminApi();
  // Every look's product codes, so a new look's first product gets the next number in the store.
  const store = useResource("looks", () => api.listLooks());
  const [saved, setSaved] = useState<Look>(initial);
  const [draft, setDraft] = useState<LookForm>(() => lookToForm(initial));
  const [errors, setErrors] = useState<FieldErrors<keyof LookForm>>({});
  const [saving, setSaving] = useState(false);
  const [products, setProducts] = useState<Product[]>(initial.products);
  const [selectedId, setSelectedId] = useState<string | null>(initial.products[0]?.id ?? null);
  const [mode, setMode] = useState<CanvasMode>("hotspots");
  const [tab, setTab] = useState<Tab>("products");
  const [dialog, setDialog] = useState<{ key: number; target: ProductDialogTarget } | null>(null);
  const [toDelete, setToDelete] = useState<Product | null>(null);
  const [ordering, setOrdering] = useState(false);

  const dirty = !sameForm(draft, lookToForm(saved));
  const name = collabName(saved);

  useEffect(() => {
    if (!dirty) return;
    // Ask before a reload or tab close would discard unsaved details.
    const onBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const imageUrl = /^https?:\/\/\S+$/.test(draft.image_url.trim()) ? draft.image_url.trim() : saved.image_url;
  const canvasBox = draftBox(draft) ?? savedBox(saved);
  const hotspots: CanvasHotspot[] = products.map((product) => ({
    id: product.id,
    label: product.code,
    name: `${product.code} ${product.title}`,
    x: product.hotspot_x,
    y: product.hotspot_y,
    tagSide: product.tag_side,
    published: product.is_published,
  }));

  function updateDraft(patch: Partial<LookForm>) {
    setDraft((current) => ({ ...current, ...patch }));
    setErrors((current) => clearErrors(current, Object.keys(patch) as (keyof LookForm)[]));
  }

  async function saveDetails(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    const result = validateLookForm(draft);
    if (!result.ok) {
      setErrors(result.errors);
      setTab("details");
      return;
    }
    setSaving(true);
    try {
      const updated = await api.updateLook(saved.id, result.value);
      setSaved(updated);
      setDraft(lookToForm(updated));
      setErrors({});
      notifySuccess("Look saved", collabName(updated));
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        setErrors({ slug: error.message });
        setTab("details");
      }
      notifyError("Could not save the look", error);
    } finally {
      setSaving(false);
    }
  }

  function resetDetails() {
    setDraft(lookToForm(saved));
    setErrors({});
  }

  function selectProduct(id: string) {
    setSelectedId(id);
    setMode("hotspots");
  }

  async function moveHotspot(id: string, point: Point) {
    const before = products.find((product) => product.id === id);
    if (!before) return;
    const replace = (next: Product) => setProducts((list) => list.map((product) => (product.id === id ? next : product)));
    replace({ ...before, hotspot_x: point.x, hotspot_y: point.y });
    try {
      replace(await api.updateProduct(id, { hotspot_x: point.x, hotspot_y: point.y }));
      notifySuccess("Hotspot saved", `${before.code} ${before.title}`);
    } catch (error) {
      replace(before);
      notifyError("Could not move the hotspot", error);
    }
  }

  async function moveProduct(index: number, offset: -1 | 1) {
    const previous = products;
    const reordered = moveItem(previous, index, index + offset);
    if (reordered === previous) return;
    const changes = positionChanges(reordered);
    setProducts(reordered.map((product, position) => ({ ...product, sort_order: position })));
    setOrdering(true);
    try {
      const results = await Promise.all(changes.map((change) => api.updateProduct(change.id, { sort_order: change.sort_order })));
      const byId = new Map(results.map((product) => [product.id, product]));
      setProducts((list) => list.map((product) => byId.get(product.id) ?? product));
    } catch (error) {
      notifyError("Could not reorder the products", error);
      // Some updates may have landed: show the stored order rather than guessing.
      try {
        setProducts((await api.getLook(saved.id)).products);
      } catch {
        setProducts(previous);
      }
    } finally {
      setOrdering(false);
    }
  }

  function openAdd() {
    // This look's products come from local state (it has the latest saves); the other looks'
    // from the store list. If that list has not loaded, the number starts from this look alone.
    const storeCodes = (store.data ?? [])
      .filter((other) => other.id !== saved.id)
      .flatMap((other) => other.products.map((product) => product.code));
    const code = suggestProductCode({
      primary: saved.collab_primary,
      partner: saved.collab_partner,
      lookCodes: products.map((product) => product.code),
      storeCodes,
    });
    const initialForm = newProductForm(boxCentre(savedBox(saved)), code, saved.size_range);
    setDialog({ key: Date.now(), target: { mode: "create", lookId: saved.id, initial: initialForm } });
  }

  function openEdit(product: Product) {
    setDialog({ key: Date.now(), target: { mode: "edit", product, initial: productToForm(product) } });
  }

  function onProductSaved(product: Product) {
    setProducts((list) =>
      list.some((item) => item.id === product.id)
        ? list.map((item) => (item.id === product.id ? product : item))
        : [...list, product],
    );
    setSelectedId(product.id);
    setDialog(null);
  }

  async function deleteProduct(product: Product) {
    try {
      await api.deleteProduct(product.id);
      setProducts((list) => list.filter((item) => item.id !== product.id));
      if (selectedId === product.id) setSelectedId(null);
      notifySuccess("Product deleted", `${product.code} ${product.title}`);
    } catch (error) {
      notifyError("Could not delete the product", error);
      throw error;
    }
  }

  return (
    <>
      <PageHeader
        breadcrumb={
          <span>
            <Link href="/looks" className="hover:text-foreground">
              Looks
            </Link>{" "}
            / {name}
          </span>
        }
        title={name}
        description={`${saved.season} · /${saved.slug}`}
        actions={
          <>
            <Badge variant={saved.is_published ? "default" : "outline"}>{saved.is_published ? "Published" : "Hidden"}</Badge>
            <a href={storefrontUrl()} target="_blank" rel="noreferrer" className={buttonVariants({ variant: "outline", size: "sm" })}>
              <ExternalLink aria-hidden="true" />
              View storefront
            </a>
          </>
        }
      />

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <section aria-label="Look image" className="flex flex-col gap-4 lg:sticky lg:top-6">
          <LookCanvas
            imageUrl={imageUrl}
            box={canvasBox}
            hotspots={hotspots}
            selectedId={selectedId}
            mode={mode}
            onModeChange={setMode}
            onSelect={selectProduct}
            onMoveHotspot={(id, point) => void moveHotspot(id, point)}
            onDrawBox={(box) =>
              updateDraft({
                box_x0: box.x0.toFixed(4),
                box_y0: box.y0.toFixed(4),
                box_x1: box.x1.toFixed(4),
                box_y1: box.y1.toFixed(4),
              })
            }
          />
          {dirty ? (
            <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3 text-sm">
              <span>Unsaved changes to the look details.</span>
              <span className="flex gap-2">
                <Button size="sm" variant="secondary" disabled={saving} onClick={resetDetails}>
                  Reset
                </Button>
                <Button size="sm" disabled={saving} onClick={() => void saveDetails()}>
                  {saving ? "Saving…" : "Save look"}
                </Button>
              </span>
            </div>
          ) : null}
        </section>

        <section aria-label="Look settings">
          <Tabs value={tab} onValueChange={(value) => setTab(value === "details" ? "details" : "products")}>
            <TabsList>
              <TabsTrigger value="products">Products ({products.length})</TabsTrigger>
              <TabsTrigger value="details">Details</TabsTrigger>
            </TabsList>
            <TabsContent value="products" className="pt-4">
              <ProductsPanel
                products={products}
                selectedId={selectedId}
                busy={ordering}
                onSelect={selectProduct}
                onAdd={openAdd}
                onEdit={openEdit}
                onDelete={setToDelete}
                onMove={(index, offset) => void moveProduct(index, offset)}
              />
            </TabsContent>
            <TabsContent value="details" className="pt-4">
              <form onSubmit={saveDetails} noValidate className="flex flex-col gap-6">
                <LookDetailsForm form={draft} errors={errors} onChange={updateDraft} />
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="secondary" disabled={!dirty || saving} onClick={resetDetails}>
                    Reset
                  </Button>
                  <Button type="submit" disabled={!dirty || saving}>
                    {saving ? "Saving…" : "Save look"}
                  </Button>
                </div>
              </form>
            </TabsContent>
          </Tabs>
        </section>
      </div>

      {dialog ? (
        <ProductDialog
          key={dialog.key}
          target={dialog.target}
          sizeGuide={sizeGuide}
          imageUrl={imageUrl}
          onClose={() => setDialog(null)}
          onSaved={onProductSaved}
        />
      ) : null}
      <ConfirmDelete
        open={toDelete !== null}
        onOpenChange={(open) => !open && setToDelete(null)}
        title={toDelete ? `Delete ${toDelete.code} ${toDelete.title}?` : "Delete product?"}
        description="The product and its hotspot are removed from this look. It cannot be undone."
        onConfirm={() => (toDelete ? deleteProduct(toDelete) : Promise.resolve())}
      />
    </>
  );
}
