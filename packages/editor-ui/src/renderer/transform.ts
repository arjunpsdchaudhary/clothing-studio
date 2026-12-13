import {
  mmToScreenPx,
  screenPxToMm,
  type PointMm,
  type ScreenPointPx,
  type ViewportState
} from "@clothing-studio/canvas-core";

export interface ViewFrameMm {
  readonly widthMm: number;
  readonly heightMm: number;
}

export interface StageSizePx {
  readonly widthPx: number;
  readonly heightPx: number;
}

export interface CanvasTransform {
  readonly viewport: ViewportState;
  readonly pxPerMm: number;
}

export interface FitLayout {
  readonly pxPerMm: number;
  readonly zoom: number;
  readonly panX: number;
  readonly panY: number;
}

export const MIN_CANVAS_ZOOM = 0.1;
export const MAX_CANVAS_ZOOM = 8;

function isPositiveFinite(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}

/**
 * Clamps a viewport zoom factor to the range supported by the editor UI.
 */
export function clampCanvasZoom(zoom: number): number {
  if (Number.isNaN(zoom)) {
    return 1;
  }

  return Math.min(MAX_CANVAS_ZOOM, Math.max(MIN_CANVAS_ZOOM, zoom));
}

/**
 * Computes the base millimetre-to-pixel scale that fits a garment view inside
 * the available stage area, leaving `paddingPx` on every side at zoom `1`.
 */
export function computeFitPxPerMm(
  frame: ViewFrameMm,
  stageSize: StageSizePx,
  paddingPx: number
): number {
  const padding = Number.isFinite(paddingPx) ? Math.max(0, paddingPx) : 0;
  const usableWidth = stageSize.widthPx - padding * 2;
  const usableHeight = stageSize.heightPx - padding * 2;

  if (
    !isPositiveFinite(frame.widthMm) ||
    !isPositiveFinite(frame.heightMm) ||
    !isPositiveFinite(usableWidth) ||
    !isPositiveFinite(usableHeight)
  ) {
    return 1;
  }

  const scale = Math.min(
    usableWidth / frame.widthMm,
    usableHeight / frame.heightMm
  );

  return isPositiveFinite(scale) ? scale : 1;
}

/**
 * Computes a centred "fit to view" layout for a stage.
 *
 * `pxPerMmOverride` lets consumers use a fixed base scale instead of the
 * automatic fit scale while keeping the same centring behaviour.
 */
export function computeFitLayout(
  frame: ViewFrameMm,
  stageSize: StageSizePx,
  paddingPx: number,
  pxPerMmOverride?: number,
  originMm: PointMm = { xMm: 0, yMm: 0 }
): FitLayout | undefined {
  if (
    !isPositiveFinite(stageSize.widthPx) ||
    !isPositiveFinite(stageSize.heightPx) ||
    !isPositiveFinite(frame.widthMm) ||
    !isPositiveFinite(frame.heightMm)
  ) {
    return undefined;
  }

  const pxPerMm =
    pxPerMmOverride !== undefined && isPositiveFinite(pxPerMmOverride)
      ? pxPerMmOverride
      : computeFitPxPerMm(frame, stageSize, paddingPx);

  return {
    pxPerMm,
    zoom: 1,
    panX: (stageSize.widthPx - frame.widthMm * pxPerMm) / 2 - originMm.xMm * pxPerMm,
    panY:
      (stageSize.heightPx - frame.heightMm * pxPerMm) / 2 - originMm.yMm * pxPerMm
  };
}

/**
 * Creates the single conversion boundary between saved millimetres and
 * Konva stage pixels. Saved design coordinates are never changed here.
 */
export function createCanvasTransform(
  viewport: ViewportState,
  pxPerMm: number
): CanvasTransform {
  if (!isPositiveFinite(pxPerMm)) {
    throw new Error("pxPerMm must be a positive finite number");
  }

  return { viewport, pxPerMm };
}

export function getCanvasScale(transform: CanvasTransform): number {
  return transform.pxPerMm * transform.viewport.zoom;
}

/**
 * Converts a design point in millimetres to stage-local CSS pixels, including
 * the engine's current zoom and pan.
 */
export function mmToStagePx(
  pointMm: PointMm,
  transform: CanvasTransform
): ScreenPointPx {
  return mmToScreenPx(pointMm, transform.viewport, transform.pxPerMm);
}

/**
 * Converts a stage-local CSS pixel point back into design millimetres.
 */
export function stagePxToMm(
  pointPx: ScreenPointPx,
  transform: CanvasTransform
): PointMm {
  return screenPxToMm(pointPx, transform.viewport, transform.pxPerMm);
}

/**
 * Converts a stroke or dash length expressed in screen pixels into stage
 * millimetres so overlays keep a constant visual weight at every zoom level.
 */
export function screenPxToStageMm(
  lengthPx: number,
  scalePxPerMm: number
): number {
  if (!isPositiveFinite(scalePxPerMm)) {
    throw new Error("scalePxPerMm must be a positive finite number");
  }

  return lengthPx / scalePxPerMm;
}
