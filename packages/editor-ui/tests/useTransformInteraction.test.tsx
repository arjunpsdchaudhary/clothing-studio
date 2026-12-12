// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest";
import type Konva from "konva";
import { act, cleanup, renderHook } from "@testing-library/react";
import type {
  CommandError,
  EditorEngine,
  EditorSnapshot
} from "@clothing-studio/canvas-core";
import { createEditorEngine } from "@clothing-studio/canvas-core";
import type { DesignObject } from "@clothing-studio/design-types";
import { useEditorSnapshot } from "../src";
import type { PrintAreaOffsetMm } from "../src/interaction/objectTransforms";
import {
  getObjectTransform,
  getRotationHandlePointMm,
  getSelectionBoxMm,
  getSelectionHandlePointMm
} from "../src/interaction/objectTransforms";
import {
  useTransformInteraction,
  type TransformInteractionResult,
  type TransformPointerEvent
} from "../src/interaction/useTransformInteraction";
import { getSelectionBoxForTransforms } from "../src/interaction/transformSession";
import { createTestDocument, createTestEngine, testTemplate } from "./fixtures";

afterEach(cleanup);

interface FakeTouch {
  readonly clientX: number;
  readonly clientY: number;
}

interface FakeStage {
  readonly container: () => {
    readonly getBoundingClientRect: () => DOMRect;
  };
}

const stage: FakeStage = {
  container: () => ({
    getBoundingClientRect: () => new DOMRect(0, 0, 800, 600)
  })
};

const stageRef = { current: stage as unknown as Konva.Stage };

function pointerDown(
  clientX: number,
  clientY: number,
  options: {
    readonly button?: number;
    readonly shiftKey?: boolean;
    readonly ctrlKey?: boolean;
  } = {}
): TransformPointerEvent {
  return {
    evt: {
      button: options.button ?? 0,
      clientX,
      clientY,
      shiftKey: options.shiftKey ?? false,
      ctrlKey: options.ctrlKey ?? false
    },
    target: {},
    cancelBubble: false
  } as unknown as TransformPointerEvent;
}

function touchStart(
  touches: readonly FakeTouch[]
): TransformPointerEvent {
  return {
    evt: { button: 0, touches },
    target: {},
    cancelBubble: false
  } as unknown as TransformPointerEvent;
}

function dispatchPointerMove(
  clientX: number,
  clientY: number,
  options: { readonly shiftKey?: boolean } = {}
): void {
  act(() => {
    window.dispatchEvent(
      new MouseEvent("pointermove", {
        clientX,
        clientY,
        buttons: 1,
        shiftKey: options.shiftKey ?? false
      } satisfies MouseEventInit)
    );
  });
}

function dispatchPointerMoveWithoutButton(
  clientX: number,
  clientY: number
): void {
  act(() => {
    window.dispatchEvent(
      new MouseEvent("pointermove", { clientX, clientY, buttons: 0 })
    );
  });
}

function dispatchPointerDown(clientX: number, clientY: number): void {
  act(() => {
    window.dispatchEvent(
      new MouseEvent("pointerdown", { clientX, clientY, buttons: 1 })
    );
  });
}

function dispatchPointerUp(
  clientX: number,
  clientY: number,
  options: { readonly shiftKey?: boolean } = {}
): void {
  act(() => {
    window.dispatchEvent(
      new MouseEvent("pointerup", {
        clientX,
        clientY,
        shiftKey: options.shiftKey ?? false
      } satisfies MouseEventInit)
    );
  });
}

function dispatchTouch(type: string, touches: readonly FakeTouch[]): void {
  act(() => {
    const event = new Event(type);
    Object.defineProperty(event, "touches", { value: touches });
    window.dispatchEvent(event);
  });
}

function dispatchEscape(): void {
  act(() => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
  });
}

function activeViewObjects(engine: EditorEngine): DesignObject[] {
  const snapshot = engine.getSnapshot();
  return (
    snapshot.document.views.find(
      (view) => view.id === snapshot.state.activeViewId
    )?.objects ?? []
  );
}

function activeOffsets(engine: EditorEngine): Map<string, PrintAreaOffsetMm> {
  const activeViewId = engine.getActiveViewId();
  const garmentView = testTemplate.views.find(
    (view) => view.id === activeViewId
  );
  return new Map(
    (garmentView?.printAreas ?? []).map((area) => [
      area.id,
      { xMm: area.xMm, yMm: area.yMm }
    ])
  );
}

function useHarness(
  engine: EditorEngine,
  onCommandError?: (error: CommandError) => void
): TransformInteractionResult {
  const snapshot = useEditorSnapshot(engine);

  return useTransformInteraction({
    engine,
    stageRef,
    snapshot,
    pxPerMm: 1,
    objects: activeViewObjects(engine),
    offsets: activeOffsets(engine),
    onCommandError
  });
}

function rotatePointAroundPivot(
  pivot: { readonly xMm: number; readonly yMm: number },
  point: { readonly xMm: number; readonly yMm: number },
  degrees: number
): { xMm: number; yMm: number } {
  const radians = (degrees * Math.PI) / 180;
  const dx = point.xMm - pivot.xMm;
  const dy = point.yMm - pivot.yMm;

  return {
    xMm: pivot.xMm + dx * Math.cos(radians) - dy * Math.sin(radians),
    yMm: pivot.yMm + dx * Math.sin(radians) + dy * Math.cos(radians)
  };
}

/**
 * Hook harness with stable-identity `objects`, `offsets`, and viewport:
 * rerenders change only the supplied snapshot fields, so no incidental
 * dependency (new offsets map, new viewport clone from an engine event)
 * can recreate the interaction callbacks and mask a stale snapshot closure.
 */
function renderStableSnapshotHook(engine: EditorEngine) {
  const objects = activeViewObjects(engine);
  const offsets = activeOffsets(engine);
  const initialSnapshot = engine.getSnapshot();

  return {
    ...renderHook(
      ({ snapshot }: { readonly snapshot: EditorSnapshot }) =>
        useTransformInteraction({
          engine,
          stageRef,
          snapshot,
          pxPerMm: 1,
          objects,
          offsets
        }),
      { initialProps: { snapshot: initialSnapshot } }
    ),
    initialSnapshot,
    viewport: initialSnapshot.viewport
  };
}

function findObject(engine: EditorEngine, objectId: string): DesignObject {
  const object = engine
    .getDocument()
    .views.flatMap((view) => view.objects)
    .find((candidate) => candidate.id === objectId);

  if (!object) {
    throw new Error(`Missing object ${objectId}`);
  }

  return object;
}

function geometry(engine: EditorEngine, objectId: string) {
  const object = findObject(engine, objectId);
  return {
    xMm: object.xMm,
    yMm: object.yMm,
    widthMm: object.widthMm,
    heightMm: object.heightMm,
    rotationDegrees: object.rotationDegrees
  };
}

function selectionBoxFor(
  engine: EditorEngine,
  objectIds: readonly string[]
) {
  const box = getSelectionBoxForTransforms(
    objectIds.map((id) => getObjectTransform(findObject(engine, id))),
    activeOffsets(engine)
  );

  if (!box) {
    throw new Error("Expected a selection box");
  }

  return box;
}

function createEngineWithRotatedShape(rotationDegrees: number): EditorEngine {
  const document = createTestDocument();
  const modified = {
    ...document,
    views: document.views.map((view) => ({
      ...view,
      objects: view.objects.map((object) =>
        // Shrink and centre shape-1 so its rotated bounds stay inside the
        // front-chest safe zone at every angle used below.
        object.id === "shape-1"
          ? {
              ...object,
              xMm: 70,
              yMm: 120,
              widthMm: 60,
              heightMm: 30,
              rotationDegrees
            }
          : object
      )
    }))
  };

  return createEditorEngine(modified, {
    garmentTemplate: testTemplate,
    initialViewId: "front"
  });
}

function createEngineWithHidden(objectId: string): EditorEngine {
  const document = createTestDocument();
  const modified = {
    ...document,
    views: document.views.map((view) => ({
      ...view,
      objects: view.objects.map((object) =>
        object.id === objectId ? { ...object, visible: false } : object
      )
    }))
  };

  return createEditorEngine(modified, {
    garmentTemplate: testTemplate,
    initialViewId: "front"
  });
}

describe("object move interaction", () => {
  it("previews without mutating the document and commits one move on release", () => {
    const engine = createTestEngine();
    const { result } = renderHook(() => useHarness(engine));

    act(() => {
      result.current.beginObjectPointerDown(
        pointerDown(100, 100),
        "shape-1"
      );
    });

    dispatchPointerMove(105, 105);

    expect(result.current.previewTransforms?.[0]).toMatchObject({
      objectId: "shape-1",
      xMm: 25,
      yMm: 105
    });
    expect(geometry(engine, "shape-1")).toMatchObject({ xMm: 20, yMm: 100 });
    expect(engine.getHistoryState().undoCount).toBe(0);

    dispatchPointerUp(105, 105);

    expect(geometry(engine, "shape-1")).toMatchObject({ xMm: 25, yMm: 105 });
    expect(engine.getHistoryState().undoCount).toBe(1);
    expect(result.current.previewTransforms).toBeUndefined();

    expect(engine.undo().ok).toBe(true);
    expect(geometry(engine, "shape-1")).toMatchObject({ xMm: 20, yMm: 100 });
    expect(engine.redo().ok).toBe(true);
    expect(geometry(engine, "shape-1")).toMatchObject({ xMm: 25, yMm: 105 });
  });

  it("moves a multi-selection as one undoable batch", () => {
    const engine = createTestEngine();
    act(() => {
      engine.selectObjects(["shape-1", "text-1"]);
    });
    const { result } = renderHook(() => useHarness(engine));

    act(() => {
      result.current.beginObjectPointerDown(
        pointerDown(100, 100),
        "shape-1"
      );
    });
    dispatchPointerMove(103, 105);
    dispatchPointerUp(103, 105);

    expect(engine.getHistoryState().undoCount).toBe(1);
    expect(geometry(engine, "shape-1")).toMatchObject({ xMm: 23, yMm: 105 });
    expect(geometry(engine, "text-1")).toMatchObject({ xMm: 23, yMm: 25 });

    expect(engine.undo().ok).toBe(true);
    expect(geometry(engine, "shape-1")).toMatchObject({ xMm: 20, yMm: 100 });
    expect(geometry(engine, "text-1")).toMatchObject({ xMm: 20, yMm: 20 });
  });

  it("does not record history when the gesture does not move", () => {
    const engine = createTestEngine();
    const { result } = renderHook(() => useHarness(engine));

    act(() => {
      result.current.beginObjectPointerDown(
        pointerDown(100, 100),
        "shape-1"
      );
    });
    dispatchPointerUp(100, 100);

    expect(engine.getHistoryState().undoCount).toBe(0);
  });

  it("cancels a move on Escape without changing the document or history", () => {
    const engine = createTestEngine();
    const { result } = renderHook(() => useHarness(engine));

    act(() => {
      result.current.beginObjectPointerDown(
        pointerDown(100, 100),
        "shape-1"
      );
    });
    dispatchPointerMove(120, 130);
    dispatchEscape();
    dispatchPointerUp(120, 130);

    expect(result.current.previewTransforms).toBeUndefined();
    expect(geometry(engine, "shape-1")).toMatchObject({ xMm: 20, yMm: 100 });
    expect(engine.getHistoryState().undoCount).toBe(0);
  });

  it("cancels a move on pointer cancellation", () => {
    const engine = createTestEngine();
    const { result } = renderHook(() => useHarness(engine));

    act(() => {
      result.current.beginObjectPointerDown(
        pointerDown(100, 100),
        "shape-1"
      );
    });
    dispatchPointerMove(120, 130);
    act(() => {
      window.dispatchEvent(new Event("pointercancel"));
    });

    expect(result.current.previewTransforms).toBeUndefined();
    expect(geometry(engine, "shape-1")).toMatchObject({ xMm: 20, yMm: 100 });
    expect(engine.getHistoryState().undoCount).toBe(0);
  });

  it("reports a rejected commit and leaves the canonical geometry intact", () => {
    const engine = createTestEngine();
    const errors: CommandError[] = [];
    const { result } = renderHook(() =>
      useHarness(engine, (error) => errors.push(error))
    );

    act(() => {
      result.current.beginObjectPointerDown(
        pointerDown(100, 100),
        "shape-1"
      );
    });
    dispatchPointerMove(600, 600);
    dispatchPointerUp(600, 600);

    expect(errors.map((error) => error.code)).toEqual([
      "garment_validation_failed"
    ]);
    expect(geometry(engine, "shape-1")).toMatchObject({ xMm: 20, yMm: 100 });
    expect(engine.getHistoryState().undoCount).toBe(0);
  });

  it("does not start a move for a middle-button press", () => {
    const engine = createTestEngine();
    const { result } = renderHook(() => useHarness(engine));

    act(() => {
      result.current.beginObjectPointerDown(
        pointerDown(100, 100, { button: 1 }),
        "shape-1"
      );
    });
    dispatchPointerMove(150, 150);

    expect(result.current.previewTransforms).toBeUndefined();
    expect(engine.getHistoryState().undoCount).toBe(0);
  });

  it("does not move a locked object", () => {
    const engine = createTestEngine();
    act(() => {
      engine.selectObjects(["locked-shape"]);
    });
    const { result } = renderHook(() => useHarness(engine));

    act(() => {
      result.current.beginObjectPointerDown(
        pointerDown(100, 100),
        "locked-shape"
      );
    });
    dispatchPointerMove(130, 130);
    dispatchPointerUp(130, 130);

    expect(result.current.previewTransforms).toBeUndefined();
    expect(engine.getHistoryState().undoCount).toBe(0);
    expect(geometry(engine, "locked-shape")).toMatchObject({
      xMm: 10,
      yMm: 10
    });
  });

  it("toggles selection with a modifier instead of starting a transform", () => {
    const engine = createTestEngine();
    const { result } = renderHook(() => useHarness(engine));

    act(() => {
      result.current.beginObjectPointerDown(
        pointerDown(100, 100, { shiftKey: true }),
        "shape-1"
      );
    });

    expect(engine.getSelection()).toEqual(["shape-1"]);
    expect(result.current.previewTransforms).toBeUndefined();

    act(() => {
      result.current.beginObjectPointerDown(
        pointerDown(100, 100, { shiftKey: true }),
        "shape-1"
      );
    });

    expect(engine.getSelection()).toEqual([]);
  });

  it("selects a different object when the press is not on the selection", () => {
    const engine = createTestEngine();
    act(() => {
      engine.selectObjects(["text-1"]);
    });
    const { result } = renderHook(() => useHarness(engine));

    act(() => {
      result.current.beginObjectPointerDown(
        pointerDown(100, 100),
        "shape-1"
      );
    });

    expect(engine.getSelection()).toEqual(["shape-1"]);
  });
});

describe("resize and rotate interactions", () => {
  it("commits a resize from a handle as one undoable command", () => {
    const engine = createTestEngine();
    act(() => {
      engine.selectObjects(["shape-1"]);
    });
    const { result } = renderHook(() => useHarness(engine));

    // shape-1 view box: centre (110, 200), 80x80; the SE handle is (150, 240).
    act(() => {
      result.current.beginResizeHandle("se", pointerDown(150, 240));
    });
    dispatchPointerMove(160, 250);
    dispatchPointerUp(160, 250);

    expect(geometry(engine, "shape-1")).toMatchObject({
      xMm: 20,
      yMm: 100,
      widthMm: 90,
      heightMm: 90
    });
    expect(engine.getHistoryState().undoCount).toBe(1);

    expect(engine.undo().ok).toBe(true);
    expect(geometry(engine, "shape-1")).toMatchObject({ widthMm: 80 });
  });

  it("resizes a multi-selection atomically", () => {
    const engine = createTestEngine();
    act(() => {
      engine.selectObjects(["shape-1", "image-1"]);
    });
    const { result } = renderHook(() => useHarness(engine));

    act(() => {
      result.current.beginResizeHandle("se", pointerDown(160, 240));
    });
    dispatchPointerMove(170, 250);
    dispatchPointerUp(170, 250);

    expect(engine.getHistoryState().undoCount).toBe(1);
    expect(geometry(engine, "shape-1").widthMm).toBeGreaterThan(80);
    expect(geometry(engine, "image-1").widthMm).toBeGreaterThan(60);
  });

  it("resizes only the unlocked objects of a mixed selection", () => {
    const engine = createTestEngine();
    act(() => {
      engine.selectObjects(["shape-1", "locked-shape"]);
    });
    const { result } = renderHook(() => useHarness(engine));

    const box = getSelectionBoxMm(
      [getObjectTransform(findObject(engine, "shape-1")), getObjectTransform(findObject(engine, "locked-shape"))],
      activeOffsets(engine)
    );
    const se = getSelectionHandlePointMm(box, "se");

    act(() => {
      result.current.beginResizeHandle("se", pointerDown(se.xMm, se.yMm));
    });
    dispatchPointerMove(se.xMm + 40, se.yMm + 40);

    const preview = result.current.previewTransforms ?? [];
    expect(preview.map((transform) => transform.objectId)).toEqual([
      "shape-1"
    ]);
    expect(preview[0]?.widthMm).toBeGreaterThan(80);

    act(() => {
      window.dispatchEvent(new Event("pointercancel"));
    });

    expect(geometry(engine, "locked-shape")).toMatchObject({
      xMm: 10,
      yMm: 10,
      widthMm: 40,
      heightMm: 20
    });
    expect(engine.getHistoryState().undoCount).toBe(0);
  });

  it("keeps the multi-selection rotation overlay centred on the session pivot", () => {
    const engine = createTestEngine();
    act(() => {
      engine.selectObjects(["shape-1", "text-1"]);
    });
    const { result } = renderHook(() => useHarness(engine));
    const offsets = activeOffsets(engine);
    const box = getSelectionBoxMm(
      [
        getObjectTransform(findObject(engine, "shape-1")),
        getObjectTransform(findObject(engine, "text-1"))
      ],
      offsets
    );
    const start = getRotationHandlePointMm(box, 60);

    act(() => {
      result.current.beginRotationHandle(pointerDown(start.xMm, start.yMm));
    });

    const radians = Math.PI / 4;
    const dx = start.xMm - box.centerXMm;
    const dy = start.yMm - box.centerYMm;
    dispatchPointerMove(
      box.centerXMm + dx * Math.cos(radians) - dy * Math.sin(radians),
      box.centerYMm + dx * Math.sin(radians) + dy * Math.cos(radians)
    );

    const overlay = result.current.overlayBox;
    expect(overlay).toBeDefined();
    expect(overlay?.centerXMm).toBeCloseTo(box.centerXMm);
    expect(overlay?.centerYMm).toBeCloseTo(box.centerYMm);
    expect(overlay?.widthMm).toBeCloseTo(box.widthMm);
    expect(overlay?.heightMm).toBeCloseTo(box.heightMm);
    expect(overlay?.rotationDegrees).toBeCloseTo(45);

    // The AABB of the rotated previews has drifted from the pivot; the overlay
    // deliberately does not follow it during the gesture.
    const previewBox = getSelectionBoxMm(
      result.current.previewTransforms ?? [],
      offsets
    );
    expect(
      Math.hypot(
        previewBox.centerXMm - box.centerXMm,
        previewBox.centerYMm - box.centerYMm
      )
    ).toBeGreaterThan(0.5);
  });

  it("does not use the rotation control frame for resize sessions", () => {
    const engine = createTestEngine();
    act(() => {
      engine.selectObjects(["shape-1"]);
    });
    const { result } = renderHook(() => useHarness(engine));

    act(() => {
      result.current.beginResizeHandle("se", pointerDown(150, 240));
    });
    dispatchPointerMove(160, 250);

    expect(result.current.overlayBox).toBeUndefined();
  });

  it("commits a rotation around the object centre", () => {
    const engine = createTestEngine();
    act(() => {
      engine.selectObjects(["shape-1"]);
    });
    const { result } = renderHook(() => useHarness(engine));

    // shape-1 pivot (110, 200); rotation handle is above the top edge.
    act(() => {
      result.current.beginRotationHandle(pointerDown(110, 136));
    });
    dispatchPointerMove(174, 200);
    dispatchPointerUp(174, 200);

    expect(geometry(engine, "shape-1").rotationDegrees).toBeCloseTo(90);
    expect(engine.getHistoryState().undoCount).toBe(1);

    expect(engine.undo().ok).toBe(true);
    expect(geometry(engine, "shape-1").rotationDegrees).toBe(0);
  });

  it("cancels resize previews when the active view changes", () => {
    const engine = createTestEngine();
    act(() => {
      engine.selectObjects(["shape-1"]);
    });
    const { result } = renderHook(() => useHarness(engine));

    act(() => {
      result.current.beginResizeHandle("se", pointerDown(150, 240));
    });
    dispatchPointerMove(160, 250);

    act(() => {
      engine.setActiveView("back");
    });

    expect(result.current.previewTransforms).toBeUndefined();
    expect(engine.getHistoryState().undoCount).toBe(0);
  });
});

describe("mixed locked and unlocked selections", () => {
  it("does not resize on a zero-movement handle press and adds no history", () => {
    const engine = createTestEngine();
    act(() => {
      engine.selectObjects(["shape-1", "locked-shape"]);
    });
    const { result } = renderHook(() => useHarness(engine));

    const box = selectionBoxFor(engine, ["shape-1"]);
    const se = getSelectionHandlePointMm(box, "se");
    const documentBefore = engine.getDocument();
    const shapeBefore = geometry(engine, "shape-1");
    const lockedBefore = geometry(engine, "locked-shape");

    act(() => {
      result.current.beginResizeHandle("se", pointerDown(se.xMm, se.yMm));
    });
    dispatchPointerUp(se.xMm, se.yMm);

    expect(geometry(engine, "shape-1")).toEqual(shapeBefore);
    expect(geometry(engine, "locked-shape")).toEqual(lockedBefore);
    expect(engine.getDocument()).toEqual(documentBefore);
    expect(engine.getHistoryState().undoCount).toBe(0);
    expect(result.current.previewTransforms).toBeUndefined();
    expect([...engine.getSelection()].sort()).toEqual(
      ["locked-shape", "shape-1"].sort()
    );
  });

  it("resizes the unlocked object exactly like the object alone", () => {
    const box = selectionBoxFor(createTestEngine(), ["shape-1"]);
    const se = getSelectionHandlePointMm(box, "se");
    const drop = { x: se.xMm + 10, y: se.yMm + 10 };

    const runResize = (
      engine: EditorEngine,
      selection: readonly string[]
    ) => {
      act(() => {
        engine.selectObjects([...selection]);
      });
      const hook = renderHook(() => useHarness(engine));

      act(() => {
        hook.result.current.beginResizeHandle(
          "se",
          pointerDown(se.xMm, se.yMm)
        );
      });
      dispatchPointerMove(drop.x, drop.y);
      dispatchPointerUp(drop.x, drop.y);

      const result = geometry(engine, "shape-1");
      const undoCount = engine.getHistoryState().undoCount;
      hook.unmount();
      return { result, undoCount };
    };

    const alone = runResize(createTestEngine(), ["shape-1"]);
    const mixedEngine = createTestEngine();
    const lockedBefore = geometry(mixedEngine, "locked-shape");
    const mixed = runResize(mixedEngine, ["shape-1", "locked-shape"]);

    expect(mixed.result).toEqual(alone.result);
    expect(mixed.undoCount).toBe(alone.undoCount);
    expect(alone.undoCount).toBe(1);
    expect(geometry(mixedEngine, "locked-shape")).toEqual(lockedBefore);
  });

  it("rotates the unlocked object exactly like the object alone, with a consistent pivot and overlay", () => {
    const box = selectionBoxFor(createTestEngine(), ["shape-1"]);
    const start = getRotationHandlePointMm(box, 60);
    const radians = Math.PI / 2;
    const dx = start.xMm - box.centerXMm;
    const dy = start.yMm - box.centerYMm;
    const end = {
      xMm: box.centerXMm + dx * Math.cos(radians) - dy * Math.sin(radians),
      yMm: box.centerYMm + dx * Math.sin(radians) + dy * Math.cos(radians)
    };

    const runRotation = (
      engine: EditorEngine,
      selection: readonly string[]
    ) => {
      act(() => {
        engine.selectObjects([...selection]);
      });
      const hook = renderHook(() => useHarness(engine));

      act(() => {
        hook.result.current.beginRotationHandle(
          pointerDown(start.xMm, start.yMm)
        );
      });
      dispatchPointerMove(end.xMm, end.yMm);

      const overlay = hook.result.current.overlayBox;
      dispatchPointerUp(end.xMm, end.yMm);
      const result = geometry(engine, "shape-1");
      const undoCount = engine.getHistoryState().undoCount;
      hook.unmount();
      return { result, overlay, undoCount };
    };

    const alone = runRotation(createTestEngine(), ["shape-1"]);
    const mixedEngine = createTestEngine();
    const lockedBefore = geometry(mixedEngine, "locked-shape");
    const mixed = runRotation(mixedEngine, ["shape-1", "locked-shape"]);

    expect(mixed.result).toEqual(alone.result);
    expect(mixed.undoCount).toBe(alone.undoCount);
    expect(alone.undoCount).toBe(1);
    expect(geometry(mixedEngine, "locked-shape")).toEqual(lockedBefore);

    for (const overlay of [alone.overlay, mixed.overlay]) {
      expect(overlay).toBeDefined();
      expect(overlay?.centerXMm).toBeCloseTo(box.centerXMm);
      expect(overlay?.centerYMm).toBeCloseTo(box.centerYMm);
      expect(overlay?.widthMm).toBeCloseTo(box.widthMm);
      expect(overlay?.heightMm).toBeCloseTo(box.heightMm);
      expect(overlay?.rotationDegrees).toBeCloseTo(90);
    }
  });

  it("scales a group of unlocked objects identically with or without locked objects", () => {
    const groupIds = ["shape-1", "image-1"];
    const box = selectionBoxFor(createTestEngine(), groupIds);
    const se = getSelectionHandlePointMm(box, "se");
    const drop = { x: se.xMm + 10, y: se.yMm + 10 };

    const runResize = (
      engine: EditorEngine,
      selection: readonly string[]
    ) => {
      act(() => {
        engine.selectObjects([...selection]);
      });
      const hook = renderHook(() => useHarness(engine));

      act(() => {
        hook.result.current.beginResizeHandle(
          "se",
          pointerDown(se.xMm, se.yMm)
        );
      });
      dispatchPointerMove(drop.x, drop.y);
      dispatchPointerUp(drop.x, drop.y);

      const result = {
        shape: geometry(engine, "shape-1"),
        image: geometry(engine, "image-1")
      };
      const undoCount = engine.getHistoryState().undoCount;
      hook.unmount();
      return { result, undoCount };
    };

    const alone = runResize(createTestEngine(), groupIds);
    const mixedEngine = createTestEngine();
    const lockedBefore = geometry(mixedEngine, "locked-shape");
    const mixed = runResize(mixedEngine, [
      "shape-1",
      "image-1",
      "locked-shape"
    ]);

    expect(mixed.result).toEqual(alone.result);
    expect(mixed.undoCount).toBe(alone.undoCount);
    expect(alone.undoCount).toBe(1);
    expect(geometry(mixedEngine, "locked-shape")).toEqual(lockedBefore);
  });

  it("rotates a group of unlocked objects around the same pivot with or without locked objects", () => {
    const groupIds = ["shape-1", "image-1"];
    const box = selectionBoxFor(createTestEngine(), groupIds);
    const start = getRotationHandlePointMm(box, 60);
    const radians = Math.PI / 4;
    const dx = start.xMm - box.centerXMm;
    const dy = start.yMm - box.centerYMm;
    const end = {
      xMm: box.centerXMm + dx * Math.cos(radians) - dy * Math.sin(radians),
      yMm: box.centerYMm + dx * Math.sin(radians) + dy * Math.cos(radians)
    };

    const runRotation = (
      engine: EditorEngine,
      selection: readonly string[]
    ) => {
      act(() => {
        engine.selectObjects([...selection]);
      });
      const hook = renderHook(() => useHarness(engine));

      act(() => {
        hook.result.current.beginRotationHandle(
          pointerDown(start.xMm, start.yMm)
        );
      });
      dispatchPointerMove(end.xMm, end.yMm);
      dispatchPointerUp(end.xMm, end.yMm);

      const result = {
        shape: geometry(engine, "shape-1"),
        image: geometry(engine, "image-1")
      };
      const undoCount = engine.getHistoryState().undoCount;
      hook.unmount();
      return { result, undoCount };
    };

    const alone = runRotation(createTestEngine(), groupIds);
    const mixedEngine = createTestEngine();
    const lockedBefore = geometry(mixedEngine, "locked-shape");
    const mixed = runRotation(mixedEngine, [
      "shape-1",
      "image-1",
      "locked-shape"
    ]);

    expect(mixed.result).toEqual(alone.result);
    expect(mixed.undoCount).toBe(alone.undoCount);
    expect(alone.undoCount).toBe(1);
    expect(geometry(mixedEngine, "locked-shape")).toEqual(lockedBefore);
  });

  it("preserves no-op behavior for a fully locked selection", () => {
    const engine = createTestEngine();
    act(() => {
      engine.selectObjects(["locked-shape"]);
    });
    const { result } = renderHook(() => useHarness(engine));
    const lockedBefore = geometry(engine, "locked-shape");

    act(() => {
      result.current.beginResizeHandle("se", pointerDown(190, 340));
    });
    act(() => {
      result.current.beginRotationHandle(pointerDown(190, 280));
    });
    dispatchPointerMove(220, 360);
    dispatchPointerUp(220, 360);

    expect(result.current.previewTransforms).toBeUndefined();
    expect(geometry(engine, "locked-shape")).toEqual(lockedBefore);
    expect(engine.getHistoryState().undoCount).toBe(0);
  });
});

describe("floating-point no-ops, snapped rotation overlay, fresh baselines", () => {
  it("does not resize rotated objects on a zero-movement handle press (L1)", () => {
    for (const rotationDegrees of [12, 37, -58, 170]) {
      for (const handle of ["se", "nw", "e", "sw"] as const) {
        const engine = createEngineWithRotatedShape(rotationDegrees);
        act(() => {
          engine.selectObjects(["shape-1"]);
        });
        const { result, unmount } = renderHook(() => useHarness(engine));
        const box = selectionBoxFor(engine, ["shape-1"]);
        const point = getSelectionHandlePointMm(box, handle);
        const documentBefore = engine.getDocument();
        const geometryBefore = geometry(engine, "shape-1");

        act(() => {
          result.current.beginResizeHandle(
            handle,
            pointerDown(point.xMm, point.yMm)
          );
        });
        dispatchPointerUp(point.xMm, point.yMm);

        expect(geometry(engine, "shape-1")).toEqual(geometryBefore);
        expect(engine.getDocument()).toEqual(documentBefore);
        expect(engine.getHistoryState().undoCount).toBe(0);
        unmount();
      }
    }
  });

  it("still commits a real 1px resize of a rotated object (L1)", () => {
    const engine = createEngineWithRotatedShape(37);
    act(() => {
      engine.selectObjects(["shape-1"]);
    });
    const { result } = renderHook(() => useHarness(engine));
    const box = selectionBoxFor(engine, ["shape-1"]);
    const point = getSelectionHandlePointMm(box, "se");
    const geometryBefore = geometry(engine, "shape-1");

    act(() => {
      result.current.beginResizeHandle("se", pointerDown(point.xMm, point.yMm));
    });
    dispatchPointerMove(point.xMm + 1, point.yMm + 1);
    dispatchPointerUp(point.xMm + 1, point.yMm + 1);

    expect(engine.getHistoryState().undoCount).toBe(1);
    expect(geometry(engine, "shape-1")).not.toEqual(geometryBefore);
  });

  it("applies Shift snapping identically to preview, overlay, and commit (L2)", () => {
    const cases = [
      { pointerDegrees: 10, shiftKey: true, expectedDegrees: 15 },
      { pointerDegrees: -10, shiftKey: true, expectedDegrees: -15 },
      { pointerDegrees: 22, shiftKey: true, expectedDegrees: 15 },
      { pointerDegrees: 38, shiftKey: true, expectedDegrees: 45 },
      { pointerDegrees: 10, shiftKey: false, expectedDegrees: 10 }
    ] as const;

    for (const { pointerDegrees, shiftKey, expectedDegrees } of cases) {
      const engine = createTestEngine();
      act(() => {
        engine.selectObjects(["shape-1"]);
      });
      const { result, unmount } = renderHook(() => useHarness(engine));
      const box = selectionBoxFor(engine, ["shape-1"]);
      const start = getRotationHandlePointMm(box, 60);
      const radians = (pointerDegrees * Math.PI) / 180;
      const dx = start.xMm - box.centerXMm;
      const dy = start.yMm - box.centerYMm;
      const end = {
        xMm: box.centerXMm + dx * Math.cos(radians) - dy * Math.sin(radians),
        yMm: box.centerYMm + dx * Math.sin(radians) + dy * Math.cos(radians)
      };

      act(() => {
        result.current.beginRotationHandle(pointerDown(start.xMm, start.yMm));
      });
      dispatchPointerMove(end.xMm, end.yMm, { shiftKey });

      expect(
        result.current.previewTransforms?.[0]?.rotationDegrees
      ).toBeCloseTo(expectedDegrees);
      expect(result.current.overlayBox?.rotationDegrees).toBeCloseTo(
        expectedDegrees
      );
      expect(result.current.overlayBox?.centerXMm).toBeCloseTo(box.centerXMm);
      expect(result.current.overlayBox?.centerYMm).toBeCloseTo(box.centerYMm);

      dispatchPointerUp(end.xMm, end.yMm, { shiftKey });

      expect(geometry(engine, "shape-1").rotationDegrees).toBeCloseTo(
        expectedDegrees
      );
      expect(engine.getHistoryState().undoCount).toBe(1);
      unmount();
    }
  });

  it("snaps a multi-object rotation overlay to the applied delta (L2)", () => {
    const engine = createTestEngine();
    act(() => {
      engine.selectObjects(["shape-1", "image-1"]);
    });
    const { result } = renderHook(() => useHarness(engine));
    const box = selectionBoxFor(engine, ["shape-1", "image-1"]);
    const start = getRotationHandlePointMm(box, 60);
    const radians = (10 * Math.PI) / 180;
    const dx = start.xMm - box.centerXMm;
    const dy = start.yMm - box.centerYMm;
    const end = {
      xMm: box.centerXMm + dx * Math.cos(radians) - dy * Math.sin(radians),
      yMm: box.centerYMm + dx * Math.sin(radians) + dy * Math.cos(radians)
    };

    act(() => {
      result.current.beginRotationHandle(pointerDown(start.xMm, start.yMm));
    });
    dispatchPointerMove(end.xMm, end.yMm, { shiftKey: true });

    expect(result.current.overlayBox?.rotationDegrees).toBeCloseTo(15);
    expect(
      result.current.previewTransforms?.map((t) => t.rotationDegrees)
    ).toEqual([15, 15]);

    dispatchPointerUp(end.xMm, end.yMm, { shiftKey: true });

    expect(geometry(engine, "shape-1").rotationDegrees).toBeCloseTo(15);
    expect(geometry(engine, "image-1").rotationDegrees).toBeCloseTo(15);
    expect(engine.getHistoryState().undoCount).toBe(1);
  });

  it("starts a fresh transform after an external document change (L3)", () => {
    const engine = createTestEngine();
    act(() => {
      engine.selectObjects(["shape-1"]);
    });
    const { result } = renderHook(() => useHarness(engine));

    act(() => {
      result.current.beginObjectPointerDown(pointerDown(100, 100), "shape-1");
    });
    dispatchPointerMove(120, 120);

    act(() => {
      engine.dispatch({
        type: "update_object",
        objectId: "text-1",
        patch: { content: "External" }
      });
    });

    // The in-flight gesture is cancelled by the document change. The only
    // history entry is the external dispatch itself; the cancelled gesture
    // added none.
    expect(result.current.previewTransforms).toBeUndefined();
    expect(engine.getHistoryState().undoCount).toBe(1);

    // ...and a gesture started afterwards uses the new baseline and commits.
    act(() => {
      result.current.beginObjectPointerDown(pointerDown(100, 100), "shape-1");
    });
    dispatchPointerMove(110, 110);

    expect(result.current.previewTransforms).not.toBeUndefined();

    dispatchPointerUp(110, 110);

    expect(geometry(engine, "shape-1")).toMatchObject({ xMm: 30, yMm: 110 });
    // One entry for the external dispatch, one for the fresh gesture.
    expect(engine.getHistoryState().undoCount).toBe(2);
  });

  it("cancels on view change, then transforms in the new view (L3)", () => {
    const engine = createTestEngine();
    const { result } = renderHook(() => useHarness(engine));

    act(() => {
      result.current.beginObjectPointerDown(pointerDown(100, 100), "shape-1");
    });
    dispatchPointerMove(120, 120);

    act(() => {
      engine.setActiveView("back");
    });

    expect(result.current.previewTransforms).toBeUndefined();
    expect(engine.getHistoryState().undoCount).toBe(0);

    act(() => {
      engine.selectObjects(["back-shape"]);
    });
    act(() => {
      result.current.beginObjectPointerDown(
        pointerDown(100, 100),
        "back-shape"
      );
    });
    dispatchPointerMove(110, 105);
    dispatchPointerUp(110, 105);

    expect(geometry(engine, "back-shape")).toMatchObject({
      xMm: 50,
      yMm: 45
    });
    expect(engine.getHistoryState().undoCount).toBe(1);
  });

  it("runs a marquee started after a document change with the fresh baseline (L3)", () => {
    const engine = createTestEngine();
    act(() => {
      engine.selectObjects(["locked-shape"]);
    });
    const { result } = renderHook(() => useHarness(engine));

    act(() => {
      engine.dispatch({
        type: "update_object",
        objectId: "text-1",
        patch: { content: "External" }
      });
    });

    act(() => {
      result.current.beginMarquee(pointerDown(40, 50) as never);
    });
    dispatchPointerMove(300, 320);

    expect(result.current.marqueeRectMm).toBeDefined();

    dispatchPointerUp(300, 320);

    expect(engine.getSelection()).toContain("shape-1");
    expect(engine.getSelection()).toContain("text-1");
    expect(engine.getSelection()).toContain("image-1");
    expect(engine.getSelection()).not.toContain("locked-shape");
  });

  it("does not commit resize or rotation changes below the 1e-9 threshold (L1)", () => {
    // Resize by 5e-10 mm: below the equality tolerance, so no history entry
    // and the document geometry is untouched.
    const resizeEngine = createTestEngine();
    act(() => {
      resizeEngine.selectObjects(["shape-1"]);
    });
    const resizeHook = renderHook(() => useHarness(resizeEngine));
    const resizeBox = selectionBoxFor(resizeEngine, ["shape-1"]);
    const se = getSelectionHandlePointMm(resizeBox, "se");
    const resizeBefore = geometry(resizeEngine, "shape-1");

    act(() => {
      resizeHook.result.current.beginResizeHandle(
        "se",
        pointerDown(se.xMm, se.yMm)
      );
    });
    dispatchPointerMove(se.xMm + 5e-10, se.yMm);
    dispatchPointerUp(se.xMm + 5e-10, se.yMm);

    expect(resizeEngine.getHistoryState().undoCount).toBe(0);
    expect(geometry(resizeEngine, "shape-1")).toEqual(resizeBefore);
    resizeHook.unmount();

    // Rotation by 5e-10 degrees: likewise below the threshold.
    const rotateEngine = createTestEngine();
    act(() => {
      rotateEngine.selectObjects(["shape-1"]);
    });
    const rotateHook = renderHook(() => useHarness(rotateEngine));
    const rotateBox = selectionBoxFor(rotateEngine, ["shape-1"]);
    const start = getRotationHandlePointMm(rotateBox, 60);
    const end = rotatePointAroundPivot(
      { xMm: rotateBox.centerXMm, yMm: rotateBox.centerYMm },
      start,
      5e-10
    );
    const rotateBefore = geometry(rotateEngine, "shape-1");

    act(() => {
      rotateHook.result.current.beginRotationHandle(
        pointerDown(start.xMm, start.yMm)
      );
    });
    dispatchPointerMove(end.xMm, end.yMm);
    dispatchPointerUp(end.xMm, end.yMm);

    expect(rotateEngine.getHistoryState().undoCount).toBe(0);
    expect(geometry(rotateEngine, "shape-1")).toEqual(rotateBefore);
    rotateHook.unmount();
  });

  it("commits resize and rotation changes above the 1e-9 threshold (L1)", () => {
    // Resize by 2e-9 mm: above the tolerance, so it is a real change.
    const resizeEngine = createTestEngine();
    act(() => {
      resizeEngine.selectObjects(["shape-1"]);
    });
    const resizeHook = renderHook(() => useHarness(resizeEngine));
    const resizeBox = selectionBoxFor(resizeEngine, ["shape-1"]);
    const se = getSelectionHandlePointMm(resizeBox, "se");

    act(() => {
      resizeHook.result.current.beginResizeHandle(
        "se",
        pointerDown(se.xMm, se.yMm)
      );
    });
    dispatchPointerMove(se.xMm + 2e-9, se.yMm);
    dispatchPointerUp(se.xMm + 2e-9, se.yMm);

    expect(resizeEngine.getHistoryState().undoCount).toBe(1);
    expect(geometry(resizeEngine, "shape-1").widthMm).toBeGreaterThan(80);
    resizeHook.unmount();

    // Rotation by 2e-9 degrees: likewise above the threshold.
    const rotateEngine = createTestEngine();
    act(() => {
      rotateEngine.selectObjects(["shape-1"]);
    });
    const rotateHook = renderHook(() => useHarness(rotateEngine));
    const rotateBox = selectionBoxFor(rotateEngine, ["shape-1"]);
    const start = getRotationHandlePointMm(rotateBox, 60);
    const end = rotatePointAroundPivot(
      { xMm: rotateBox.centerXMm, yMm: rotateBox.centerYMm },
      start,
      2e-9
    );

    act(() => {
      rotateHook.result.current.beginRotationHandle(
        pointerDown(start.xMm, start.yMm)
      );
    });
    dispatchPointerMove(end.xMm, end.yMm);
    dispatchPointerUp(end.xMm, end.yMm);

    expect(rotateEngine.getHistoryState().undoCount).toBe(1);
    expect(geometry(rotateEngine, "shape-1").rotationDegrees).toBeGreaterThan(
      0
    );
    rotateHook.unmount();
  });

  it("continues rotation across +180 and -180 without discontinuity (L2)", () => {
    for (const direction of [1, -1] as const) {
      const engine = createTestEngine();
      act(() => {
        engine.selectObjects(["shape-1"]);
      });
      const { result, unmount } = renderHook(() => useHarness(engine));
      const box = selectionBoxFor(engine, ["shape-1"]);
      const pivot = { xMm: box.centerXMm, yMm: box.centerYMm };
      const start = getRotationHandlePointMm(box, 60);

      act(() => {
        result.current.beginRotationHandle(pointerDown(start.xMm, start.yMm));
      });

      let finalPoint = start;
      for (let step = 30; step <= 270; step += 30) {
        const cumulative = direction * step;
        finalPoint = rotatePointAroundPivot(pivot, start, cumulative);
        dispatchPointerMove(finalPoint.xMm, finalPoint.yMm);

        expect(
          result.current.previewTransforms?.[0]?.rotationDegrees
        ).toBeCloseTo(cumulative);
        expect(result.current.overlayBox?.rotationDegrees).toBeCloseTo(
          cumulative
        );
      }

      dispatchPointerUp(finalPoint.xMm, finalPoint.yMm);

      expect(geometry(engine, "shape-1").rotationDegrees).toBeCloseTo(
        direction * 270
      );
      expect(engine.getHistoryState().undoCount).toBe(1);
      unmount();
    }
  });

  it("keeps snapped multi-object rotation consistent across the 180 wrap (L2)", () => {
    const engine = createTestEngine();
    act(() => {
      engine.selectObjects(["shape-1", "image-1"]);
    });
    const { result } = renderHook(() => useHarness(engine));
    const box = selectionBoxFor(engine, ["shape-1", "image-1"]);
    const pivot = { xMm: box.centerXMm, yMm: box.centerYMm };
    const start = getRotationHandlePointMm(box, 60);

    act(() => {
      result.current.beginRotationHandle(pointerDown(start.xMm, start.yMm));
    });

    const steps: readonly (readonly [number, number])[] = [
      [60, 60],
      [120, 120],
      [175, 180],
      [190, 195],
      [250, 255]
    ];
    let finalPoint = start;
    for (const [cumulative, expected] of steps) {
      finalPoint = rotatePointAroundPivot(pivot, start, cumulative);
      dispatchPointerMove(finalPoint.xMm, finalPoint.yMm, { shiftKey: true });

      expect(
        result.current.previewTransforms?.map((t) => t.rotationDegrees)
      ).toEqual([expected, expected]);
      expect(result.current.overlayBox?.rotationDegrees).toBeCloseTo(expected);
      expect(result.current.overlayBox?.centerXMm).toBeCloseTo(box.centerXMm);
      expect(result.current.overlayBox?.centerYMm).toBeCloseTo(box.centerYMm);
    }

    dispatchPointerUp(finalPoint.xMm, finalPoint.yMm, { shiftKey: true });

    expect(geometry(engine, "shape-1").rotationDegrees).toBeCloseTo(255);
    expect(geometry(engine, "image-1").rotationDegrees).toBeCloseTo(255);
    expect(engine.getHistoryState().undoCount).toBe(1);
  });

  it("resets rotation delta state between completed gestures (L2)", () => {
    const engine = createTestEngine();
    act(() => {
      engine.selectObjects(["shape-1"]);
    });
    const { result } = renderHook(() => useHarness(engine));
    const box = selectionBoxFor(engine, ["shape-1"]);
    const pivot = { xMm: box.centerXMm, yMm: box.centerYMm };
    const start = getRotationHandlePointMm(box, 60);

    act(() => {
      result.current.beginRotationHandle(pointerDown(start.xMm, start.yMm));
    });
    const firstEnd = rotatePointAroundPivot(pivot, start, 170);
    dispatchPointerMove(firstEnd.xMm, firstEnd.yMm);
    dispatchPointerUp(firstEnd.xMm, firstEnd.yMm);

    expect(geometry(engine, "shape-1").rotationDegrees).toBeCloseTo(170);
    expect(engine.getHistoryState().undoCount).toBe(1);

    // A new gesture must unwrap from zero, not from the previous +170: a
    // -170 pointer delta applies -170 (total 0), never +190 (total 360).
    act(() => {
      result.current.beginRotationHandle(pointerDown(start.xMm, start.yMm));
    });
    // A zero-delta move forces the render that exposes the overlay: with
    // the applied delta reset, it sits on the new session box rotation.
    dispatchPointerMove(start.xMm, start.yMm);
    expect(result.current.overlayBox?.rotationDegrees).toBeCloseTo(170);

    const secondEnd = rotatePointAroundPivot(pivot, start, -170);
    dispatchPointerMove(secondEnd.xMm, secondEnd.yMm);

    expect(
      result.current.previewTransforms?.[0]?.rotationDegrees
    ).toBeCloseTo(0);
    expect(result.current.overlayBox?.rotationDegrees).toBeCloseTo(0);

    dispatchPointerUp(secondEnd.xMm, secondEnd.yMm);

    expect(geometry(engine, "shape-1").rotationDegrees).toBeCloseTo(0);
    expect(engine.getHistoryState().undoCount).toBe(2);
  });

  it("resets rotation delta state between cancelled gestures (L2)", () => {
    const engine = createTestEngine();
    act(() => {
      engine.selectObjects(["shape-1"]);
    });
    const { result } = renderHook(() => useHarness(engine));
    const box = selectionBoxFor(engine, ["shape-1"]);
    const pivot = { xMm: box.centerXMm, yMm: box.centerYMm };
    const start = getRotationHandlePointMm(box, 60);

    act(() => {
      result.current.beginRotationHandle(pointerDown(start.xMm, start.yMm));
    });
    const firstEnd = rotatePointAroundPivot(pivot, start, 170);
    dispatchPointerMove(firstEnd.xMm, firstEnd.yMm);

    expect(
      result.current.previewTransforms?.[0]?.rotationDegrees
    ).toBeCloseTo(170);

    dispatchEscape();

    expect(result.current.previewTransforms).toBeUndefined();
    expect(result.current.overlayBox).toBeUndefined();
    expect(engine.getHistoryState().undoCount).toBe(0);
    expect(geometry(engine, "shape-1").rotationDegrees).toBe(0);

    // After cancellation the next gesture unwraps from zero: -170 applies
    // -170, never the stale-unwrapped +190.
    act(() => {
      result.current.beginRotationHandle(pointerDown(start.xMm, start.yMm));
    });
    const secondEnd = rotatePointAroundPivot(pivot, start, -170);
    dispatchPointerMove(secondEnd.xMm, secondEnd.yMm);

    expect(
      result.current.previewTransforms?.[0]?.rotationDegrees
    ).toBeCloseTo(-170);
    expect(result.current.overlayBox?.rotationDegrees).toBeCloseTo(-170);

    dispatchPointerUp(secondEnd.xMm, secondEnd.yMm);

    expect(geometry(engine, "shape-1").rotationDegrees).toBeCloseTo(-170);
    expect(engine.getHistoryState().undoCount).toBe(1);
  });

  it("keeps a transform started after a document change alive on a viewport-identity rerender (L3)", () => {
    // With stable objects/offsets/viewport identities, only the snapshot
    // dependencies can refresh beginTransform's document baseline. If it
    // stays stale, the cancellation effect (rerun by the new viewport
    // object identity, with equal values) spuriously cancels this gesture.
    const engine = createTestEngine();
    act(() => {
      engine.selectObjects(["shape-1"]);
    });
    const { result, rerender, initialSnapshot, viewport } =
      renderStableSnapshotHook(engine);

    act(() => {
      engine.dispatch({
        type: "update_object",
        objectId: "text-1",
        patch: { content: "External" }
      });
    });
    const documentSnapshot: EditorSnapshot = {
      ...initialSnapshot,
      document: engine.getDocument()
    };
    act(() => {
      rerender({ snapshot: documentSnapshot });
    });

    act(() => {
      result.current.beginResizeHandle("se", pointerDown(150, 240));
    });
    dispatchPointerMove(160, 250);

    expect(result.current.previewTransforms?.[0]?.widthMm).toBeGreaterThan(80);

    act(() => {
      rerender({
        snapshot: { ...documentSnapshot, viewport: { ...viewport } }
      });
    });

    expect(result.current.previewTransforms?.[0]?.widthMm).toBeGreaterThan(80);

    dispatchPointerUp(160, 250);

    expect(geometry(engine, "shape-1")).toMatchObject({
      xMm: 20,
      yMm: 100,
      widthMm: 90,
      heightMm: 90
    });
    // External dispatch plus the fresh-baseline gesture.
    expect(engine.getHistoryState().undoCount).toBe(2);
  });

  it("keeps a transform started after an active-view change alive on a viewport-identity rerender (L3)", () => {
    const engine = createTestEngine();
    act(() => {
      engine.selectObjects(["shape-1"]);
    });
    const { result, rerender, initialSnapshot, viewport } =
      renderStableSnapshotHook(engine);

    const viewSnapshot: EditorSnapshot = {
      ...initialSnapshot,
      state: { ...initialSnapshot.state, activeViewId: "back" }
    };
    act(() => {
      rerender({ snapshot: viewSnapshot });
    });

    act(() => {
      result.current.beginResizeHandle("se", pointerDown(150, 240));
    });
    dispatchPointerMove(160, 250);

    expect(result.current.previewTransforms?.[0]?.widthMm).toBeGreaterThan(80);

    act(() => {
      rerender({ snapshot: { ...viewSnapshot, viewport: { ...viewport } } });
    });

    expect(result.current.previewTransforms?.[0]?.widthMm).toBeGreaterThan(80);

    dispatchPointerUp(160, 250);

    expect(geometry(engine, "shape-1")).toMatchObject({
      xMm: 20,
      yMm: 100,
      widthMm: 90,
      heightMm: 90
    });
    expect(engine.getHistoryState().undoCount).toBe(1);
  });

  it("keeps a marquee started after a document change alive on a viewport-identity rerender (L3)", () => {
    const engine = createTestEngine();
    act(() => {
      engine.selectObjects(["locked-shape"]);
    });
    const { result, rerender, initialSnapshot, viewport } =
      renderStableSnapshotHook(engine);

    act(() => {
      engine.dispatch({
        type: "update_object",
        objectId: "text-1",
        patch: { content: "External" }
      });
    });
    const documentSnapshot: EditorSnapshot = {
      ...initialSnapshot,
      document: engine.getDocument()
    };
    act(() => {
      rerender({ snapshot: documentSnapshot });
    });

    act(() => {
      result.current.beginMarquee(pointerDown(40, 50) as never);
    });
    dispatchPointerMove(300, 320);

    expect(result.current.marqueeRectMm).toBeDefined();

    act(() => {
      rerender({
        snapshot: { ...documentSnapshot, viewport: { ...viewport } }
      });
    });

    expect(result.current.marqueeRectMm).toBeDefined();

    dispatchPointerUp(300, 320);

    expect(engine.getSelection()).toContain("shape-1");
    expect(engine.getSelection()).toContain("text-1");
    expect(engine.getSelection()).toContain("image-1");
    expect(engine.getSelection()).not.toContain("locked-shape");
    // Only the external dispatch is in history; selection changes are not.
    expect(engine.getHistoryState().undoCount).toBe(1);
  });

  it("keeps a marquee started after an active-view change alive on a viewport-identity rerender (L3)", () => {
    const engine = createTestEngine();
    const { result, rerender, initialSnapshot, viewport } =
      renderStableSnapshotHook(engine);

    const viewSnapshot: EditorSnapshot = {
      ...initialSnapshot,
      state: { ...initialSnapshot.state, activeViewId: "back" }
    };
    act(() => {
      rerender({ snapshot: viewSnapshot });
    });

    act(() => {
      result.current.beginMarquee(pointerDown(40, 50) as never);
    });
    dispatchPointerMove(300, 320);

    expect(result.current.marqueeRectMm).toBeDefined();

    act(() => {
      rerender({ snapshot: { ...viewSnapshot, viewport: { ...viewport } } });
    });

    expect(result.current.marqueeRectMm).toBeDefined();

    dispatchPointerUp(300, 320);

    expect(engine.getSelection()).toContain("shape-1");
    expect(engine.getSelection()).toContain("text-1");
    expect(engine.getSelection()).toContain("image-1");
    expect(engine.getSelection()).not.toContain("locked-shape");
    expect(engine.getHistoryState().undoCount).toBe(0);
  });
});

describe("gesture arbitration", () => {
  it("cancels an object move when a second touch begins a pinch", () => {
    const engine = createTestEngine();
    const { result } = renderHook(() => useHarness(engine));

    act(() => {
      result.current.beginObjectPointerDown(
        touchStart([{ clientX: 100, clientY: 100 }]),
        "shape-1"
      );
    });
    dispatchTouch("touchmove", [{ clientX: 120, clientY: 120 }]);

    expect(result.current.previewTransforms).not.toBeUndefined();

    dispatchTouch("touchstart", [
      { clientX: 120, clientY: 120 },
      { clientX: 180, clientY: 180 }
    ]);

    expect(result.current.previewTransforms).toBeUndefined();
    expect(engine.getHistoryState().undoCount).toBe(0);
    expect(geometry(engine, "shape-1")).toMatchObject({ xMm: 20, yMm: 100 });
  });

  it("does not start a transform from a two-finger touch", () => {
    const engine = createTestEngine();
    const { result } = renderHook(() => useHarness(engine));

    act(() => {
      result.current.beginObjectPointerDown(
        touchStart([
          { clientX: 100, clientY: 100 },
          { clientX: 160, clientY: 160 }
        ]),
        "shape-1"
      );
    });
    dispatchTouch("touchmove", [
      { clientX: 110, clientY: 110 },
      { clientX: 170, clientY: 170 }
    ]);

    expect(result.current.previewTransforms).toBeUndefined();
    expect(engine.getHistoryState().undoCount).toBe(0);
  });

  it("cancels a move when the pointer is released without a pointerup", () => {
    const engine = createTestEngine();
    const { result } = renderHook(() => useHarness(engine));

    act(() => {
      result.current.beginObjectPointerDown(
        pointerDown(100, 100),
        "shape-1"
      );
    });
    dispatchPointerMove(120, 130);
    dispatchPointerMoveWithoutButton(140, 150);

    expect(result.current.previewTransforms).toBeUndefined();

    dispatchPointerUp(140, 150);

    expect(geometry(engine, "shape-1")).toMatchObject({ xMm: 20, yMm: 100 });
    expect(engine.getHistoryState().undoCount).toBe(0);
  });

  it("cancels an active move when a new pointer press begins", () => {
    const engine = createTestEngine();
    const { result } = renderHook(() => useHarness(engine));

    act(() => {
      result.current.beginObjectPointerDown(
        pointerDown(100, 100),
        "shape-1"
      );
    });
    dispatchPointerMove(120, 130);
    dispatchPointerDown(300, 300);

    expect(result.current.previewTransforms).toBeUndefined();

    dispatchPointerUp(300, 300);

    expect(geometry(engine, "shape-1")).toMatchObject({ xMm: 20, yMm: 100 });
    expect(engine.getHistoryState().undoCount).toBe(0);
  });

  it("commits at most once even if another pointerup arrives", () => {
    const engine = createTestEngine();
    const { result } = renderHook(() => useHarness(engine));

    act(() => {
      result.current.beginObjectPointerDown(
        pointerDown(100, 100),
        "shape-1"
      );
    });
    dispatchPointerMove(105, 105);
    dispatchPointerUp(105, 105);
    expect(engine.getHistoryState().undoCount).toBe(1);

    dispatchPointerUp(160, 160);

    expect(engine.getHistoryState().undoCount).toBe(1);
    expect(geometry(engine, "shape-1")).toMatchObject({ xMm: 25, yMm: 105 });
  });

  it("ignores sub-threshold move jitter independently of zoom", () => {
    const engine = createTestEngine();
    const { result } = renderHook(() => useHarness(engine));

    act(() => {
      result.current.beginObjectPointerDown(
        pointerDown(100, 100),
        "shape-1"
      );
    });
    dispatchPointerMove(101, 100);
    dispatchPointerUp(101, 100);
    expect(engine.getHistoryState().undoCount).toBe(0);

    act(() => {
      engine.setViewport({ zoom: 4 });
    });

    act(() => {
      result.current.beginObjectPointerDown(
        pointerDown(100, 100),
        "shape-1"
      );
    });
    dispatchPointerMove(101, 100);
    dispatchPointerUp(101, 100);
    expect(engine.getHistoryState().undoCount).toBe(0);

    act(() => {
      result.current.beginObjectPointerDown(
        pointerDown(100, 100),
        "shape-1"
      );
    });
    dispatchPointerMove(105, 100);
    dispatchPointerUp(105, 100);
    expect(engine.getHistoryState().undoCount).toBe(1);
  });

  it("does not add a threshold to resize or rotation sensitivity", () => {
    const engine = createTestEngine();
    act(() => {
      engine.selectObjects(["shape-1"]);
    });
    const { result } = renderHook(() => useHarness(engine));

    act(() => {
      result.current.beginResizeHandle("se", pointerDown(150, 240));
    });
    dispatchPointerMove(151, 240);
    dispatchPointerUp(151, 240);
    expect(engine.getHistoryState().undoCount).toBe(1);

    act(() => {
      result.current.beginRotationHandle(pointerDown(110, 136));
    });
    dispatchPointerMove(111, 136);
    dispatchPointerUp(111, 136);
    expect(engine.getHistoryState().undoCount).toBe(2);
    expect(geometry(engine, "shape-1").rotationDegrees).toBeGreaterThan(0);
  });

  it("marquee-selects objects intersecting the dragged rectangle", () => {
    const engine = createTestEngine();
    const { result } = renderHook(() => useHarness(engine));

    // Covers the front-chest objects (print area starts at view 50,60).
    act(() => {
      result.current.beginMarquee(
        pointerDown(40, 50) as never
      );
    });
    dispatchPointerMove(300, 320);
    dispatchPointerUp(300, 320);

    const selection = engine.getSelection();
    expect(selection).toContain("shape-1");
    expect(selection).toContain("text-1");
    expect(selection).toContain("image-1");
    expect(selection).not.toContain("locked-shape");
  });

  it("replaces the selection with a Ctrl marquee and adds with a Shift marquee", () => {
    const engine = createTestEngine();
    act(() => {
      engine.selectObjects(["locked-shape"]);
    });
    const { result } = renderHook(() => useHarness(engine));

    act(() => {
      result.current.beginMarquee(pointerDown(40, 50, { ctrlKey: true }) as never);
    });
    dispatchPointerMove(300, 320);
    dispatchPointerUp(300, 320);

    expect(engine.getSelection()).not.toContain("locked-shape");
    expect(engine.getSelection()).toContain("shape-1");

    act(() => {
      engine.selectObjects(["locked-shape"]);
    });
    act(() => {
      result.current.beginMarquee(pointerDown(40, 50, { shiftKey: true }) as never);
    });
    dispatchPointerMove(300, 320);
    dispatchPointerUp(300, 320);

    expect(engine.getSelection()).toContain("locked-shape");
    expect(engine.getSelection()).toContain("shape-1");
  });

  it("excludes invisible objects from marquee selection and transform handles", () => {
    const engine = createEngineWithHidden("image-1");
    const { result } = renderHook(() => useHarness(engine));

    act(() => {
      result.current.beginMarquee(pointerDown(40, 50) as never);
    });
    dispatchPointerMove(300, 320);
    dispatchPointerUp(300, 320);

    expect(engine.getSelection()).toContain("shape-1");
    expect(engine.getSelection()).not.toContain("image-1");

    act(() => {
      engine.selectObjects(["image-1"]);
    });
    act(() => {
      result.current.beginResizeHandle("se", pointerDown(150, 240));
    });
    dispatchPointerMove(160, 250);

    expect(result.current.previewTransforms).toBeUndefined();
  });

  it("adds marquee hits to the existing selection with a modifier", () => {
    const engine = createTestEngine();
    act(() => {
      engine.selectObjects(["locked-shape"]);
    });
    const { result } = renderHook(() => useHarness(engine));

    act(() => {
      result.current.beginMarquee(
        pointerDown(40, 50, { shiftKey: true }) as never
      );
    });
    dispatchPointerMove(300, 320);
    dispatchPointerUp(300, 320);

    expect(engine.getSelection()).toContain("locked-shape");
    expect(engine.getSelection()).toContain("shape-1");
  });

  it("cancels an interaction when the document changes externally", () => {
    const engine = createTestEngine();
    const { result } = renderHook(() => useHarness(engine));

    act(() => {
      result.current.beginObjectPointerDown(
        pointerDown(100, 100),
        "shape-1"
      );
    });
    dispatchPointerMove(110, 110);

    act(() => {
      engine.dispatch({
        type: "update_object",
        objectId: "text-1",
        patch: { content: "External" }
      });
    });

    expect(result.current.previewTransforms).toBeUndefined();
  });

  it("cancels an interaction when the engine viewport changes", () => {
    const engine = createTestEngine();
    const { result } = renderHook(() => useHarness(engine));

    act(() => {
      result.current.beginObjectPointerDown(
        pointerDown(100, 100),
        "shape-1"
      );
    });
    dispatchPointerMove(110, 110);

    act(() => {
      engine.setViewport({ zoom: 2 });
    });

    expect(result.current.previewTransforms).toBeUndefined();
  });
});
