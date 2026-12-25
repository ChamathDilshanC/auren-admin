"use client";

/**
 * @file look-canvas.tsx
 * @description Visual editor over a look image. In "Hotspots" mode a click on the image moves
 * the selected product's hotspot there and any dot can be dragged; in "Subject box" mode a drag
 * draws the bounding box the storefront uses to size and place the model. All positions are
 * 4-decimal fractions of the image. Numeric fields in the forms are the keyboard alternative.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-25
 * @module admin/editor
 */

import { ImageOff } from "lucide-react";
import { type MouseEvent as ReactMouseEvent, type PointerEvent, useRef, useState } from "react";

import type { TagSide } from "@/lib/api/types";
import { type Box, boxFromPoints, isUsableBox, type Point, toFraction } from "@/lib/geometry";
import { cn } from "@/lib/utils";

export type CanvasMode = "hotspots" | "box";

/** A product dot on the canvas. */
export interface CanvasHotspot {
  id: string;
  /** Short label (product code) shown beside the selected dot. */
  label: string;
  /** Full name for assistive technology. */
  name: string;
  x: number;
  y: number;
  tagSide: TagSide;
  published: boolean;
}

/** Pointer travel (px) after which pressing a dot counts as dragging it. */
const DRAG_THRESHOLD_PX = 3;

type Drag =
  | { kind: "box"; pointerId: number; start: Point; current: Point }
  | { kind: "spot"; pointerId: number; id: string; origin: { x: number; y: number }; current: Point; moved: boolean };

function percent(value: number): string {
  return `${value * 100}%`;
}

/**
 * The look canvas.
 * @param props - `imageUrl`; `box` (current subject box or null); `hotspots`; `selectedId`;
 *   `mode` with `onModeChange`; `onSelect(id)`; `onMoveHotspot(id, point)` (fired on click or at
 *   the end of a drag); `onDrawBox(box)` (fired when a usable box has been drawn).
 * @returns The canvas with its mode switch and instructions.
 */
export function LookCanvas({
  imageUrl,
  box,
  hotspots,
  selectedId,
  mode,
  onModeChange,
  onSelect,
  onMoveHotspot,
  onDrawBox,
}: {
  imageUrl: string;
  box: Box | null;
  hotspots: CanvasHotspot[];
  selectedId: string | null;
  mode: CanvasMode;
  onModeChange: (mode: CanvasMode) => void;
  onSelect: (id: string) => void;
  onMoveHotspot: (id: string, point: Point) => void;
  onDrawBox: (box: Box) => void;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const selected = hotspots.find((spot) => spot.id === selectedId) ?? null;

  function pointOf(event: PointerEvent): Point {
    const rect = frameRef.current?.getBoundingClientRect();
    return rect ? toFraction(event.clientX, event.clientY, rect) : { x: 0, y: 0 };
  }

  function onSurfacePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || mode !== "box") return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = pointOf(event);
    setHint(null);
    setDrag({ kind: "box", pointerId: event.pointerId, start: point, current: point });
  }

  function onSurfaceClick(event: ReactMouseEvent<HTMLDivElement>) {
    if (mode !== "hotspots") return;
    if (!selected) {
      setHint("Select a product first, then click where its hotspot belongs.");
      return;
    }
    const rect = frameRef.current?.getBoundingClientRect();
    if (!rect) return;
    setHint(null);
    onMoveHotspot(selected.id, toFraction(event.clientX, event.clientY, rect));
  }

  function onSpotPointerDown(event: PointerEvent<HTMLButtonElement>, spot: CanvasHotspot) {
    if (event.button !== 0 || mode !== "hotspots") return;
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    onSelect(spot.id);
    setDrag({
      kind: "spot",
      pointerId: event.pointerId,
      id: spot.id,
      origin: { x: event.clientX, y: event.clientY },
      current: { x: spot.x, y: spot.y },
      moved: false,
    });
  }

  // Captured pointer events bubble from the capturing element to this frame.
  function onFramePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const point = pointOf(event);
    if (drag.kind === "box") {
      setDrag({ ...drag, current: point });
      return;
    }
    const travelled = Math.hypot(event.clientX - drag.origin.x, event.clientY - drag.origin.y);
    setDrag({ ...drag, current: point, moved: drag.moved || travelled > DRAG_THRESHOLD_PX });
  }

  function onFramePointerUp(event: PointerEvent<HTMLDivElement>) {
    if (!drag || event.pointerId !== drag.pointerId) return;
    setDrag(null);
    if (drag.kind === "box") {
      const drawn = boxFromPoints(drag.start, pointOf(event));
      if (isUsableBox(drawn)) onDrawBox(drawn);
      else setHint("Drag a larger area to draw the box.");
      return;
    }
    if (drag.moved) onMoveHotspot(drag.id, pointOf(event));
  }

  const previewBox = drag?.kind === "box" ? boxFromPoints(drag.start, drag.current) : box;
  const imageFailed = failedUrl === imageUrl;
  const instructions =
    hint ??
    (mode === "box"
      ? "Drag across the model to draw the subject box: from the top of the head to the soles, shoulder to shoulder."
      : selected
        ? `Click the image to move the ${selected.label} hotspot, or drag any dot.`
        : "Select a product or a dot, then click the image to place its hotspot.");

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="group" aria-label="Canvas mode" className="inline-flex rounded-full bg-secondary p-1">
          {(
            [
              ["hotspots", "Hotspots"],
              ["box", "Subject box"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={mode === value}
              onClick={() => {
                setHint(null);
                onModeChange(value);
              }}
              className={cn(
                "rounded-full px-3 py-1 text-sm text-muted-foreground transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                mode === value && "bg-background font-medium text-foreground shadow-sm",
              )}
            >
              {label}
            </button>
          ))}
        </div>
        {box ? (
          <p className="font-mono text-[11px] text-muted-foreground">
            box {box.x0.toFixed(4)}, {box.y0.toFixed(4)} → {box.x1.toFixed(4)}, {box.y1.toFixed(4)}
          </p>
        ) : null}
      </div>

      <div className="flex justify-center rounded-xl bg-[radial-gradient(120%_90%_at_50%_45%,#ececec_0%,#e4e4e4_55%,#d9d9d9_100%)] p-3">
        {imageFailed || !imageUrl ? (
          <div className="flex aspect-[3/4] w-full max-w-sm flex-col items-center justify-center gap-2 text-sm text-muted-foreground">
            <ImageOff className="size-5" aria-hidden="true" />
            {imageUrl ? "The image could not be loaded." : "Add an image in Details."}
          </div>
        ) : (
          <div
            ref={frameRef}
            className="relative inline-block touch-none overflow-hidden select-none"
            onPointerMove={onFramePointerMove}
            onPointerUp={onFramePointerUp}
            onPointerCancel={() => setDrag(null)}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- arbitrary admin-entered hosts */}
            <img
              src={imageUrl}
              alt="Look image"
              draggable={false}
              onError={() => setFailedUrl(imageUrl)}
              className="block h-auto max-h-[68dvh] w-auto max-w-full"
            />
            <div
              aria-hidden="true"
              className={cn("absolute inset-0", (mode === "box" || selected) && "cursor-crosshair")}
              onPointerDown={onSurfacePointerDown}
              onClick={onSurfaceClick}
            />
            {previewBox ? (
              <div
                aria-hidden="true"
                className={cn(
                  "pointer-events-none absolute border-[1.5px] border-dashed border-[#1747e6] shadow-[0_0_0_9999px_rgba(13,13,13,0.22)]",
                  mode !== "box" && "border-[#1747e6]/60 shadow-[0_0_0_9999px_rgba(13,13,13,0.12)]",
                )}
                style={{
                  left: percent(previewBox.x0),
                  top: percent(previewBox.y0),
                  width: percent(previewBox.x1 - previewBox.x0),
                  height: percent(previewBox.y1 - previewBox.y0),
                }}
              />
            ) : null}
            {hotspots.map((spot) => {
              const dragging = drag?.kind === "spot" && drag.id === spot.id;
              const x = dragging ? drag.current.x : spot.x;
              const y = dragging ? drag.current.y : spot.y;
              const isSelected = spot.id === selectedId;
              return (
                <button
                  key={spot.id}
                  type="button"
                  aria-label={`${spot.name} hotspot at ${x.toFixed(4)}, ${y.toFixed(4)}`}
                  aria-pressed={isSelected}
                  disabled={mode !== "hotspots"}
                  onPointerDown={(event) => onSpotPointerDown(event, spot)}
                  onClick={() => onSelect(spot.id)}
                  className={cn(
                    "absolute size-5 -translate-x-1/2 -translate-y-1/2 rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/60 disabled:pointer-events-none",
                    mode === "hotspots" && "cursor-grab active:cursor-grabbing",
                  )}
                  style={{ left: percent(x), top: percent(y) }}
                >
                  <span
                    className={cn(
                      "absolute inset-[3px] rounded-full border-2 border-white bg-[#0d0d0d] shadow-[0_1px_6px_rgba(0,0,0,.25)]",
                      isSelected && "inset-0 bg-[#1747e6] ring-4 ring-[#1747e6]/25",
                      !spot.published && "opacity-55",
                    )}
                  />
                  {isSelected ? (
                    <span
                      className={cn(
                        "pointer-events-none absolute top-1/2 -translate-y-1/2 rounded-[3px] bg-white/90 px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap text-foreground shadow-sm backdrop-blur",
                        spot.tagSide === "left" ? "right-[calc(100%+6px)]" : "left-[calc(100%+6px)]",
                      )}
                    >
                      {spot.label}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        )}
      </div>
      <p className="text-sm text-muted-foreground" aria-live="polite">
        {instructions}
      </p>
    </div>
  );
}
