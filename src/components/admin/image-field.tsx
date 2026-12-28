"use client";

/**
 * @file image-field.tsx
 * @description Look image input: paste a URL or upload a file through `POST /v1/admin/uploads`.
 * Either way a new image is read once for its natural size and its subject box, which the
 * storefront needs for its layout math. An unchanged URL is not read again, so a box the admin
 * has fine-tuned is kept.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-28
 * @module admin/editor
 */

import { Upload } from "lucide-react";
import { type ChangeEvent, useId, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { describeError } from "@/lib/api/client";
import { useAdminApi } from "@/lib/api/use-admin-api";
import type { Box } from "@/lib/geometry";
import { ACCEPTED_IMAGE_TYPES, detectImageSubject, measureImage, uploadProblem } from "@/lib/image";

/**
 * The hint under a measured image.
 * @param boxFound - Whether the last read found the subject box (null: nothing read here yet).
 * @returns The hint.
 */
function boxNote(boxFound: boolean | null): string {
  if (boxFound === true) return "Subject box set from the image: check it on the canvas.";
  if (boxFound === false) return "The subject could not be found: draw the subject box on the canvas.";
  return "PNG, WebP or JPEG up to 10 MB. A transparent cut-out works best.";
}

/** Natural pixel size of an image. */
export interface ImageSize {
  width: number;
  height: number;
}

/**
 * Controlled image URL field with upload, size detection and subject detection.
 * @param props - `value` (URL), `size` (detected or stored size, shown as a hint), `onChange`
 *   (called with the URL and, once a new image has been read, its size and, when the subject
 *   could be found, its subject box), and `error` (validation message).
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
  onChange: (url: string, size?: ImageSize, subject?: Box) => void;
  error?: string;
}) {
  const api = useAdminApi();
  const inputId = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  // The URL whose size (and box) the form already holds; re-reading it would undo a tuned box.
  const readUrl = useRef(value.trim());
  const [status, setStatus] = useState<{ kind: "idle" | "busy" | "error"; message?: string }>({ kind: "idle" });
  const [boxFound, setBoxFound] = useState<boolean | null>(null);

  /**
   * Reads a new image's size and subject box. An uploaded file is read directly; a URL is read
   * over CORS, and its box is skipped when its host does not allow that.
   */
  async function read(url: string, file?: File) {
    if (!/^https?:\/\//.test(url) || (!file && url === readUrl.current)) return;
    setStatus({ kind: "busy", message: "Reading the image…" });
    try {
      const [measured, subject] = await Promise.all([measureImage(url), detectImageSubject(file ?? url)]);
      readUrl.current = url;
      onChange(url, measured, subject?.box);
      setBoxFound(Boolean(subject));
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
      await read(result.url, file);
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
          onBlur={(event) => void read(event.target.value.trim())}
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
              ? `${size.width} × ${size.height} px. ${boxNote(boxFound)}`
              : "PNG, WebP or JPEG up to 10 MB, or paste a URL. A transparent cut-out works best."}
        </FieldDescription>
      )}
    </Field>
  );
}
