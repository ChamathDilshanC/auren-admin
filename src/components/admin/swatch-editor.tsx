"use client";

/**
 * @file swatch-editor.tsx
 * @description Edits a product's colour swatches: up to 8 `#rrggbb` values, each with a native
 * colour picker and a remove button.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-25
 * @module admin/editor
 */

import { Plus, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { SWATCHES_MAX } from "@/lib/validation";

/** Colour offered for a newly added swatch (the storefront ink). */
const NEW_SWATCH = "#0d0d0d";

/**
 * Controlled swatch list.
 * @param props - `value` (hex colours), `onChange`, and `labelledBy` (id of the field label).
 * @returns The editor.
 */
export function SwatchEditor({
  value,
  onChange,
  labelledBy,
}: {
  value: string[];
  onChange: (next: string[]) => void;
  labelledBy?: string;
}) {
  return (
    <div role="group" aria-labelledby={labelledBy} className="flex flex-wrap items-center gap-2">
      {value.map((colour, index) => (
        <div key={index} className="flex items-center gap-1 rounded-full border border-border bg-background py-1 ps-1 pe-1.5">
          <input
            type="color"
            value={colour}
            onChange={(event) => onChange(value.map((item, i) => (i === index ? event.target.value : item)))}
            aria-label={`Swatch ${index + 1} colour`}
            className="size-6 cursor-pointer rounded-full border-0 bg-transparent p-0 [&::-moz-color-swatch]:rounded-full [&::-webkit-color-swatch]:rounded-full [&::-webkit-color-swatch]:border-black/15 [&::-webkit-color-swatch-wrapper]:p-0"
          />
          <span className="font-mono text-xs text-muted-foreground uppercase">{colour}</span>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label={`Remove swatch ${index + 1}`}
            onClick={() => onChange(value.filter((_, i) => i !== index))}
          >
            <X aria-hidden="true" />
          </Button>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={value.length >= SWATCHES_MAX}
        onClick={() => onChange([...value, NEW_SWATCH])}
      >
        <Plus aria-hidden="true" />
        Add swatch
      </Button>
    </div>
  );
}
