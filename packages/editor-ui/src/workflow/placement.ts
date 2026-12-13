import { getObjectBoundingBoxMm, type PrintArea } from "@clothing-studio/design-types";

export interface PlacementMm {
  readonly xMm: number;
  readonly yMm: number;
}

/** Returns the safe-zone rect in print-area-local millimetres. */
export function getPrintableRectMm(
  printArea: Pick<PrintArea, "widthMm" | "heightMm" | "safeZoneMm">
): { readonly xMm: number; readonly yMm: number; readonly widthMm: number; readonly heightMm: number } {
  const { safeZoneMm } = printArea;
  const widthMm = Math.max(0, printArea.widthMm - safeZoneMm.left - safeZoneMm.right);
  const heightMm = Math.max(0, printArea.heightMm - safeZoneMm.top - safeZoneMm.bottom);

  return {
    xMm: Math.min(safeZoneMm.left, printArea.widthMm),
    yMm: Math.min(safeZoneMm.top, printArea.heightMm),
    widthMm,
    heightMm
  };
}

/**
 * Resolves the top-left position for an element dropped at a print-area-local
 * point. The element is centred on the pointer and clamped so it stays inside
 * the print area; when the pointer is outside the printable rect, the element
 * is centred there instead.
 */
export function resolveDropPositionMm(
  pointerMm: PlacementMm,
  sizeMm: { readonly widthMm: number; readonly heightMm: number },
  printArea: Pick<PrintArea, "widthMm" | "heightMm" | "safeZoneMm">
): PlacementMm {
  const printable = getPrintableRectMm(printArea);

  const isInsidePrintable =
    pointerMm.xMm >= printable.xMm &&
    pointerMm.xMm <= printable.xMm + printable.widthMm &&
    pointerMm.yMm >= printable.yMm &&
    pointerMm.yMm <= printable.yMm + printable.heightMm;

  if (!isInsidePrintable) {
    return {
      xMm: printable.xMm + (printable.widthMm - sizeMm.widthMm) / 2,
      yMm: printable.yMm + (printable.heightMm - sizeMm.heightMm) / 2
    };
  }

  // Clamp the element's top-left so it stays inside the printable (safe-zone)
  // rect. When the element is larger than the rect, the rect's origin wins.
  const maxX = Math.max(
    printable.xMm,
    printable.xMm + printable.widthMm - sizeMm.widthMm
  );
  const maxY = Math.max(
    printable.yMm,
    printable.yMm + printable.heightMm - sizeMm.heightMm
  );

  return {
    xMm: Math.min(Math.max(pointerMm.xMm - sizeMm.widthMm / 2, printable.xMm), maxX),
    yMm: Math.min(Math.max(pointerMm.yMm - sizeMm.heightMm / 2, printable.yMm), maxY)
  };
}

/** Something that can be placed: base box plus the rotation that makes it occupy more space. */
export interface PlaceableObjectMm {
  readonly xMm: number;
  readonly yMm: number;
  readonly widthMm: number;
  readonly heightMm: number;
  readonly rotationDegrees?: number | undefined;
  readonly type?: string | undefined;
  readonly stroke?: string | undefined;
  readonly strokeWidthMm?: number | undefined;
}

export type RotatedPlacementResult =
  | { readonly ok: true; readonly xMm: number; readonly yMm: number }
  | {
      readonly ok: false;
      readonly reason: "does_not_fit";
      /** Axis-aligned footprint of the rotated object, in millimetres. */
      readonly requiredWidthMm: number;
      readonly requiredHeightMm: number;
      readonly availableWidthMm: number;
      readonly availableHeightMm: number;
    };

/**
 * Places an object so that its **rotated** bounding box sits inside the
 * printable (safe-zone) rect, moving it as little as possible.
 *
 * Rotation happens around the object's centre, so a rotated object occupies a
 * larger axis-aligned footprint than `widthMm` x `heightMm`. Clamping the
 * unrotated top-left corner — which the drag-to-place path does for freshly
 * created, unrotated presets — would push a rotated library element through the
 * safe-zone edge while still claiming it fits.
 *
 * The footprint comes from `getObjectBoundingBoxMm`, the same canonical helper
 * the document validator uses, so placement and validation cannot disagree
 * about what "inside" means (including stroke expansion for shapes).
 *
 * When the footprint is larger than the printable rect in either axis, the
 * object genuinely cannot be placed without resizing it. That is reported as
 * `does_not_fit` rather than silently clamping and pretending it fits.
 */
export function placeObjectByRotatedBoundsMm(
  object: PlaceableObjectMm,
  printArea: Pick<PrintArea, "widthMm" | "heightMm" | "safeZoneMm">
): RotatedPlacementResult {
  const printable = getPrintableRectMm(printArea);

  // Bounding box of the object exactly as the caller supplied it.
  const current = getObjectBoundingBoxMm({
    xMm: object.xMm,
    yMm: object.yMm,
    widthMm: object.widthMm,
    heightMm: object.heightMm,
    rotationDegrees: object.rotationDegrees ?? 0,
    // `exactOptionalPropertyTypes` means undefined-valued keys cannot be passed
    // through; only forward the optional fields that are actually present.
    ...(object.type !== undefined ? { type: object.type } : {}),
    ...(object.stroke !== undefined ? { stroke: object.stroke } : {}),
    ...(object.strokeWidthMm !== undefined
      ? { strokeWidthMm: object.strokeWidthMm }
      : {})
  });

  const fitsHorizontally = current.width <= printable.widthMm + EPSILON_MM;
  const fitsVertically = current.height <= printable.heightMm + EPSILON_MM;

  if (!fitsHorizontally || !fitsVertically) {
    return {
      ok: false,
      reason: "does_not_fit",
      requiredWidthMm: current.width,
      requiredHeightMm: current.height,
      availableWidthMm: printable.widthMm,
      availableHeightMm: printable.heightMm
    };
  }

  // Shift the bounding box inside the rect, then move the object by the same
  // delta. Translation preserves size, rotation and relative geometry.
  let deltaX = 0;
  let deltaY = 0;

  if (current.left < printable.xMm) {
    deltaX = printable.xMm - current.left;
  } else if (current.right > printable.xMm + printable.widthMm) {
    deltaX = printable.xMm + printable.widthMm - current.right;
  }

  if (current.top < printable.yMm) {
    deltaY = printable.yMm - current.top;
  } else if (current.bottom > printable.yMm + printable.heightMm) {
    deltaY = printable.yMm + printable.heightMm - current.bottom;
  }

  return {
    ok: true,
    xMm: object.xMm + deltaX,
    yMm: object.yMm + deltaY
  };
}

/** Float slack so exact-fit placements are not rejected by rounding noise. */
const EPSILON_MM = 1e-6;
