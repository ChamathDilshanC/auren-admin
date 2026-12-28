"use client";

/**
 * @file hotspot-picker.tsx
 * @description The whole look image with the product's hotspot on it, inside the product
 * dialog: click or drag to move the hotspot, or use the arrow keys. A dashed frame outlines
 * the region the storefront's quick-view thumbnail shows, so the thumbnail's crop reads as a
 * close-up of the look, not as a cropped image.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module admin/editor
 */

import { ImageOff } from "lucide-react";
import { type KeyboardEvent, type PointerEvent, useRef, useState } from "react";

import { cropRegion } from "@/lib/crop";
import { clamp01, type Point, round4, toFraction } from "@/lib/geometry";
import { cn } from "@/lib/utils";

/** Frame ratio (width ÷ height) until the image has loaded. */
const DEFAULT_ASPECT = 3 / 4;
/** Arrow-key step as a fraction of the image; Shift moves ten times as far. */
const KEY_STEP = 0.005;

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

function percent(value: number): string {
  return `${value * 100}%`;
}

/**
 * The hotspot picker.
 * @param props - `src` (look image); the hotspot `x`/`y` fractions; the crop `zoom` (sizes the
 *   quick-view outline); `onChange(point)` with a 4-decimal point on every click, drag step or
 *   arrow key; `className` to size the frame. The frame takes the image's aspect ratio from
 *   its width; cap its height (for example `max-h-[300px]`) and the image then fits that height,
 *   centred across the width.
 * @returns The picker.
 */
export function HotspotPicker({
  src,
  x,
  y,
  zoom,
  onChange,
  className,
}: {
  src: string;
  x: number;
  y: number;
  zoom: number;
  onChange: (point: Point) => void;
  className?: string;
}) {
  const imageRef = useRef<HTMLImageElement>(null);
  const dragRef = useRef<number | null>(null);
  const [aspect, setAspect] = useState<number | null>(null);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  function place(event: PointerEvent<HTMLElement>) {
    const rect = imageRef.current?.getBoundingClientRect();
    if (rect) onChange(toFraction(event.clientX, event.clientY, rect));
  }

  function onPointerDown(event: PointerEvent<HTMLElement>) {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = event.pointerId;
    place(event);
  }

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    const arrow = ARROWS[event.key];
    if (!arrow) return;
    event.preventDefault();
    const step = event.shiftKey ? KEY_STEP * 10 : KEY_STEP;
    onChange({ x: round4(clamp01(x + arrow[0] * step)), y: round4(clamp01(y + arrow[1] * step)) });
  }

  const region = aspect ? cropRegion(x, y, zoom, aspect) : null;
  const unavailable = !src || failedSrc === src;

  return (
    <div
      className={cn("flex items-center justify-center overflow-hidden rounded-md bg-[#e4e4e4]", className)}
      style={{ aspectRatio: aspect ?? DEFAULT_ASPECT }}
    >
      {unavailable ? (
        <ImageOff className="size-5 text-muted-foreground" aria-label="Look image unavailable" />
      ) : (
        <div
          role="group"
          tabIndex={0}
          aria-label={`Hotspot at x ${x.toFixed(2)}, y ${y.toFixed(2)}. Click the look or use the arrow keys to move it.`}
          className="relative h-full cursor-crosshair touch-none rounded-[2px] outline-none select-none focus-visible:ring-2 focus-visible:ring-ring"
          onPointerDown={onPointerDown}
          onPointerMove={(event) => dragRef.current === event.pointerId && place(event)}
          onPointerUp={() => (dragRef.current = null)}
          onPointerCancel={() => (dragRef.current = null)}
          onKeyDown={onKeyDown}
        >
          {/* Look images come from admin-entered hosts, so next/image (host allowlist) is not used. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            ref={imageRef}
            src={src}
            alt=""
            draggable={false}
            onLoad={(event) => setAspect(event.currentTarget.naturalWidth / event.currentTarget.naturalHeight)}
            onError={() => setFailedSrc(src)}
            className="block h-full w-auto max-w-none"
          />
          {region && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute border border-dashed border-[#1747e6] bg-[#1747e6]/5"
              style={{
                left: percent(region.left),
                top: percent(region.top),
                width: percent(region.width),
                height: percent(region.height),
              }}
            />
          )}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#1747e6] shadow-[0_1px_4px_rgba(0,0,0,0.35)]"
            style={{ left: percent(x), top: percent(y) }}
          />
        </div>
      )}
    </div>
  );
}
