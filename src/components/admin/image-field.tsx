"use client";

/**
 * @file image-field.tsx
 * @description Look image input: paste a URL or upload a file through `POST /v1/admin/uploads`.
 * Either way the image is loaded once to detect its natural size, which the storefront needs
 * for its layout math.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-25
 * @module admin/editor
 */

import { Upload } from "lucide-react";
import { type ChangeEvent, useId, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { describeError } from "@/lib/api/client";
import { useAdminApi } from "@/lib/api/use-admin-api";
import { ACCEPTED_IMAGE_TYPES, measureImage, uploadProblem } from "@/lib/image";

/** Natural pixel size of an image. */
export interface ImageSize {
  width: number;
  height: number;
}

/**
 * Controlled image URL field with upload and size detection.
 * @param props - `value` (URL), `size` (detected or stored size, shown as a hint), `onChange`
 *   (called with the URL and, once measured, its size), and `error` (validation message).
 * @returns The field.
 */
export function ImageField({
  value,
  size,
  onChange,
  error,
}: {
  value: string;
  size?: ImageSize | null;
  onChange: (url: string, size?: ImageSize) => void;
  error?: string;
}) {
  const api = useAdminApi();
  const inputId = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<{ kind: "idle" | "busy" | "error"; message?: string }>({ kind: "idle" });

  async function measure(url: string) {
    if (!/^https?:\/\//.test(url)) return;
    setStatus({ kind: "busy", message: "Reading image size…" });
    try {
      const measured = await measureImage(url);
      onChange(url, measured);
      setStatus({ kind: "idle" });
    } catch (caught) {
      setStatus({ kind: "error", message: describeError(caught) });
    }
  }

  async function onFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = ""; // allow choosing the same file again
    if (!file) return;
    const problem = uploadProblem(file);
    if (problem) {
      setStatus({ kind: "error", message: problem });
      return;
    }
    setStatus({ kind: "busy", message: "Uploading…" });
    try {
      const result = await api.uploadImage(file);
      onChange(result.url);
      await measure(result.url);
    } catch (caught) {
      setStatus({ kind: "error", message: describeError(caught) });
    }
  }

  const message = error ?? (status.kind === "error" ? status.message : undefined);
  return (
    <Field>
      <FieldLabel htmlFor={inputId}>Image</FieldLabel>
      <div className="flex gap-2">
        <Input
          id={inputId}
          type="url"
          inputMode="url"
          placeholder="https://…"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onBlur={(event) => void measure(event.target.value.trim())}
          aria-invalid={Boolean(message) || undefined}
          className="min-w-0 flex-1"
        />
        <Button
          type="button"
          variant="outline"
          disabled={status.kind === "busy"}
          onClick={() => fileRef.current?.click()}
        >
          <Upload aria-hidden="true" />
          Upload
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept={ACCEPTED_IMAGE_TYPES.join(",")}
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={onFile}
        />
      </div>
      {message ? (
        <FieldError>{message}</FieldError>
      ) : (
        <FieldDescription aria-live="polite">
          {status.kind === "busy"
            ? status.message
            : size
              ? `${size.width} × ${size.height} px. PNG, WebP or JPEG up to 10 MB; a cut-out on a light studio grey works best.`
              : "PNG, WebP or JPEG up to 10 MB, or paste a URL."}
        </FieldDescription>
      )}
    </Field>
  );
}
