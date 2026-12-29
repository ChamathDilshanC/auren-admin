"use client";

/**
 * @file create-look-dialog.tsx
 * @description "New look" dialog (suiss/ui Dialog). Collects the essentials, suggests a slug
 * from the collaboration and season until the slug is edited by hand, takes the subject box
 * from the image, offers the size range as size toggles, creates the look hidden (so a
 * half-configured slide never goes live) and opens it in the editor. Opens empty every time.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-29
 * @module admin/looks
 */

import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";

import { ImageField, type ImageSize } from "@/components/admin/image-field";
import { SizesField } from "@/components/admin/size-toggles";
import type { Box } from "@/lib/geometry";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useAdminApi } from "@/lib/api/use-admin-api";
import { slugify } from "@/lib/format";
import { notifyError, notifySuccess } from "@/lib/notify";
import { formatSizeRange, parseSizeRange, sizeRangeHint } from "@/lib/sizes";
import { boxToForm, clearErrors, type FieldErrors, type LookForm, validateLookForm } from "@/lib/validation";

/** Subject box for a new look whose subject could not be read from the image. */
const DEFAULT_BOX = { box_x0: "0.2000", box_y0: "0.0400", box_x1: "0.8000", box_y1: "0.9600" };

function emptyForm(): LookForm {
  return {
    collab_primary: "",
    collab_partner: "",
    season: "",
    slug: "",
    image_url: "",
    image_width: "",
    image_height: "",
    ...DEFAULT_BOX,
    size_range: "S-M-L-XL",
    is_published: false,
  };
}

/**
 * The "New look" button and its dialog.
 * @returns The trigger and dialog.
 */
export function CreateLookDialog() {
  const api = useAdminApi();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<LookForm>(emptyForm);
  const [slugEdited, setSlugEdited] = useState(false);
  const [errors, setErrors] = useState<FieldErrors<keyof LookForm>>({});
  const [pending, setPending] = useState(false);

  function update(patch: Partial<LookForm>) {
    setForm((current) => {
      const next = { ...current, ...patch };
      if (!slugEdited) next.slug = slugify(next.collab_primary, next.collab_partner, next.season);
      return next;
    });
    const changed = Object.keys(patch) as (keyof LookForm)[];
    // A derived slug changes with the name fields, so its message is stale too.
    setErrors((current) => clearErrors(current, slugEdited ? changed : [...changed, "slug"]));
  }

  function onImage(url: string, size?: ImageSize, subject?: Box) {
    update({
      image_url: url,
      ...(size && { image_width: String(size.width), image_height: String(size.height) }),
      ...(subject ? boxToForm(subject) : size && DEFAULT_BOX),
    });
  }

  /**
   * Closes the dialog and forgets its form. Leaving for the editor does not unmount this page:
   * Next.js keeps it hidden with its state, so the next look would start from this one's values.
   */
  function close() {
    setOpen(false);
    setForm(emptyForm());
    setErrors({});
    setSlugEdited(false);
  }

  function onOpenChange(next: boolean) {
    if (pending) return;
    if (next) setOpen(true);
    else close();
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = validateLookForm(form);
    if (!result.ok) {
      // A missing size means the image was never measured: report it on the image field.
      const sizeMissing = result.errors.image_width || result.errors.image_height;
      setErrors({
        ...result.errors,
        image_url: result.errors.image_url ?? (sizeMissing ? "Load the image so its size can be read" : undefined),
      });
      return;
    }
    setErrors({});
    setPending(true);
    try {
      const look = await api.createLook(result.value);
      notifySuccess("Look created", "It is hidden until you publish it.");
      close();
      router.push(`/looks/${look.id}`);
    } catch (error) {
      notifyError("Could not create the look", error);
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger render={<Button />}>
        <Plus aria-hidden="true" />
        New look
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>New look</DialogTitle>
          <DialogDescription>
            Add a collaboration slide. The subject box is read from the image; check it and place hotspots in the editor.
          </DialogDescription>
        </DialogHeader>
        <form id="create-look" onSubmit={onSubmit} noValidate>
          <FieldGroup>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="new-collab-primary">Collaboration</FieldLabel>
                <Input
                  id="new-collab-primary"
                  placeholder="Asker"
                  value={form.collab_primary}
                  onChange={(event) => update({ collab_primary: event.target.value })}
                  aria-invalid={Boolean(errors.collab_primary) || undefined}
                />
                <FieldError>{errors.collab_primary}</FieldError>
              </Field>
              <Field>
                <FieldLabel htmlFor="new-collab-partner">Partner</FieldLabel>
                <Input
                  id="new-collab-partner"
                  placeholder="KODA"
                  value={form.collab_partner}
                  onChange={(event) => update({ collab_partner: event.target.value })}
                  aria-invalid={Boolean(errors.collab_partner) || undefined}
                />
                <FieldError>{errors.collab_partner}</FieldError>
              </Field>
              <Field>
                <FieldLabel htmlFor="new-season">Season</FieldLabel>
                <Input
                  id="new-season"
                  placeholder="AW26"
                  value={form.season}
                  onChange={(event) => update({ season: event.target.value.toUpperCase() })}
                  aria-invalid={Boolean(errors.season) || undefined}
                />
                <FieldError>{errors.season}</FieldError>
              </Field>
              <Field>
                <FieldLabel htmlFor="new-slug">Slug</FieldLabel>
                <Input
                  id="new-slug"
                  value={form.slug}
                  onChange={(event) => {
                    setSlugEdited(true);
                    setForm((current) => ({ ...current, slug: event.target.value }));
                    setErrors((current) => clearErrors(current, ["slug"]));
                  }}
                  aria-invalid={Boolean(errors.slug) || undefined}
                />
                <FieldError>{errors.slug}</FieldError>
              </Field>
            </div>
            <ImageField
              value={form.image_url}
              size={form.image_width && form.image_height ? { width: Number(form.image_width), height: Number(form.image_height) } : null}
              onChange={onImage}
              error={errors.image_url}
            />
            <SizesField
              id="new-size-range"
              label="Size range"
              sizes={parseSizeRange(form.size_range)}
              onChange={(sizes) => update({ size_range: formatSizeRange(sizes) })}
              error={errors.size_range}
              hint={sizeRangeHint(form.size_range)}
            />
          </FieldGroup>
        </form>
        <DialogFooter>
          <DialogClose render={<Button variant="secondary" disabled={pending} />}>Cancel</DialogClose>
          <Button type="submit" form="create-look" disabled={pending}>
            {pending ? "Creating…" : "Create look"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
