import type { PrintArea } from "@clothing-studio/design-types";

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
