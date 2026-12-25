"use client";

/**
 * @file look-thumb.tsx
 * @description Small portrait thumbnail of a look image on the studio grey, with a fallback
 * when the image cannot load.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-25
 * @module admin/looks
 */

import { ImageOff } from "lucide-react";
import { useState } from "react";

import { cn } from "@/lib/utils";

/**
 * Renders a look thumbnail.
 * @param props - `src`, `alt` and optional `className` for sizing.
 * @returns The thumbnail.
 */
export function LookThumb({ src, alt, className }: { src: string; alt: string; className?: string }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  return (
    <div className={cn("relative aspect-[3/4] w-12 shrink-0 overflow-hidden rounded-md bg-[#e4e4e4]", className)}>
      {failedSrc === src ? (
        <ImageOff className="absolute inset-0 m-auto size-4 text-muted-foreground" aria-label="Image unavailable" />
      ) : (
        // Look images come from arbitrary admin-entered hosts, so next/image (which needs an
        // allowlist of remote hosts) is not used here.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          onError={() => setFailedSrc(src)}
          className="absolute inset-0 size-full object-contain"
        />
      )}
    </div>
  );
}
