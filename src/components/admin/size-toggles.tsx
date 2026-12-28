"use client";

/**
 * @file size-toggles.tsx
 * @description A row of size boxes that turn on or off when clicked (suiss/ui toggle group), used
 * for a look's size range and a product's sizes. Pressed sizes are filled with ink, like the
 * storefront's size grid, and are always reported smallest first.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module admin/forms
 */

import { useState } from "react";

import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { orderSizes, sizeOptions } from "@/lib/sizes";

/**
 * Size toggles. Controlled: `value` holds the pressed labels and `onChange` receives the next
 * list in display order. The standard sizes are always offered; labels outside them that were
 * pressed when the toggles mounted stay offered after they are turned off, so a mistaken click
 * can be undone. Arrow keys move between sizes, and Space or Enter toggles one.
 * @param props - `value` (pressed labels), `onChange(sizes)`, `labelledBy` (id of the visible
 *   label), `describedBy` (id of the hint or error), and `invalid` to mark every box as in error.
 * @returns The toggle group.
 */
export function SizeToggles({
  value,
  onChange,
  labelledBy,
  describedBy,
  invalid = false,
}: {
  value: readonly string[];
  onChange: (sizes: string[]) => void;
  labelledBy: string;
  describedBy?: string;
  invalid?: boolean;
}) {
  const [initial] = useState(value);
  const options = sizeOptions([...initial, ...value]);

  return (
    <ToggleGroup
      multiple
      variant="outline"
      size="lg"
      value={[...value]}
      onValueChange={(next: string[]) => onChange(orderSizes(next, options))}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      className="flex-wrap"
    >
      {options.map((size) => (
        <ToggleGroupItem
          key={size}
          value={size}
          aria-invalid={invalid || undefined}
          className="min-w-12 font-medium aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-pressed:hover:bg-primary/90 aria-pressed:hover:text-primary-foreground"
        >
          {size}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

/**
 * A labelled form field holding size toggles, with a hint that the error replaces.
 * @param props - `id` (prefix for the label and hint ids), `label`, `sizes` (pressed labels),
 *   `onChange(sizes)`, `error` and `hint`.
 * @returns The field.
 */
export function SizesField({
  id,
  label,
  sizes,
  onChange,
  error,
  hint,
}: {
  id: string;
  label: string;
  sizes: readonly string[];
  onChange: (sizes: string[]) => void;
  error?: string;
  hint: string;
}) {
  const labelId = `${id}-label`;
  const hintId = `${id}-hint`;
  return (
    <Field>
      <FieldLabel id={labelId}>{label}</FieldLabel>
      <SizeToggles value={sizes} onChange={onChange} labelledBy={labelId} describedBy={hintId} invalid={Boolean(error)} />
      {error ? <FieldError id={hintId}>{error}</FieldError> : <FieldDescription id={hintId}>{hint}</FieldDescription>}
    </Field>
  );
}
