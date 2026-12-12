import { useCallback, useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import type Konva from "konva";
import type { KonvaEventObject } from "konva/lib/Node";
import {
  screenPxToMm,
  type CommandError,
  type EditorEngine,
  type EditorSnapshot,
  type PointMm,
  type ViewportState
} from "@clothing-studio/canvas-core";
import type { DesignObject } from "@clothing-studio/design-types";
import {
  getMarqueeRectMm,
  getObjectTransform,
  getObjectTransforms,
  getRotationDeltaDegrees,
  getTransformIdsInRect,
  unwrapRotationDelta,
  type MarqueeRectMm,
  type ObjectTransformMm,
  type PrintAreaOffsetMm,
  type ResizeHandle,
  type SelectionBoxMm
} from "./objectTransforms";
import {
  commitTransforms,
  createTransformSession,
  updateTransformSession,
  type TransformSession
} from "./transformSession";

export type TransformPointerEvent = KonvaEventObject<MouseEvent | TouchEvent>;

export interface TransformInteractionOptions {
  readonly engine: EditorEngine;
  readonly stageRef: RefObject<Konva.Stage | null>;
  readonly snapshot: EditorSnapshot;
  readonly pxPerMm: number;
  readonly objects: readonly DesignObject[];
  readonly offsets: ReadonlyMap<string, PrintAreaOffsetMm>;
  readonly onCommandError?: ((error: CommandError) => void) | undefined;
}

export interface TransformInteractionResult {
  readonly previewTransforms: readonly ObjectTransformMm[] | undefined;
  readonly marqueeRectMm: MarqueeRectMm | undefined;
  /**
   * Control frame for the overlay during a rotation. It stays centred on the
   * session pivot and rotates with the gesture, so the rotation handle never
   * drifts away from the pivot actually used for the transform.
   */
  readonly overlayBox: SelectionBoxMm | undefined;
  readonly beginObjectPointerDown: (
    event: TransformPointerEvent,
    objectId: string
  ) => void;
  readonly beginResizeHandle: (
    handle: ResizeHandle,
    event: TransformPointerEvent
  ) => void;
  readonly beginRotationHandle: (event: TransformPointerEvent) => void;
  readonly beginMarquee: (event: KonvaEventObject<MouseEvent>) => void;
  readonly cancelInteraction: () => void;
}

interface ClientPoint {
  readonly x: number;
  readonly y: number;
}

interface ActiveBase {
  readonly viewport: ViewportState;
  readonly pxPerMm: number;
  readonly activeViewId: string;
  readonly document: EditorSnapshot["document"];
}

interface ActiveTransform extends ActiveBase {
  readonly kind: "transform";
  readonly session: TransformSession;
  readonly selectionIds: readonly string[];
}

interface ActiveMarquee extends ActiveBase {
  readonly kind: "marquee";
  readonly startViewMm: PointMm;
  readonly additive: boolean;
  readonly baseSelection: readonly string[];
  readonly transforms: readonly ObjectTransformMm[];
  readonly offsets: ReadonlyMap<string, PrintAreaOffsetMm>;
}

type ActiveInteraction = ActiveTransform | ActiveMarquee;

const ROTATION_SNAP_DEGREES = 15;

/**
 * Screen-space movement required before a move gesture changes geometry.
 * Converted through the current scale, so it is independent of canvas zoom.
 */
export const TRANSFORM_DRAG_THRESHOLD_PX = 3;

function isTouchEvent(event: Event): event is TouchEvent {
  return "touches" in event;
}

function readClientPoint(event: Event): ClientPoint | undefined {
  if (isTouchEvent(event)) {
    const first = event.touches[0];
    return first ? { x: first.clientX, y: first.clientY } : undefined;
  }

  if ("clientX" in event && "clientY" in event) {
    const mouse = event as MouseEvent;
    return Number.isFinite(mouse.clientX) && Number.isFinite(mouse.clientY)
      ? { x: mouse.clientX, y: mouse.clientY }
      : undefined;
  }

  return undefined;
}

function readModifiers(event: Event): {
  readonly shift: boolean;
  readonly additive: boolean;
} {
  if (!("shiftKey" in event)) {
    return { shift: false, additive: false };
  }

  const mouse = event as MouseEvent;
  return {
    shift: mouse.shiftKey,
    additive: mouse.shiftKey || mouse.ctrlKey || mouse.metaKey
  };
}

function readEventClientPoint(
  event: TransformPointerEvent
): ClientPoint | undefined {
  const native = event.evt;

  if (isTouchEvent(native)) {
    const touch = native.touches[0];
    return touch ? { x: touch.clientX, y: touch.clientY } : undefined;
  }

  return Number.isFinite(native.clientX) && Number.isFinite(native.clientY)
    ? { x: native.clientX, y: native.clientY }
    : undefined;
}

/**
 * Tolerance for deciding whether a finished gesture changed geometry.
 *
 * Zero-delta gestures already return the initial transforms verbatim (see
 * `updateTransformSession`), so this only absorbs residual floating-point
 * round-trip noise (~1e-13 mm at canvas-scale coordinates after rotation
 * trig). 1e-9 is several orders of magnitude above that noise and far below
 * a meaningful change: a single screen pixel is at least ~1e-3 mm at the
 * maximum zoom, and the smallest valid object dimension is far larger still.
 * Real small transformations (for example a 1 px resize, which is
 * intentionally threshold-free) are therefore still committed (L1).
 */
const TRANSFORM_EQUAL_EPSILON = 1e-9;

function numbersEqual(first: number, second: number): boolean {
  return Math.abs(first - second) <= TRANSFORM_EQUAL_EPSILON;
}

function transformsEqual(
  first: readonly ObjectTransformMm[],
  second: readonly ObjectTransformMm[]
): boolean {
  if (first.length !== second.length) {
    return false;
  }

  return first.every((transform, index) => {
    const other = second[index];
    return (
      other !== undefined &&
      transform.objectId === other.objectId &&
      transform.printAreaId === other.printAreaId &&
      numbersEqual(transform.xMm, other.xMm) &&
      numbersEqual(transform.yMm, other.yMm) &&
      numbersEqual(transform.widthMm, other.widthMm) &&
      numbersEqual(transform.heightMm, other.heightMm) &&
      numbersEqual(transform.rotationDegrees, other.rotationDegrees)
    );
  });
}

function viewportEqual(first: ViewportState, second: ViewportState): boolean {
  return (
    first.zoom === second.zoom &&
    first.panX === second.panX &&
    first.panY === second.panY &&
    first.widthPx === second.widthPx &&
    first.heightPx === second.heightPx
  );
}

/**
 * Owns transient transform gestures for the editor canvas.
 *
 * All movement, resizing, and rotation stay in React state until the pointer is
 * released. The engine then receives exactly one command, so every completed
 * gesture is one undo entry. Cancellation (Escape, pointer cancel, a second
 * touch, an engine/view change) discards the preview without touching the
 * document or history.
 */
export function useTransformInteraction({
  engine,
  stageRef,
  snapshot,
  pxPerMm,
  objects,
  offsets,
  onCommandError
}: TransformInteractionOptions): TransformInteractionResult {
  const [previewTransforms, setPreviewTransforms] = useState<
    readonly ObjectTransformMm[] | undefined
  >(undefined);
  const [marqueeRectMm, setMarqueeRectMm] = useState<MarqueeRectMm | undefined>(
    undefined
  );

  const activeRef = useRef<ActiveInteraction | null>(null);
  const previewRef = useRef<readonly ObjectTransformMm[] | undefined>(
    undefined
  );
  const marqueeRectRef = useRef<MarqueeRectMm | undefined>(undefined);
  const lastRotationDeltaRef = useRef(0);
  // Rotation delta actually applied to preview geometry (after Shift
  // snapping). The rotate overlay must follow this value, not the raw
  // pointer delta, so the control frame never diverges from the preview (L2).
  const appliedRotationDeltaRef = useRef(0);
  const removeWindowListenersRef = useRef<(() => void) | null>(null);

  const clientToViewMm = useCallback(
    (
      client: ClientPoint,
      viewport: ViewportState,
      scalePxPerMm: number
    ): PointMm | undefined => {
      const container = stageRef.current?.container();
      if (!container) {
        return undefined;
      }

      const rect = container.getBoundingClientRect();

      try {
        return screenPxToMm(
          { xPx: client.x - rect.left, yPx: client.y - rect.top },
          viewport,
          scalePxPerMm
        );
      } catch {
        return undefined;
      }
    },
    [stageRef]
  );

  const setPreview = useCallback(
    (transforms: readonly ObjectTransformMm[] | undefined): void => {
      previewRef.current = transforms;
      setPreviewTransforms(transforms);
    },
    []
  );

  const removeWindowListeners = useCallback((): void => {
    removeWindowListenersRef.current?.();
    removeWindowListenersRef.current = null;
  }, []);

  const cancelInteraction = useCallback((): void => {
    activeRef.current = null;
    marqueeRectRef.current = undefined;
    lastRotationDeltaRef.current = 0;
    appliedRotationDeltaRef.current = 0;
    removeWindowListeners();
    setPreview(undefined);
    setMarqueeRectMm(undefined);
  }, [removeWindowListeners, setPreview]);

  const computeTransformPreview = useCallback(
    (
      active: ActiveTransform,
      pointerViewMm: PointMm,
      shiftKey: boolean
    ): readonly ObjectTransformMm[] => {
      let rotationDelta = 0;

      if (active.session.mode === "move") {
        const scalePxPerMm = active.pxPerMm * active.viewport.zoom;
        const thresholdMm =
          scalePxPerMm > 0
            ? TRANSFORM_DRAG_THRESHOLD_PX / scalePxPerMm
            : Number.POSITIVE_INFINITY;
        const distanceMm = Math.hypot(
          pointerViewMm.xMm - active.session.startPointerViewMm.xMm,
          pointerViewMm.yMm - active.session.startPointerViewMm.yMm
        );

        if (distanceMm < thresholdMm) {
          return active.session.initialTransforms;
        }
      }

      if (active.session.mode === "rotate") {
        const rawDelta = getRotationDeltaDegrees(
          {
            xMm: active.session.box.centerXMm,
            yMm: active.session.box.centerYMm
          },
          active.session.startPointerViewMm,
          pointerViewMm
        );
        const unwrapped = unwrapRotationDelta(
          rawDelta,
          lastRotationDeltaRef.current
        );
        lastRotationDeltaRef.current = unwrapped;
        rotationDelta = shiftKey
          ? Math.round(unwrapped / ROTATION_SNAP_DEGREES) *
            ROTATION_SNAP_DEGREES
          : unwrapped;
        appliedRotationDeltaRef.current = rotationDelta;
      }

      return updateTransformSession(
        active.session,
        pointerViewMm,
        rotationDelta
      );
    },
    []
  );

  const finishTransform = useCallback(
    (pointerViewMm: PointMm | undefined, shiftKey: boolean): void => {
      const active = activeRef.current;

      if (!active || active.kind !== "transform") {
        return;
      }

      const finalTransforms = pointerViewMm
        ? computeTransformPreview(active, pointerViewMm, shiftKey)
        : (previewRef.current ?? active.session.initialTransforms);

      activeRef.current = null;
      lastRotationDeltaRef.current = 0;
      appliedRotationDeltaRef.current = 0;
      removeWindowListeners();
      setPreview(undefined);

      if (
        engine.isDisposed() ||
        transformsEqual(finalTransforms, active.session.initialTransforms)
      ) {
        return;
      }

      const result = commitTransforms(engine, finalTransforms);
      if (!result.ok && result.error) {
        onCommandError?.(result.error);
      }
    },
    [
      computeTransformPreview,
      engine,
      onCommandError,
      removeWindowListeners,
      setPreview
    ]
  );

  const finishMarquee = useCallback((): void => {
    const active = activeRef.current;

    if (!active || active.kind !== "marquee") {
      return;
    }

    const rect = marqueeRectRef.current;
    activeRef.current = null;
    marqueeRectRef.current = undefined;
    removeWindowListeners();
    setMarqueeRectMm(undefined);

    if (!rect || engine.isDisposed()) {
      return;
    }

    const ids = getTransformIdsInRect(active.transforms, active.offsets, rect);
    const next = active.additive
      ? [...new Set([...active.baseSelection, ...ids])]
      : ids;

    engine.selectObjects(next);
  }, [engine, removeWindowListeners]);

  const attachWindowListeners = useCallback((): void => {
    removeWindowListeners();

    const handleMove = (event: Event): void => {
      const active = activeRef.current;
      if (!active) {
        return;
      }

      // A pointer event with no pressed buttons means the release happened
      // outside our listeners (for example, outside the browser window).
      // Abandon the gesture instead of letting a later, unrelated pointerup
      // commit it (F-01).
      if ("buttons" in event && (event as MouseEvent).buttons === 0) {
        cancelInteraction();
        return;
      }

      if (isTouchEvent(event) && event.touches.length >= 2) {
        // A second finger turns the gesture into a pinch: abandon the object
        // interaction so pinch-zoom never drags or resizes an object (R-012).
        cancelInteraction();
        return;
      }

      const client = readClientPoint(event);
      if (!client) {
        return;
      }

      if (active.kind === "marquee") {
        const pointer = clientToViewMm(
          client,
          active.viewport,
          active.pxPerMm
        );
        if (pointer) {
          const rect = getMarqueeRectMm(active.startViewMm, pointer);
          marqueeRectRef.current = rect;
          setMarqueeRectMm(rect);
        }
        return;
      }

      const pointer = clientToViewMm(
        client,
        active.viewport,
        active.pxPerMm
      );
      if (!pointer) {
        return;
      }

      setPreview(
        computeTransformPreview(active, pointer, readModifiers(event).shift)
      );
    };

    const handleUp = (event: Event): void => {
      const active = activeRef.current;
      if (!active) {
        return;
      }

      if (isTouchEvent(event) && event.touches.length > 0) {
        // A finger remains: this was not the end of the gesture.
        return;
      }

      if (active.kind === "marquee") {
        finishMarquee();
        return;
      }

      const client = readClientPoint(event);
      const pointer = client
        ? clientToViewMm(client, active.viewport, active.pxPerMm)
        : undefined;
      finishTransform(pointer, readModifiers(event).shift);
    };

    const handleTouchStart = (event: TouchEvent): void => {
      if (event.touches.length >= 2) {
        cancelInteraction();
      }
    };

    // Any new pointer press means the previous gesture lost its pointer.
    // Capture phase runs before the target's own handler, so a handle press
    // cancels the old session and may then start a new one.
    const handlePointerDown = (): void => {
      cancelInteraction();
    };

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        cancelInteraction();
      }
    };

    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    window.addEventListener("pointercancel", cancelInteraction);
    window.addEventListener("pointerdown", handlePointerDown, true);
    window.addEventListener("touchmove", handleMove, { passive: true });
    window.addEventListener("touchend", handleUp);
    window.addEventListener("touchcancel", cancelInteraction);
    window.addEventListener("touchstart", handleTouchStart);
    window.addEventListener("blur", cancelInteraction);
    window.addEventListener("keydown", handleKeyDown);

    removeWindowListenersRef.current = () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
      window.removeEventListener("pointercancel", cancelInteraction);
      window.removeEventListener("pointerdown", handlePointerDown, true);
      window.removeEventListener("touchmove", handleMove);
      window.removeEventListener("touchend", handleUp);
      window.removeEventListener("touchcancel", cancelInteraction);
      window.removeEventListener("touchstart", handleTouchStart);
      window.removeEventListener("blur", cancelInteraction);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [
    cancelInteraction,
    clientToViewMm,
    computeTransformPreview,
    finishMarquee,
    finishTransform,
    pxPerMm,
    removeWindowListeners,
    setPreview,
    snapshot.viewport
  ]);

  const beginTransform = useCallback(
    (
      mode: TransformSession["mode"],
      handle: ResizeHandle | undefined,
      event: TransformPointerEvent,
      transforms: readonly ObjectTransformMm[],
      selectionIds: readonly string[]
    ): void => {
      if (engine.isDisposed()) {
        return;
      }

      // Only the primary button starts object transforms; middle-button
      // presses belong to canvas panning (R-013).
      if ("button" in event.evt && event.evt.button !== 0) {
        return;
      }

      // Multi-touch belongs to pinch navigation, never to object transforms
      // (R-012).
      if (isTouchEvent(event.evt) && event.evt.touches.length > 1) {
        return;
      }

      const client = readEventClientPoint(event);
      if (!client) {
        return;
      }

      const viewport = engine.getViewport();
      const pointer = clientToViewMm(client, viewport, pxPerMm);
      if (!pointer) {
        return;
      }

      const session = createTransformSession(
        mode,
        handle,
        pointer,
        transforms,
        offsets
      );
      if (!session) {
        return;
      }

      cancelInteraction();
      activeRef.current = {
        kind: "transform",
        session,
        viewport,
        pxPerMm,
        activeViewId: snapshot.state.activeViewId,
        document: snapshot.document,
        selectionIds
      };
      lastRotationDeltaRef.current = 0;
      appliedRotationDeltaRef.current = 0;
      attachWindowListeners();
    },
    [
      attachWindowListeners,
      cancelInteraction,
      clientToViewMm,
      engine,
      offsets,
      pxPerMm,
      snapshot.document,
      snapshot.state.activeViewId
    ]
  );

  const beginObjectPointerDown = useCallback(
    (event: TransformPointerEvent, objectId: string): void => {
      if (engine.isDisposed()) {
        return;
      }

      const object = objects.find((candidate) => candidate.id === objectId);
      if (!object) {
        return;
      }

      const modifiers = readModifiers(event.evt);
      const selected = new Set(engine.getSelection());

      if (modifiers.additive) {
        if (selected.has(objectId)) {
          selected.delete(objectId);
        } else {
          selected.add(objectId);
        }
        engine.selectObjects([...selected]);
        return;
      }

      if (!selected.has(objectId)) {
        selected.clear();
        selected.add(objectId);
        engine.selectObjects([...selected]);
      }

      if (object.locked) {
        return;
      }

      const movable = objects
        .filter(
          (candidate) =>
            selected.has(candidate.id) &&
            !candidate.locked &&
            candidate.visible
        )
        .map(getObjectTransform);

      if (movable.length === 0) {
        return;
      }

      beginTransform("move", undefined, event, movable, [...selected]);
    },
    [beginTransform, engine, objects]
  );

  const getSelectedTransformSets = useCallback((): {
    readonly selectedIds: string[];
    readonly movableTransforms: ObjectTransformMm[];
  } => {
    const selected = new Set(engine.getSelection());
    const movableTransforms = objects
      .filter(
        (object) =>
          selected.has(object.id) && !object.locked && object.visible
      )
      .map(getObjectTransform);

    return {
      selectedIds: [...selected],
      movableTransforms
    };
  }, [engine, objects]);

  const beginResizeHandle = useCallback(
    (handle: ResizeHandle, event: TransformPointerEvent): void => {
      const sets = getSelectedTransformSets();

      if (sets.movableTransforms.length === 0) {
        return;
      }

      beginTransform(
        "resize",
        handle,
        event,
        sets.movableTransforms,
        sets.selectedIds
      );
    },
    [beginTransform, getSelectedTransformSets]
  );

  const beginRotationHandle = useCallback(
    (event: TransformPointerEvent): void => {
      const sets = getSelectedTransformSets();

      if (sets.movableTransforms.length === 0) {
        return;
      }

      beginTransform(
        "rotate",
        undefined,
        event,
        sets.movableTransforms,
        sets.selectedIds
      );
    },
    [beginTransform, getSelectedTransformSets]
  );

  const beginMarquee = useCallback(
    (event: KonvaEventObject<MouseEvent>): void => {
      if (engine.isDisposed() || event.evt.button !== 0) {
        return;
      }

      const client = readEventClientPoint(event);
      if (!client) {
        return;
      }

      const viewport = engine.getViewport();
      const pointer = clientToViewMm(client, viewport, pxPerMm);
      if (!pointer) {
        return;
      }

      cancelInteraction();
      activeRef.current = {
        kind: "marquee",
        startViewMm: pointer,
        additive: readModifiers(event.evt).shift,
        baseSelection: [...engine.getSelection()],
        transforms: getObjectTransforms(
          objects.filter((object) => object.visible)
        ),
        offsets,
        viewport,
        pxPerMm,
        activeViewId: snapshot.state.activeViewId,
        document: snapshot.document
      };
      marqueeRectRef.current = getMarqueeRectMm(pointer, pointer);
      setMarqueeRectMm(getMarqueeRectMm(pointer, pointer));
      attachWindowListeners();
    },
    [
      attachWindowListeners,
      cancelInteraction,
      clientToViewMm,
      engine,
      objects,
      offsets,
      pxPerMm,
      snapshot.document,
      snapshot.state.activeViewId
    ]
  );

  // Any external change to the document, view, selection, viewport, or scale
  // invalidates the captured geometry of an in-progress gesture.
  useEffect(() => {
    const active = activeRef.current;

    if (!active) {
      return;
    }

    const selectionChanged =
      active.kind === "transform" &&
      (active.selectionIds.length !== engine.getSelection().length ||
        active.selectionIds.some(
          (id) => !engine.getSelection().includes(id)
        ));

    if (
      active.activeViewId !== snapshot.state.activeViewId ||
      !viewportEqual(active.viewport, snapshot.viewport) ||
      active.pxPerMm !== pxPerMm ||
      active.document !== snapshot.document ||
      selectionChanged
    ) {
      cancelInteraction();
    }
  }, [
    cancelInteraction,
    engine,
    pxPerMm,
    snapshot.document,
    snapshot.state.activeViewId,
    snapshot.viewport
  ]);

  useEffect(
    () => () => {
      cancelInteraction();
    },
    [cancelInteraction]
  );

  const activeForRender = activeRef.current;
  const overlayBox: SelectionBoxMm | undefined =
    activeForRender &&
    activeForRender.kind === "transform" &&
    activeForRender.session.mode === "rotate"
      ? {
          ...activeForRender.session.box,
          rotationDegrees:
            activeForRender.session.box.rotationDegrees +
            appliedRotationDeltaRef.current
        }
      : undefined;

  return {
    previewTransforms,
    marqueeRectMm,
    overlayBox,
    beginObjectPointerDown,
    beginResizeHandle,
    beginRotationHandle,
    beginMarquee,
    cancelInteraction
  };
}
