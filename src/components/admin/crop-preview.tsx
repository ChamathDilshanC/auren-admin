/**
 * @file crop-preview.tsx
 * @description Live preview of the product crops the storefront derives from the look image:
 * the quick-view close-up (392 × 420 frame at the crop zoom) and the bag thumbnail (76 × 96 at
 * 0.8 × the zoom), side by side or stacked. Uses the storefront's crop math, so what you see is
 * what ships.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-28
 * @module admin/editor
 */

import { cropStyle } from "@/lib/crop";
import { cn } from "@/lib/utils";

/** Storefront ratio between the bag/fly thumbnail zoom and the quick-view zoom (FLY.zoomFactor). */
const BAG_ZOOM_FACTOR = 0.8;

function CropFrame({
  src,
  x,
  y,
  zoom,
  className,
  figureClassName,
  label,
}: {
  src: string;
  x: number;
  y: number;
  zoom: number;
  className: string;
  figureClassName?: string;
  label: string;
}) {
  const style = cropStyle(x, y, zoom);
  return (
    <figure className={cn("flex flex-col gap-1.5", figureClassName)}>
      <div
        className={cn(
          "relative overflow-hidden rounded-[2px] bg-[radial-gradient(#ebebeb,#dcdcdc)]",
          className,
        )}
      >
        {src ? (
          // Same rendering as the storefront's `.crop > img`; next/image cannot apply this transform.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src}
            alt=""
            draggable={false}
            className="absolute top-1/2 left-1/2 block h-auto max-w-none select-none"
            style={{ width: style.width, transform: style.transform }}
          />
        ) : null}
      </div>
      <figcaption className="text-[11px] tracking-[0.14em] text-muted-foreground uppercase">{label}</figcaption>
    </figure>
  );
}

/**
 * Renders the crop previews.
 * @param props - `src` (look image), hotspot `x`/`y` fractions, the crop `zoom`, and `stacked`
 *   to put the bag thumbnail under the quick view (for a narrow column beside the look).
 * @returns The previews.
 */
export function CropPreview({
  src,
  x,
  y,
  zoom,
  stacked = false,
}: {
  src: string;
  x: number;
  y: number;
  zoom: number;
  stacked?: boolean;
}) {
  return (
    <div className={cn("flex gap-4", stacked ? "flex-col" : "items-end")} aria-label="Crop preview">
      {/* Side by side, the quick view flexes to the space beside the fixed-size bag thumbnail, capped
          so it stays a thumbnail when the dialog collapses to one column. Stacked, it fills the column. */}
      <CropFrame
        src={src}
        x={x}
        y={y}
        zoom={zoom}
        className="aspect-[392/420] w-full"
        figureClassName={stacked ? "w-full" : "min-w-0 max-w-56 flex-1"}
        label={`Quick view · ${zoom.toFixed(1)}×`}
      />
      <CropFrame
        src={src}
        x={x}
        y={y}
        zoom={zoom * BAG_ZOOM_FACTOR}
        className="h-24 w-[76px]"
        figureClassName="shrink-0"
        label="Bag"
      />
    </div>
  );
}
