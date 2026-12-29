"use client";

/**
 * @file product-dialog.tsx
 * @description Create/edit dialog for a product on a look (suiss/ui Dialog): code, title,
 * category, USD price, colour name and swatches, tag side, sizes (toggles for the category's
 * sizes), copy blocks, publication, and the hotspot (placed on the whole look, with the
 * quick-view region outlined) with crop zoom and a live crop preview. Wide screens show it in three columns so it needs little or no scrolling.
 * Validates before submitting and shows the API's message if the save is rejected.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-29
 * @module admin/editor
 */

import { type FormEvent, useState } from "react";

import { CropPreview } from "@/components/admin/crop-preview";
import { HotspotPicker } from "@/components/admin/hotspot-picker";
import { useMoney } from "@/components/admin/money-provider";
import { SizesField } from "@/components/admin/size-toggles";
import { SwatchEditor } from "@/components/admin/swatch-editor";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type { Category, Product, SizeGuide } from "@/lib/api/types";
import { useAdminApi } from "@/lib/api/use-admin-api";
import { clamp01 } from "@/lib/geometry";
import { notifyError, notifySuccess } from "@/lib/notify";
import { categorySizes, describeFootwearSize, sizesAfterCategoryChange } from "@/lib/sizes";
import {
  clearErrors,
  CROP_ZOOM_MAX,
  CROP_ZOOM_MIN,
  type FieldErrors,
  parseDecimal,
  parseSizes,
  type ProductForm,
  validateProductForm,
} from "@/lib/validation";

/** What the dialog is editing: a new product on a look, or an existing product. */
export type ProductDialogTarget = { mode: "create"; lookId: string; initial: ProductForm } | { mode: "edit"; product: Product; initial: ProductForm };

type Errors = FieldErrors<keyof ProductForm>;

const SIZE_HINT = "Click a size to turn it on or off.";

function TextField({
  id,
  label,
  value,
  error,
  onChange,
  placeholder,
  inputMode,
  description,
}: {
  id: string;
  label: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
  placeholder?: string;
  inputMode?: "decimal" | "text";
  description?: string;
}) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        value={value}
        placeholder={placeholder}
        inputMode={inputMode}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={Boolean(error) || undefined}
      />
      {error ? <FieldError>{error}</FieldError> : description ? <FieldDescription>{description}</FieldDescription> : null}
    </Field>
  );
}

function TextAreaField({
  id,
  label,
  value,
  error,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
}) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Textarea id={id} rows={4} value={value} onChange={(event) => onChange(event.target.value)} aria-invalid={Boolean(error) || undefined} />
      <FieldError>{error}</FieldError>
    </Field>
  );
}

/**
 * The product dialog. Mount it with a `key` per target so the form state starts fresh.
 * @param props - `target` (null keeps it closed), `sizeGuide` (the sizes of each category),
 *   `imageUrl` (the look image for the crop preview), `onClose`, and `onSaved(product)` (called with the API's stored product).
 * @returns The dialog.
 */
export function ProductDialog({
  target,
  sizeGuide,
  imageUrl,
  onClose,
  onSaved,
}: {
  target: ProductDialogTarget | null;
  sizeGuide: SizeGuide;
  imageUrl: string;
  onClose: () => void;
  onSaved: (product: Product) => void;
}) {
  const api = useAdminApi();
  const money = useMoney();
  const [form, setForm] = useState<ProductForm | null>(target?.initial ?? null);
  const [errors, setErrors] = useState<Errors>({});
  const [pending, setPending] = useState(false);

  if (!target || !form) return null;
  const current = form;

  function set<K extends keyof ProductForm>(key: K, value: ProductForm[K]) {
    setForm((previous) => (previous ? { ...previous, [key]: value } : previous));
    setErrors((previous) => clearErrors(previous, [key]));
  }

  function changeCategory(category: Category) {
    const sizes = sizesAfterCategoryChange(parseSizes(current.sizes), category, categorySizes(sizeGuide, category));
    setForm({ ...current, category, sizes: sizes.join(", ") });
    setErrors((previous) => clearErrors(previous, ["category", "sizes"]));
  }

  /** The other size systems, shown when pointing at a shoe size. */
  function describeSize(size: string): string | undefined {
    const row = current.category === "footwear" ? sizeGuide.footwear.find((entry) => entry.eu === size) : undefined;
    return row && describeFootwearSize(row);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!target) return;
    const result = validateProductForm(current);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    setPending(true);
    try {
      const saved =
        target.mode === "create"
          ? await api.createProduct(target.lookId, result.value)
          : await api.updateProduct(target.product.id, result.value);
      notifySuccess("Product saved", `${saved.code} ${saved.title}`);
      onSaved(saved);
    } catch (error) {
      notifyError("Could not save the product", error);
    } finally {
      setPending(false);
    }
  }

  const previewX = clamp01(parseDecimal(current.hotspot_x) ?? 0.5);
  const previewY = clamp01(parseDecimal(current.hotspot_y) ?? 0.5);
  const title = target.mode === "create" ? "Add product" : `Edit ${target.product.code} ${target.product.title}`;

  return (
    <Dialog open onOpenChange={(open) => !open && !pending && onClose()}>
      {/* Three columns from 1280 px (details · swatches and copy · hotspot), two from 768 px, one on phones. */}
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-[min(76rem,calc(100%-2rem))]">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            Prices are in USD; the storefront converts them. Click the look to place the hotspot: the quick-view and bag
            thumbnails are close-ups cut from the look around it.
          </DialogDescription>
        </DialogHeader>
        <form
          id="product-form"
          onSubmit={onSubmit}
          noValidate
          className="grid grid-cols-1 gap-x-8 gap-y-6 md:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_22rem]"
        >
          <FieldGroup className="gap-5">
            <div className="grid gap-4 sm:grid-cols-[120px_minmax(0,1fr)]">
              <TextField id="product-code" label="Code" placeholder="AK 07" value={current.code} error={errors.code} onChange={(value) => set("code", value)} />
              <TextField id="product-title" label="Title" placeholder="Tech Trench" value={current.title} error={errors.title} onChange={(value) => set("title", value)} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField id="product-price" label="Price (USD)" inputMode="decimal" placeholder="1240.00" value={current.price} error={errors.price} description={money.hint(current.price)} onChange={(value) => set("price", value)} />
              <Field>
                <FieldLabel htmlFor="product-tag-side">Tag side</FieldLabel>
                <NativeSelect
                  id="product-tag-side"
                  className="w-full"
                  value={current.tag_side}
                  onChange={(event) => set("tag_side", event.target.value === "right" ? "right" : "left")}
                >
                  <NativeSelectOption value="left">Left of the dot</NativeSelectOption>
                  <NativeSelectOption value="right">Right of the dot</NativeSelectOption>
                </NativeSelect>
                <FieldDescription>Flips at screen edges.</FieldDescription>
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="product-category">Category</FieldLabel>
                <NativeSelect
                  id="product-category"
                  className="w-full"
                  value={current.category}
                  onChange={(event) => {
                    const chosen = sizeGuide.categories.find((entry) => entry.key === event.target.value);
                    if (chosen) changeCategory(chosen.key);
                  }}
                >
                  {sizeGuide.categories.map((category) => (
                    <NativeSelectOption key={category.key} value={category.key}>
                      {category.label}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </Field>
              <TextField id="product-colour" label="Colour name" placeholder="Carbon" value={current.colour_name} error={errors.colour_name} onChange={(value) => set("colour_name", value)} />
            </div>
            <SizesField
              // Another category offers other sizes, so the toggles start over with it.
              key={current.category}
              id="product-sizes"
              label={current.category === "footwear" ? "Sizes (EU)" : "Sizes"}
              sizes={parseSizes(current.sizes)}
              onChange={(sizes) => set("sizes", sizes.join(", "))}
              offered={categorySizes(sizeGuide, current.category)}
              describeSize={describeSize}
              error={errors.sizes}
              hint={
                current.category === "footwear"
                  ? `${SIZE_HINT} Shoppers also see UK, US and foot length.`
                  : SIZE_HINT
              }
            />
            <Field orientation="horizontal">
              <Switch id="product-published" checked={current.is_published} onCheckedChange={(checked) => set("is_published", checked)} />
              <FieldLabel htmlFor="product-published">Published (shown on the storefront)</FieldLabel>
            </Field>
          </FieldGroup>

          <FieldGroup className="gap-5 md:col-start-1 xl:col-start-2 xl:row-start-1">
            <Field>
              <FieldLabel id="product-swatches-label">Swatches</FieldLabel>
              <SwatchEditor value={current.swatches} onChange={(value) => set("swatches", value)} labelledBy="product-swatches-label" />
              <FieldError>{errors.swatches}</FieldError>
            </Field>
            <TextAreaField id="product-description" label="Description" value={current.description} error={errors.description} onChange={(value) => set("description", value)} />
            <TextAreaField id="product-composition" label="Composition" value={current.composition} error={errors.composition} onChange={(value) => set("composition", value)} />
            <TextAreaField id="product-fit-care" label="Fit & care" value={current.fit_care} error={errors.fit_care} onChange={(value) => set("fit_care", value)} />
          </FieldGroup>

          <div className="flex flex-col gap-5 md:col-start-2 md:row-span-2 md:row-start-1 xl:col-start-3 xl:row-span-1">
            {/* min-w-0: a fieldset does not shrink below its content by default. */}
            <FieldSet className="min-w-0 gap-3">
              <FieldLegend variant="label">Hotspot</FieldLegend>
              {/* items-start: the picker keeps its own aspect-ratio height beside the taller thumbnails. */}
              <div className="flex items-start gap-4">
                <HotspotPicker
                  src={imageUrl}
                  x={previewX}
                  y={previewY}
                  zoom={current.crop_zoom}
                  onChange={(point) => {
                    set("hotspot_x", point.x.toFixed(4));
                    set("hotspot_y", point.y.toFixed(4));
                  }}
                  // At most 300 px tall, less on short screens so the dialog still fits them.
                  className="max-h-[clamp(255px,calc(100dvh-440px),300px)] min-w-0 flex-1"
                />
                <div className="w-24 shrink-0">
                  <CropPreview src={imageUrl} x={previewX} y={previewY} zoom={current.crop_zoom} stacked />
                </div>
              </div>
              <FieldDescription>Blue frame: the part of the look the quick view shows.</FieldDescription>
            </FieldSet>
            <Field>
              <FieldLabel id="product-zoom-label">Crop zoom · {current.crop_zoom.toFixed(1)}×</FieldLabel>
              <Slider
                min={CROP_ZOOM_MIN}
                max={CROP_ZOOM_MAX}
                step={0.1}
                value={current.crop_zoom}
                onValueChange={(value) => set("crop_zoom", Array.isArray(value) ? value[0] : value)}
                aria-labelledby="product-zoom-label"
              />
              <FieldError>{errors.crop_zoom}</FieldError>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <TextField id="product-hotspot-x" label="Hotspot x (0–1)" inputMode="decimal" value={current.hotspot_x} error={errors.hotspot_x} onChange={(value) => set("hotspot_x", value)} />
              <TextField id="product-hotspot-y" label="Hotspot y (0–1)" inputMode="decimal" value={current.hotspot_y} error={errors.hotspot_y} onChange={(value) => set("hotspot_y", value)} />
            </div>
          </div>
        </form>
        <DialogFooter>
          <DialogClose render={<Button variant="secondary" disabled={pending} />}>Cancel</DialogClose>
          <Button type="submit" form="product-form" disabled={pending}>
            {pending ? "Saving…" : target.mode === "create" ? "Add product" : "Save product"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
