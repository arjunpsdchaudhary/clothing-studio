import {
  panViewport,
  zoomViewport,
  type EditorEngine,
  type EditorViewChangeResult,
  type ScreenPointPx,
  type ViewportState
} from "@clothing-studio/canvas-core";
import { clampCanvasZoom } from "../renderer/transform";

/**
 * Switches the active garment view through the engine. The engine clears the
 * selection so objects from the previous view cannot remain selected.
 */
export function switchEditorView(
  engine: EditorEngine,
  viewId: string
): EditorViewChangeResult {
  return engine.setActiveView(viewId);
}

/**
 * Zooms the engine viewport around an optional stage-space anchor.
 * Returns `undefined` when the engine has already been disposed.
 */
export function zoomEditorAt(
  engine: EditorEngine,
  nextZoom: number,
  anchorScreen?: ScreenPointPx
): ViewportState | undefined {
  if (engine.isDisposed()) {
    return undefined;
  }

  const current = engine.getViewport();
  const clamped = clampCanvasZoom(nextZoom);
  const next = zoomViewport(current, clamped, anchorScreen);
  return engine.setViewport(next);
}

export function zoomEditorBy(
  engine: EditorEngine,
  factor: number,
  anchorScreen?: ScreenPointPx
): ViewportState | undefined {
  if (engine.isDisposed()) {
    return undefined;
  }

  return zoomEditorAt(engine, engine.getViewport().zoom * factor, anchorScreen);
}

export function panEditorBy(
  engine: EditorEngine,
  deltaXPx: number,
  deltaYPx: number
): ViewportState | undefined {
  if (engine.isDisposed()) {
    return undefined;
  }

  return engine.setViewport(panViewport(engine.getViewport(), deltaXPx, deltaYPx));
}

/**
 * Returns the centre of the last measured viewport, if the canvas has reported
 * its size to the engine.
 */
export function getViewportCenterAnchor(
  viewport: ViewportState
): ScreenPointPx | undefined {
  if (
    viewport.widthPx === undefined ||
    viewport.heightPx === undefined ||
    viewport.widthPx <= 0 ||
    viewport.heightPx <= 0
  ) {
    return undefined;
  }

  return {
    xPx: viewport.widthPx / 2,
    yPx: viewport.heightPx / 2
  };
}
