import { describe, expect, it } from "vitest";
import type { DesignDocument, DesignObject } from "@clothing-studio/design-types";
import {
  canDragObject,
  commitObjectMove,
  nodeCenterToObjectPositionMm
} from "../src";
import { createTestEngine } from "./fixtures";

function findObject(document: DesignDocument, objectId: string): DesignObject {
  const object = document.views
    .flatMap((view) => view.objects)
    .find((candidate) => candidate.id === objectId);

  if (!object) {
    throw new Error(`Expected fixture object "${objectId}"`);
  }

  return object;
}

describe("object drag rules", () => {
  it("allows unlocked objects and rejects locked objects", () => {
    const engine = createTestEngine();
    const document = engine.getDocument();

    expect(canDragObject(findObject(document, "shape-1"))).toBe(true);
    expect(canDragObject(findObject(document, "locked-shape"))).toBe(false);
  });

  it("converts a Konva centre back to the canonical top-left position", () => {
    const engine = createTestEngine();
    const object = findObject(engine.getDocument(), "shape-1");

    expect(nodeCenterToObjectPositionMm(object, 60, 140)).toEqual({
      xMm: 20,
      yMm: 100
    });
  });

  it("uses the same centre conversion for rotated objects", () => {
    const engine = createTestEngine();
    const rotated = findObject(engine.getDocument(), "text-1");

    expect(nodeCenterToObjectPositionMm(rotated, 100, 40)).toEqual({
      xMm: 20,
      yMm: 20
    });
  });
});

describe("drag command commit", () => {
  it("commits a completed drag as exactly one undoable command", () => {
    const engine = createTestEngine();
    const before = findObject(engine.getDocument(), "shape-1");
    expect(engine.getHistoryState().undoCount).toBe(0);

    const result = commitObjectMove(engine, before, {
      xMm: 40,
      yMm: 120
    });

    expect(result).toEqual({ ok: true, error: undefined });
    expect(engine.getHistoryState().undoCount).toBe(1);

    const moved = findObject(engine.getDocument(), "shape-1");
    expect(moved.xMm).toBe(40);
    expect(moved.yMm).toBe(120);

    expect(engine.undo().ok).toBe(true);
    const restored = findObject(engine.getDocument(), "shape-1");
    expect(restored.xMm).toBe(20);
    expect(restored.yMm).toBe(100);
  });

  it("does not change the document or history when the object is locked", () => {
    const engine = createTestEngine();
    const locked = findObject(engine.getDocument(), "locked-shape");
    const historyBefore = engine.getHistoryState();

    const result = commitObjectMove(engine, locked, {
      xMm: 20,
      yMm: 20
    });

    expect(result.ok).toBe(false);
    expect(result.error?.code).toBe("object_locked");
    expect(engine.getHistoryState()).toEqual(historyBefore);

    const unchanged = findObject(engine.getDocument(), "locked-shape");
    expect(unchanged.xMm).toBe(locked.xMm);
    expect(unchanged.yMm).toBe(locked.yMm);
  });

  it("rejects non-finite drag positions before dispatching", () => {
    const engine = createTestEngine();
    const object = findObject(engine.getDocument(), "shape-1");
    const historyBefore = engine.getHistoryState();

    const result = commitObjectMove(engine, object, {
      xMm: Number.NaN,
      yMm: 120
    });

    expect(result.ok).toBe(false);
    expect(result.error?.code).toBe("invalid_command");
    expect(engine.getHistoryState()).toEqual(historyBefore);
  });

  it("surfaces engine validation when the drag leaves the print area", () => {
    const engine = createTestEngine();
    const object = findObject(engine.getDocument(), "shape-1");
    const historyBefore = engine.getHistoryState();

    const result = commitObjectMove(engine, object, {
      xMm: -100,
      yMm: 120
    });

    expect(result.ok).toBe(false);
    expect(result.error?.code).toBe("garment_validation_failed");
    expect(engine.getHistoryState()).toEqual(historyBefore);
  });
});
