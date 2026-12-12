import { useCallback, useEffect, useRef } from "react";
import type { RefObject } from "react";
import type Konva from "konva";
import type { KonvaEventObject } from "konva/lib/Node";
import {
  panViewport,
  zoomViewport,
  type EditorEngine,
  type ScreenPointPx,
  type ViewportState
} from "@clothing-studio/canvas-core";
import { clampCanvasZoom } from "../renderer/transform";

export interface CanvasGestureOptions {
  readonly engine: EditorEngine;
  readonly stageRef: RefObject<Konva.Stage | null>;
  readonly onBackgroundPointerDown?: (() => void) | undefined;
  readonly onBackgroundMarqueeStart?:
    | ((event: KonvaEventObject<MouseEvent>) => void)
    | undefined;
  readonly onPanningChange?: ((isPanning: boolean) => void) | undefined;
}

export interface CanvasGestureHandlers {
  readonly onWheel: (event: KonvaEventObject<WheelEvent>) => void;
  readonly onMouseDown: (event: KonvaEventObject<MouseEvent>) => void;
  readonly onTouchStart: (event: KonvaEventObject<TouchEvent>) => void;
  readonly onTouchMove: (event: KonvaEventObject<TouchEvent>) => void;
  readonly onTouchEnd: (event: KonvaEventObject<TouchEvent>) => void;
  readonly onTouchCancel: (event: KonvaEventObject<TouchEvent>) => void;
}

interface TouchPanGesture {
  readonly mode: "pan";
  readonly startClientX: number;
  readonly startClientY: number;
  readonly startViewport: ViewportState;
}

interface TouchPinchGesture {
  readonly mode: "pinch";
  readonly startDistance: number;
  readonly startMid: ScreenPointPx;
  readonly startViewport: ViewportState;
}

type TouchGesture = TouchPanGesture | TouchPinchGesture;

function getTouchDistance(first: Touch, second: Touch): number {
  return Math.hypot(
    second.clientX - first.clientX,
    second.clientY - first.clientY
  );
}

function clampPanValue(value: number): number {
  return Number.isFinite(value) ? value : 0;
}

/**
 * Provides stage-level wheel, mouse-pan and touch-pan/pinch gestures.
 *
 * Viewport changes are written through the engine so viewport state never
 * leaks into the canonical design document. Window listeners used for mouse
 * panning are removed on gesture end, engine change, and component unmount.
 */
export function useCanvasGestures({
  engine,
  stageRef,
  onBackgroundPointerDown,
  onBackgroundMarqueeStart,
  onPanningChange
}: CanvasGestureOptions): CanvasGestureHandlers {
  const windowCleanupRef = useRef<(() => void) | null>(null);
  const touchGestureRef = useRef<TouchGesture | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
      const cleanup = windowCleanupRef.current;
      windowCleanupRef.current = null;
      cleanup?.();
      touchGestureRef.current = null;
      onPanningChange?.(false);
    };
  }, [engine]);

  const startWindowPan = useCallback(
    (startClientX: number, startClientY: number): void => {
      if (engine.isDisposed()) {
        return;
      }

      windowCleanupRef.current?.();

      const startViewport = engine.getViewport();

      function stopPan(): void {
        window.removeEventListener("pointermove", handlePointerMove);
        window.removeEventListener("pointerup", stopPan);
        window.removeEventListener("pointercancel", stopPan);
        window.removeEventListener("blur", stopPan);

        if (windowCleanupRef.current === stopPan) {
          windowCleanupRef.current = null;
        }

        if (mountedRef.current) {
          onPanningChange?.(false);
        }
      }

      function handlePointerMove(event: PointerEvent): void {
        if (engine.isDisposed()) {
          stopPan();
          return;
        }

        const panX = clampPanValue(
          startViewport.panX + (event.clientX - startClientX)
        );
        const panY = clampPanValue(
          startViewport.panY + (event.clientY - startClientY)
        );

        engine.setViewport({ panX, panY });
      }

      windowCleanupRef.current = stopPan;
      window.addEventListener("pointermove", handlePointerMove);
      window.addEventListener("pointerup", stopPan);
      window.addEventListener("pointercancel", stopPan);
      window.addEventListener("blur", stopPan);
      onPanningChange?.(true);
    },
    [engine, onPanningChange]
  );

  const handleWheel = useCallback(
    (event: KonvaEventObject<WheelEvent>): void => {
      if (engine.isDisposed()) {
        return;
      }

      const pointer = stageRef.current?.getPointerPosition();
      const deltaY = event.evt.deltaY;

      if (!pointer || !Number.isFinite(deltaY) || deltaY === 0) {
        return;
      }

      event.evt.preventDefault();
      event.cancelBubble = true;

      const viewport = engine.getViewport();
      const nextZoom = clampCanvasZoom(
        viewport.zoom * Math.exp(-deltaY * 0.0015)
      );

      if (nextZoom === viewport.zoom) {
        return;
      }

      engine.setViewport(
        zoomViewport(viewport, nextZoom, {
          xPx: pointer.x,
          yPx: pointer.y
        })
      );
    },
    [engine, stageRef]
  );

  const handleMouseDown = useCallback(
    (event: KonvaEventObject<MouseEvent>): void => {
      if (engine.isDisposed()) {
        return;
      }

      const stage = stageRef.current;
      const isMiddleButton = event.evt.button === 1;
      const isLeftButton = event.evt.button === 0;
      const isBackground = event.target === stage;

      if (!isMiddleButton && !(isLeftButton && isBackground)) {
        return;
      }

      if (isBackground && isLeftButton) {
        // A modifier + left drag starts a marquee instead of panning:
        // Shift is additive, Ctrl/Cmd replaces the selection. Plain drag
        // keeps panning.
        const wantsMarquee =
          (event.evt.shiftKey || event.evt.ctrlKey || event.evt.metaKey) &&
          onBackgroundMarqueeStart;

        if (wantsMarquee) {
          event.evt.preventDefault();
          event.cancelBubble = true;
          onBackgroundMarqueeStart(event);
          return;
        }

        onBackgroundPointerDown?.();
      }

      event.evt.preventDefault();
      event.cancelBubble = true;
      startWindowPan(event.evt.clientX, event.evt.clientY);
    },
    [
      engine,
      onBackgroundMarqueeStart,
      onBackgroundPointerDown,
      stageRef,
      startWindowPan
    ]
  );

  const getStagePoint = useCallback(
    (clientX: number, clientY: number): ScreenPointPx | undefined => {
      const container = stageRef.current?.container();
      if (!container) {
        return undefined;
      }

      const rect = container.getBoundingClientRect();
      return {
        xPx: clientX - rect.left,
        yPx: clientY - rect.top
      };
    },
    [stageRef]
  );

  const handleTouchStart = useCallback(
    (event: KonvaEventObject<TouchEvent>): void => {
      if (engine.isDisposed()) {
        return;
      }

      const touches = event.evt.touches;

      if (touches.length >= 2) {
        const first = touches[0];
        const second = touches[1];

        if (!first || !second) {
          return;
        }

        const firstPoint = getStagePoint(first.clientX, first.clientY);
        const secondPoint = getStagePoint(second.clientX, second.clientY);
        const distance = getTouchDistance(first, second);

        if (!firstPoint || !secondPoint || distance <= 0) {
          return;
        }

        touchGestureRef.current = {
          mode: "pinch",
          startDistance: distance,
          startMid: {
            xPx: (firstPoint.xPx + secondPoint.xPx) / 2,
            yPx: (firstPoint.yPx + secondPoint.yPx) / 2
          },
          startViewport: engine.getViewport()
        };
        onPanningChange?.(false);
        event.evt.preventDefault();
        return;
      }

      const first = touches[0];

      if (!first || event.target !== stageRef.current) {
        return;
      }

      onBackgroundPointerDown?.();
      touchGestureRef.current = {
        mode: "pan",
        startClientX: first.clientX,
        startClientY: first.clientY,
        startViewport: engine.getViewport()
      };
      onPanningChange?.(true);
      event.evt.preventDefault();
    },
    [
      engine,
      getStagePoint,
      onBackgroundPointerDown,
      onPanningChange,
      stageRef
    ]
  );

  const handleTouchMove = useCallback(
    (event: KonvaEventObject<TouchEvent>): void => {
      const gesture = touchGestureRef.current;

      if (!gesture || engine.isDisposed()) {
        return;
      }

      const touches = event.evt.touches;

      if (gesture.mode === "pinch") {
        const first = touches[0];
        const second = touches[1];

        if (!first || !second) {
          return;
        }

        const firstPoint = getStagePoint(first.clientX, first.clientY);
        const secondPoint = getStagePoint(second.clientX, second.clientY);
        const distance = getTouchDistance(first, second);

        if (!firstPoint || !secondPoint || distance <= 0) {
          return;
        }

        const nextZoom = clampCanvasZoom(
          gesture.startViewport.zoom * (distance / gesture.startDistance)
        );
        const zoomed = zoomViewport(
          gesture.startViewport,
          nextZoom,
          gesture.startMid
        );
        const currentMid = {
          xPx: (firstPoint.xPx + secondPoint.xPx) / 2,
          yPx: (firstPoint.yPx + secondPoint.yPx) / 2
        };
        const panned = panViewport(
          zoomed,
          currentMid.xPx - gesture.startMid.xPx,
          currentMid.yPx - gesture.startMid.yPx
        );

        engine.setViewport(panned);
        event.evt.preventDefault();
        return;
      }

      const first = touches[0];
      if (!first) {
        return;
      }

      engine.setViewport({
        panX: gesture.startViewport.panX + (first.clientX - gesture.startClientX),
        panY: gesture.startViewport.panY + (first.clientY - gesture.startClientY)
      });
      event.evt.preventDefault();
    },
    [engine, getStagePoint]
  );

  const handleTouchEnd = useCallback(
    (event: KonvaEventObject<TouchEvent>): void => {
      if (event.evt.touches.length === 0) {
        touchGestureRef.current = null;
        onPanningChange?.(false);
        return;
      }

      if (event.evt.touches.length < 2) {
        touchGestureRef.current = null;
        onPanningChange?.(false);
      }
    },
    [onPanningChange]
  );

  return {
    onWheel: handleWheel,
    onMouseDown: handleMouseDown,
    onTouchStart: handleTouchStart,
    onTouchMove: handleTouchMove,
    onTouchEnd: handleTouchEnd,
    onTouchCancel: handleTouchEnd
  };
}
