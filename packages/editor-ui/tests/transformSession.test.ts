import { describe, expect, it } from "vitest";
import type { DesignObject } from "@clothing-studio/design-types";
import {
  commitTransforms,
  createTransformSession,
  getSelectionBoxForTransforms,
  transformsById,
  updateTransformSession,
  type TransformSession
} from "../src/interaction/transformSession";
import {
  getObjectTransform,
  getSelectionHandlePointMm,
  type ObjectTransformMm,
  type PrintAreaOffsetMm
} from "../src/interaction/objectTransforms";
import { createTestDocument, createTestEngine } from "./fixtures";

const document = createTestDocument();
const objects = document.views[0]?.objects ?? [];

function findObject(objectId: string): DesignObject {
  const object = objects.find((candidate) => candidate.id === objectId);

  if (!object) {
    throw new Error(`Fixture object "${objectId}" missing`);
  }

  return object;
}

const offsets = new Map<string, PrintAreaOffsetMm>([
  ["front-chest", { xMm: 50, yMm: 60 }],
  ["front-pocket", { xMm: 160, yMm: 320 }]
]);

function session(
  mode: TransformSession["mode"],
  ids: readonly string[],
  startPointerViewMm = { xMm: 0, yMm: 0 },
  handle: TransformSession["handle"] = undefined
): TransformSession {
  const initialTransforms = ids.map((id) =>
    getObjectTransform(findObject(id))
  );
  const box = getSelectionBoxForTransforms(initialTransforms, offsets);
  const startPointer =
    mode === "resize" && handle && box
      ? getSelectionHandlePointMm(box, handle)
      : startPointerViewMm;
  const created = createTransformSession(
    mode,
    handle,
    startPointer,
    initialTransforms,
    offsets
  );

  if (!created) {
    throw new Error("Expected a transform session");
  }

  return created;
}

describe("selection boxes", () => {
  it("uses an oriented box for one object and axis-aligned bounds for several", () => {
    const text = getObjectTransform(findObject("text-1"));
    const single = getSelectionBoxForTransforms([text], offsets);

    expect(single).toMatchObject({ rotationDegrees: 12, widthMm: 160 });

    const multi = getSelectionBoxForTransforms(
      [getObjectTransform(findObject("shape-1")), text],
      offsets
    );
    expect(multi?.rotationDegrees).toBe(0);
    expect(multi?.widthMm).toBeGreaterThan(160);

    expect(getSelectionBoxForTransforms([], offsets)).toBeUndefined();
  });
});

describe("transform sessions", () => {
  it("translates every selected object during a move", () => {
    const active = session("move", ["shape-1", "text-1"], { xMm: 10, yMm: 10 });
    const preview = updateTransformSession(active, { xMm: 35, yMm: 5 });

    expect(preview[0]).toMatchObject({ objectId: "shape-1", xMm: 45, yMm: 95 });
    expect(preview[1]).toMatchObject({ objectId: "text-1", xMm: 45, yMm: 15 });
  });

  it("derives the session box only from the objects the gesture can transform", () => {
    const movable = getObjectTransform(findObject("shape-1"));
    const locked = getObjectTransform(findObject("locked-shape"));
    const active = createTransformSession(
      "resize",
      "se",
      { xMm: 0, yMm: 0 },
      [movable],
      offsets,
      [movable, locked]
    );

    expect(active?.box).toEqual(
      getSelectionBoxForTransforms([movable], offsets)
    );
    expect(active?.box.centerXMm).toBe(110);
    expect(active?.box.centerYMm).toBe(200);
    expect(active?.box.widthMm).toBe(80);
    expect(active?.box.heightMm).toBe(80);
  });

  it("leaves a single movable object unchanged when its handle does not move", () => {
    const movable = getObjectTransform(findObject("shape-1"));
    const locked = getObjectTransform(findObject("locked-shape"));
    const box = getSelectionBoxForTransforms([movable], offsets);

    if (!box) {
      throw new Error("Expected a selection box");
    }

    const handlePoint = getSelectionHandlePointMm(box, "se");
    const active = createTransformSession(
      "resize",
      "se",
      handlePoint,
      [movable],
      offsets,
      [movable, locked]
    );

    if (!active) {
      throw new Error("Expected a transform session");
    }

    expect(updateTransformSession(active, handlePoint)).toEqual([movable]);
  });

  it("returns the initial geometry exactly for zero-movement resize of rotated objects", () => {
    // Regression (L1): the view/local trig round-trip must not turn a
    // zero-movement handle press into a ~1e-14 mm geometry change.
    for (const rotationDegrees of [12, 37, -58, 170]) {
      const transform: ObjectTransformMm = {
        objectId: "rotated",
        printAreaId: "front-chest",
        xMm: 20,
        yMm: 20,
        widthMm: 160,
        heightMm: 40,
        rotationDegrees
      };
      const box = getSelectionBoxForTransforms([transform], offsets);

      if (!box) {
        throw new Error("Expected a selection box");
      }

      for (const handle of ["se", "nw", "e", "s"] as const) {
        const handlePoint = getSelectionHandlePointMm(box, handle);
        const active = createTransformSession(
          "resize",
          handle,
          handlePoint,
          [transform],
          offsets
        );

        if (!active) {
          throw new Error("Expected a transform session");
        }

        expect(updateTransformSession(active, handlePoint)).toEqual([
          transform
        ]);
      }
    }
  });

  it("returns the initial geometry exactly for a zero rotation delta", () => {
    const initial = session("rotate", ["shape-1", "text-1"], {
      xMm: 100,
      yMm: 0
    });

    expect(
      updateTransformSession(initial, { xMm: 999, yMm: 999 }, 0)
    ).toEqual(initial.initialTransforms);
  });

  it("returns the original transform objects for zero-delta rotation", () => {
    // Identity, not just equality: a zero delta must not rebuild geometry.
    const single = session("rotate", ["text-1"], { xMm: 100, yMm: 0 });
    const singleResult = updateTransformSession(
      single,
      { xMm: 999, yMm: 999 },
      0
    );

    expect(singleResult[0]).toBe(single.initialTransforms[0]);

    const multi = session("rotate", ["shape-1", "text-1"], {
      xMm: 100,
      yMm: 0
    });
    const multiResult = updateTransformSession(multi, { xMm: 0, yMm: 0 }, 0);

    expect(multiResult).toHaveLength(multi.initialTransforms.length);
    multiResult.forEach((transform, index) => {
      expect(transform).toBe(multi.initialTransforms[index]);
    });
  });

  it("returns the original transform objects for zero-movement resize", () => {
    const rotated: ObjectTransformMm = {
      objectId: "rotated",
      printAreaId: "front-chest",
      xMm: 20,
      yMm: 20,
      widthMm: 160,
      heightMm: 40,
      rotationDegrees: 37
    };
    const rotatedBox = getSelectionBoxForTransforms([rotated], offsets);

    if (!rotatedBox) {
      throw new Error("Expected a selection box");
    }

    for (const handle of ["se", "nw", "e", "s"] as const) {
      const handlePoint = getSelectionHandlePointMm(rotatedBox, handle);
      const active = createTransformSession(
        "resize",
        handle,
        handlePoint,
        [rotated],
        offsets
      );

      if (!active) {
        throw new Error("Expected a transform session");
      }

      expect(updateTransformSession(active, handlePoint)[0]).toBe(rotated);
    }

    const multiInitial = session("resize", ["shape-1", "text-1"], {
      xMm: 0,
      yMm: 0
    });
    const multiHandlePoint = getSelectionHandlePointMm(multiInitial.box, "se");
    const multiActive = createTransformSession(
      "resize",
      "se",
      multiHandlePoint,
      multiInitial.initialTransforms,
      offsets
    );

    if (!multiActive) {
      throw new Error("Expected a transform session");
    }

    const multiResult = updateTransformSession(multiActive, multiHandlePoint);

    expect(multiResult).toHaveLength(multiInitial.initialTransforms.length);
    multiResult.forEach((transform, index) => {
      expect(transform).toBe(multiInitial.initialTransforms[index]);
    });
  });

  it("resizes a single rotated object from its own local frame", () => {
    const text = getObjectTransform(findObject("text-1"));
    const box = getSelectionBoxForTransforms([text], offsets);
    if (!box) {
      throw new Error("Expected a selection box");
    }
    const active = session(
      "resize",
      ["text-1"],
      getSelectionHandlePointMm(box, "se"),
      "se"
    );
    const preview = updateTransformSession(active, {
      xMm: active.box.centerXMm + 20,
      yMm: active.box.centerYMm + 20
    });

    expect(preview[0]?.rotationDegrees).toBe(12);
    expect(preview[0]?.widthMm).not.toBe(text.widthMm);
  });

  it("scales a multi-selection about the opposite handle", () => {
    const active = session(
      "resize",
      ["shape-1", "image-1"],
      { xMm: 0, yMm: 0 },
      "se"
    );
    const anchor = getSelectionHandlePointMm(active.box, "nw");
    const pointer = {
      xMm: anchor.xMm + active.box.widthMm * 2,
      yMm: anchor.yMm + active.box.heightMm * 2
    };
    const preview = updateTransformSession(active, pointer);
    const previewBox = getSelectionBoxForTransforms(preview, offsets);

    expect(preview[0]?.widthMm).toBeCloseTo(active.initialTransforms[0]!.widthMm * 2);
    expect(previewBox).toBeDefined();
    if (previewBox) {
      expect(previewBox.centerXMm - previewBox.widthMm / 2).toBeCloseTo(
        anchor.xMm
      );
      expect(previewBox.centerYMm - previewBox.heightMm / 2).toBeCloseTo(
        anchor.yMm
      );
    }
  });

  it("rotates one object by the supplied delta", () => {
    const active = session("rotate", ["text-1"], { xMm: 100, yMm: 0 });
    const preview = updateTransformSession(active, { xMm: 0, yMm: 100 }, 90);

    expect(preview[0]?.rotationDegrees).toBe(102);
    expect(preview[0]?.xMm).toBe(active.initialTransforms[0]?.xMm);
  });

  it("rotates a multi-selection rigidly around the shared pivot", () => {
    const active = session("rotate", ["shape-1", "text-1"], { xMm: 100, yMm: 0 });
    const pivot = { xMm: active.box.centerXMm, yMm: active.box.centerYMm };
    const preview = updateTransformSession(active, { xMm: 0, yMm: 100 }, 90);
    const first = active.initialTransforms[0]!;
    const firstPreview = preview[0]!;
    const offset = offsets.get(first.printAreaId) ?? { xMm: 0, yMm: 0 };
    const beforeDistance = Math.hypot(
      offset.xMm + first.xMm + first.widthMm / 2 - pivot.xMm,
      offset.yMm + first.yMm + first.heightMm / 2 - pivot.yMm
    );
    const afterDistance = Math.hypot(
      offset.xMm + firstPreview.xMm + firstPreview.widthMm / 2 - pivot.xMm,
      offset.yMm + firstPreview.yMm + firstPreview.heightMm / 2 - pivot.yMm
    );

    expect(afterDistance).toBeCloseTo(beforeDistance);
    expect(firstPreview.rotationDegrees).toBe(90);
  });

  it("returns the initial transforms for an invalid or unknown handle", () => {
    const active = session("resize", ["shape-1"], { xMm: 0, yMm: 0 });
    const preview = updateTransformSession(active, { xMm: 50, yMm: 50 });

    expect(preview).toEqual(active.initialTransforms);

    const invalidPointer = updateTransformSession(active, {
      xMm: Number.NaN,
      yMm: 0
    });
    expect(invalidPointer[0]?.widthMm).toBe(
      active.initialTransforms[0]?.widthMm
    );
  });
});

describe("transform commits", () => {
  function geometry(engine: ReturnType<typeof createTestEngine>, id: string) {
    const object = engine
      .getDocument()
      .views.flatMap((view) => view.objects)
      .find((candidate) => candidate.id === id);

    if (!object) {
      throw new Error(`Missing ${id}`);
    }

    return {
      xMm: object.xMm,
      yMm: object.yMm,
      widthMm: object.widthMm,
      heightMm: object.heightMm,
      rotationDegrees: object.rotationDegrees
    };
  }

  function moved(ids: readonly string[], xMm: number, yMm: number): ObjectTransformMm[] {
    return ids.map((id) => ({
      ...getObjectTransform(findObject(id)),
      xMm,
      yMm
    }));
  }

  it("commits one object as one undoable command", () => {
    const engine = createTestEngine();
    const result = commitTransforms(engine, moved(["shape-1"], 25, 105));

    expect(result).toEqual({ ok: true, error: undefined });
    expect(engine.getHistoryState().undoCount).toBe(1);
    expect(geometry(engine, "shape-1")).toMatchObject({ xMm: 25, yMm: 105 });

    expect(engine.undo().ok).toBe(true);
    expect(geometry(engine, "shape-1")).toMatchObject({ xMm: 20, yMm: 100 });
    expect(engine.redo().ok).toBe(true);
    expect(geometry(engine, "shape-1")).toMatchObject({ xMm: 25, yMm: 105 });
  });

  it("commits a multi-object transform as one atomic undoable command", () => {
    const engine = createTestEngine();
    const transforms: ObjectTransformMm[] = [
      { ...getObjectTransform(findObject("shape-1")), xMm: 25, yMm: 105 },
      {
        ...getObjectTransform(findObject("text-1")),
        xMm: 25,
        yMm: 25,
        widthMm: 150
      }
    ];
    const result = commitTransforms(engine, transforms);

    expect(result.ok).toBe(true);
    expect(engine.getHistoryState().undoCount).toBe(1);

    const undone = engine.undo();
    expect(undone.ok).toBe(true);
    expect(geometry(engine, "shape-1")).toMatchObject({ xMm: 20, yMm: 100 });
    expect(geometry(engine, "text-1")).toMatchObject({ xMm: 20, yMm: 20 });

    expect(engine.redo().ok).toBe(true);
    expect(geometry(engine, "shape-1")).toMatchObject({ xMm: 25, yMm: 105 });
    expect(geometry(engine, "text-1")).toMatchObject({ xMm: 25, yMm: 25 });
  });

  it("does not record history when the engine rejects the transform", () => {
    const engine = createTestEngine();
    const locked = getObjectTransform(findObject("locked-shape"));
    const historyBefore = engine.getHistoryState();
    const documentBefore = engine.getDocument();

    const result = commitTransforms(engine, [{ ...locked, xMm: 0, yMm: 0 }]);

    expect(result.ok).toBe(false);
    expect(result.error?.code).toBe("object_locked");
    expect(engine.getHistoryState()).toEqual(historyBefore);
    expect(engine.getDocument()).toEqual(documentBefore);
  });

  it("treats an empty transform list as a no-op", () => {
    const engine = createTestEngine();
    expect(commitTransforms(engine, [])).toEqual({
      ok: true,
      error: undefined
    });
    expect(engine.getHistoryState().undoCount).toBe(0);
  });
});

describe("transform maps", () => {
  it("indexes preview transforms by object ID", () => {
    const transforms = [
      getObjectTransform(findObject("shape-1")),
      getObjectTransform(findObject("text-1"))
    ];
    const map = transformsById(transforms);

    expect(map.size).toBe(2);
    expect(map.get("text-1")?.objectId).toBe("text-1");
  });
});
