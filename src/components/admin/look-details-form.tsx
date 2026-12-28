"use client";

/**
 * @file look-details-form.tsx
 * @description Controlled form for a look's details: collaboration names, season, slug, image
 * (URL or upload, natural size), size range (size toggles), subject box (set from a new image, detected again
 * on request, or fine-tuned after drawing it on the canvas) and publication. State lives in
 * the editor so the canvas can preview it.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-28
 * @module admin/editor
 */

import { ScanSearch } from "lucide-react";
import { useState } from "react";

import { ImageField, type ImageSize } from "@/components/admin/image-field";
import { SizesField } from "@/components/admin/size-toggles";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { detectImageSubject } from "@/lib/image";
import { notifyError, notifySuccess } from "@/lib/notify";
import { formatSizeRange, parseSizeRange, sizeRangeHint } from "@/lib/sizes";
import { boxToForm, type FieldErrors, type LookForm } from "@/lib/validation";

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
  const [detecting, setDetecting] = useState(false);
  const size: ImageSize | null =
    Number(form.image_width) > 0 && Number(form.image_height) > 0
      ? { width: Number(form.image_width), height: Number(form.image_height) }
      : null;
  const imageUrl = form.image_url.trim();

  async function detectBox() {
    setDetecting(true);
    try {
      const subject = await detectImageSubject(imageUrl);
      if (subject) {
        onChange(boxToForm(subject.box));
        notifySuccess("Subject box detected", "Check it on the image, then save the look.");
      } else {
        notifyError("Could not find the subject", new Error("Draw the subject box on the image instead."));
      }
    } finally {
      setDetecting(false);
    }
  }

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
        onChange={(url, measured, subject) =>
          onChange({
            image_url: url,
            ...(measured && { image_width: String(measured.width), image_height: String(measured.height) }),
            ...(subject && boxToForm(subject)),
          })
        }
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Text id="image_width" label="Image width (px)" inputMode="numeric" value={form.image_width} error={errors.image_width} onChange={(value) => onChange({ image_width: value })} />
        <Text id="image_height" label="Image height (px)" inputMode="numeric" value={form.image_height} error={errors.image_height} onChange={(value) => onChange({ image_height: value })} />
      </div>
      <SizesField
        id="look-size-range"
        label="Size range"
        sizes={parseSizeRange(form.size_range)}
        onChange={(sizes) => onChange({ size_range: formatSizeRange(sizes) })}
        error={errors.size_range}
        hint={sizeRangeHint(form.size_range)}
      />

      <FieldSet>
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1.5">
            <FieldLegend variant="label">Subject box</FieldLegend>
            <FieldDescription>
              Where the model is, in fractions of the image: the storefront sizes the model by it and stands its feet on the
              bottom edge. Set from each new image; redraw it in “Subject box” mode or fine-tune it here.
            </FieldDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="shrink-0"
            disabled={detecting || !/^https?:\/\//.test(imageUrl)}
            onClick={() => void detectBox()}
          >
            <ScanSearch aria-hidden="true" />
            {detecting ? "Detecting…" : "Detect from image"}
          </Button>
        </div>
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
