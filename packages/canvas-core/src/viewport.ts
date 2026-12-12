import { z } from "zod";
import type { PointMm } from "./geometry";
import { isPlainRecord } from "./utils/clone";

export const ViewportStateSchema = z.object({
  zoom: z.number().finite().positive(),
  panX: z.number().finite(),
  panY: z.number().finite(),
  widthPx: z.number().finite().min(0).optional(),
  heightPx: z.number().finite().min(0).optional()
}).strict();

export type ViewportState = z.infer<typeof ViewportStateSchema>;

export interface ScreenPointPx {
  readonly xPx: number;
  readonly yPx: number;
}

export const DEFAULT_VIEWPORT_STATE: ViewportState = {
  zoom: 1,
  panX: 0,
  panY: 0
};

export function createViewportState(
  initial: Partial<ViewportState> = {}
): ViewportState {
  if (!isPlainRecord(initial)) {
    throw new Error("Viewport initial state must be a plain object");
  }

  return updateViewportState(DEFAULT_VIEWPORT_STATE, initial);
}

export function updateViewportState(
  current: ViewportState,
  patch: Partial<ViewportState>
): ViewportState {
  if (!isPlainRecord(current) || !isPlainRecord(patch)) {
    throw new Error("Viewport state and patch must be plain objects");
  }

  const next: Record<string, unknown> = {
    ...current,
    ...patch
  };

  if ("widthPx" in patch && patch.widthPx === undefined) {
    delete next.widthPx;
  }

  if ("heightPx" in patch && patch.heightPx === undefined) {
    delete next.heightPx;
  }

  return ViewportStateSchema.parse(next);
}

export function panViewport(
  current: ViewportState,
  deltaXPx: number,
  deltaYPx: number
): ViewportState {
  const validCurrent = ViewportStateSchema.parse(current);

  if (!Number.isFinite(deltaXPx) || !Number.isFinite(deltaYPx)) {
    throw new Error("Viewport pan deltas must be finite numbers");
  }

  return updateViewportState(validCurrent, {
    panX: validCurrent.panX + deltaXPx,
    panY: validCurrent.panY + deltaYPx
  });
}

export function zoomViewport(
  current: ViewportState,
  nextZoom: number,
  anchorScreen?: ScreenPointPx
): ViewportState {
  const validCurrent = ViewportStateSchema.parse(current);

  if (!Number.isFinite(nextZoom) || nextZoom <= 0) {
    throw new Error("Viewport zoom must be a positive finite number");
  }

  if (!anchorScreen) {
    return updateViewportState(validCurrent, { zoom: nextZoom });
  }

  if (!Number.isFinite(anchorScreen.xPx) || !Number.isFinite(anchorScreen.yPx)) {
    throw new Error("Viewport zoom anchor coordinates must be finite numbers");
  }

  const ratio = nextZoom / validCurrent.zoom;
  const nextPanX =
    anchorScreen.xPx - (anchorScreen.xPx - validCurrent.panX) * ratio;
  const nextPanY =
    anchorScreen.yPx - (anchorScreen.yPx - validCurrent.panY) * ratio;

  return updateViewportState(validCurrent, {
    zoom: nextZoom,
    panX: nextPanX,
    panY: nextPanY
  });
}

/**
 * Converts a design coordinate in millimetres into screen-space pixels
 * using runtime viewport state. Saved design documents remain in mm.
 */
export function mmToScreenPx(
  pointMm: PointMm,
  viewport: ViewportState,
  pxPerMm = 1
): ScreenPointPx {
  const validViewport = ViewportStateSchema.parse(viewport);

  if (!Number.isFinite(pointMm.xMm) || !Number.isFinite(pointMm.yMm)) {
    throw new Error("Point coordinates in mm must be finite numbers");
  }

  if (!Number.isFinite(pxPerMm) || pxPerMm <= 0) {
    throw new Error("pxPerMm must be a positive finite number");
  }

  const scale = pxPerMm * validViewport.zoom;
  const xPx = pointMm.xMm * scale + validViewport.panX;
  const yPx = pointMm.yMm * scale + validViewport.panY;

  if (!Number.isFinite(xPx) || !Number.isFinite(yPx)) {
    throw new Error("Converted screen coordinates must be finite numbers");
  }

  return { xPx, yPx };
}

/**
 * Converts a screen-space pixel coordinate back into design millimetres.
 */
export function screenPxToMm(
  pointPx: ScreenPointPx,
  viewport: ViewportState,
  pxPerMm = 1
): PointMm {
  const validViewport = ViewportStateSchema.parse(viewport);

  if (!Number.isFinite(pointPx.xPx) || !Number.isFinite(pointPx.yPx)) {
    throw new Error("Screen point coordinates must be finite numbers");
  }

  if (!Number.isFinite(pxPerMm) || pxPerMm <= 0) {
    throw new Error("pxPerMm must be a positive finite number");
  }

  const scale = pxPerMm * validViewport.zoom;
  const xMm = (pointPx.xPx - validViewport.panX) / scale;
  const yMm = (pointPx.yPx - validViewport.panY) / scale;

  if (!Number.isFinite(xMm) || !Number.isFinite(yMm)) {
    throw new Error("Converted design coordinates in mm must be finite numbers");
  }

  return { xMm, yMm };
}
