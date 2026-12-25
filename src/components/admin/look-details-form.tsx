"use client";

/**
 * @file look-details-form.tsx
 * @description Controlled form for a look's details: collaboration names, season, slug, image
 * (URL or upload, natural size), size range, subject box (numeric fine-tuning of what is drawn
 * on the canvas) and publication. State lives in the editor so the canvas can preview it.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-25
 * @module admin/editor
 */

import { ImageField, type ImageSize } from "@/components/admin/image-field";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import type { FieldErrors, LookForm } from "@/lib/validation";

type Errors = FieldErrors<keyof LookForm>;

function Text({
  id,
  label,
  value,
  error,
  onChange,
  inputMode,
}: {
  id: keyof LookForm;
  label: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
  inputMode?: "decimal" | "numeric";
}) {
  const inputId = `look-${id}`;
  return (
    <Field>
      <FieldLabel htmlFor={inputId}>{label}</FieldLabel>
      <Input
        id={inputId}
        value={value}
        inputMode={inputMode}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={Boolean(error) || undefined}
      />
      <FieldError>{error}</FieldError>
    </Field>
  );
}

/**
 * The look details form.
 * @param props - `form` (draft), `errors`, and `onChange(patch)` to update the draft.
 * @returns The form fields (the editor renders the save controls).
 */
export function LookDetailsForm({
  form,
  errors,
  onChange,
}: {
  form: LookForm;
  errors: Errors;
  onChange: (patch: Partial<LookForm>) => void;
}) {
  const size: ImageSize | null =
    Number(form.image_width) > 0 && Number(form.image_height) > 0
      ? { width: Number(form.image_width), height: Number(form.image_height) }
      : null;

  return (
    <FieldGroup>
      <div className="grid gap-4 sm:grid-cols-2">
        <Text id="collab_primary" label="Collaboration" value={form.collab_primary} error={errors.collab_primary} onChange={(value) => onChange({ collab_primary: value })} />
        <Text id="collab_partner" label="Partner" value={form.collab_partner} error={errors.collab_partner} onChange={(value) => onChange({ collab_partner: value })} />
        <Text id="season" label="Season" value={form.season} error={errors.season} onChange={(value) => onChange({ season: value.toUpperCase() })} />
        <Text id="slug" label="Slug" value={form.slug} error={errors.slug} onChange={(value) => onChange({ slug: value })} />
      </div>

      <ImageField
        value={form.image_url}
        size={size}
        error={errors.image_url}
        onChange={(url, measured) =>
          onChange(measured ? { image_url: url, image_width: String(measured.width), image_height: String(measured.height) } : { image_url: url })
        }
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <Text id="image_width" label="Image width (px)" inputMode="numeric" value={form.image_width} error={errors.image_width} onChange={(value) => onChange({ image_width: value })} />
        <Text id="image_height" label="Image height (px)" inputMode="numeric" value={form.image_height} error={errors.image_height} onChange={(value) => onChange({ image_height: value })} />
        <Text id="size_range" label="Size range" value={form.size_range} error={errors.size_range} onChange={(value) => onChange({ size_range: value })} />
      </div>

      <FieldSet>
        <FieldLegend variant="label">Subject box</FieldLegend>
        <FieldDescription>
          Fractions of the image from the top-left corner. Draw it on the image in “Subject box” mode, then fine-tune here.
        </FieldDescription>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Text id="box_x0" label="Left (x0)" inputMode="decimal" value={form.box_x0} error={errors.box_x0} onChange={(value) => onChange({ box_x0: value })} />
          <Text id="box_y0" label="Top (y0)" inputMode="decimal" value={form.box_y0} error={errors.box_y0} onChange={(value) => onChange({ box_y0: value })} />
          <Text id="box_x1" label="Right (x1)" inputMode="decimal" value={form.box_x1} error={errors.box_x1} onChange={(value) => onChange({ box_x1: value })} />
          <Text id="box_y1" label="Bottom (y1)" inputMode="decimal" value={form.box_y1} error={errors.box_y1} onChange={(value) => onChange({ box_y1: value })} />
        </div>
      </FieldSet>

      <Field orientation="horizontal">
        <Switch id="look-published" checked={form.is_published} onCheckedChange={(checked) => onChange({ is_published: checked })} />
        <FieldLabel htmlFor="look-published">Published (shown on the storefront)</FieldLabel>
      </Field>
    </FieldGroup>
  );
}
