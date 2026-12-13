import { describe, expect, it } from "vitest";
import { DesignDocumentSchema, type DesignDocument } from "@clothing-studio/design-types";
import {
  applyCommandToDocument,
  createEditorEngine,
  type EditorEngine
} from "../src";

function createDocument(): DesignDocument {
  return DesignDocumentSchema.parse({
    schemaVersion: 1,
    id: "doc-batch-apply",
    metadata: {
      name: "Batch apply",
      createdAt: "2026-12-12T10:00:00.000Z",
      updatedAt: "2026-12-12T10:00:00.000Z"
    },
    garment: { templateId: "tee", templateVersion: "1.0.0" },
    assets: [],
    views: [
      {
        id: "front",
        objects: [
          {
            id: "a",
            type: "shape",
            printAreaId: "chest",
            shape: "rectangle",
            xMm: 0,
            yMm: 0,
            widthMm: 20,
            heightMm: 20,
            fill: "#111111",
            strokeWidthMm: 0
          },
          {
            id: "b",
            type: "shape",
            printAreaId: "chest",
            shape: "rectangle",
            xMm: 30,
            yMm: 30,
            widthMm: 20,
            heightMm: 20,
            fill: "#222222",
            strokeWidthMm: 0
          }
        ]
      }
    ]
  });
}

function getObjects(engine: EditorEngine) {
  return engine.getDocument().views[0]?.objects ?? [];
}

describe("batch_apply_operations", () => {
  it("removes several objects as one atomic, undoable step", () => {
    const engine = createEditorEngine(createDocument());

    const result = engine.dispatch({
      type: "batch_apply_operations",
      operations: [
        { type: "remove_object", objectId: "a" },
        { type: "remove_object", objectId: "b" }
      ]
    });

    expect(result.ok).toBe(true);
    expect(getObjects(engine)).toHaveLength(0);
    expect(engine.getHistoryState().undoCount).toBe(1);

    expect(engine.undo().ok).toBe(true);
    expect(getObjects(engine).map((object) => object.id)).toEqual(["a", "b"]);
  });

  it("adds several objects in one command and preserves order", () => {
    const engine = createEditorEngine(createDocument());

    const result = engine.dispatch({
      type: "batch_apply_operations",
      operations: [
        {
          type: "add_object",
          viewId: "front",
          object: {
            id: "c",
            type: "shape",
            printAreaId: "chest",
            shape: "ellipse",
            xMm: 0,
            yMm: 0,
            widthMm: 10,
            heightMm: 10,
            fill: "#333333",
            strokeWidthMm: 0,
            zIndex: 2
          }
        },
        {
          type: "add_object",
          viewId: "front",
          object: {
            id: "d",
            type: "shape",
            printAreaId: "chest",
            shape: "ellipse",
            xMm: 0,
            yMm: 0,
            widthMm: 10,
            heightMm: 10,
            fill: "#444444",
            strokeWidthMm: 0,
            zIndex: 3
          }
        }
      ]
    });

    expect(result.ok).toBe(true);
    expect(getObjects(engine).map((object) => object.id)).toEqual([
      "a",
      "b",
      "c",
      "d"
    ]);
    expect(engine.getHistoryState().undoCount).toBe(1);
  });

  it("rejects the whole batch when one operation is invalid", () => {
    const engine = createEditorEngine(createDocument());

    const result = engine.dispatch({
      type: "batch_apply_operations",
      operations: [
        { type: "remove_object", objectId: "a" },
        { type: "remove_object", objectId: "missing" }
      ]
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("object_not_found");
    }
    // Nothing was applied and no history entry was recorded.
    expect(getObjects(engine).map((object) => object.id)).toEqual(["a", "b"]);
    expect(engine.getHistoryState().undoCount).toBe(0);
  });

  it("rejects removing a locked object within a batch", () => {
    const engine = createEditorEngine(createDocument());
    engine.dispatch({
      type: "update_object",
      objectId: "a",
      patch: { locked: true }
    });

    const undoBefore = engine.getHistoryState().undoCount;
    const result = engine.dispatch({
      type: "batch_apply_operations",
      operations: [
        { type: "remove_object", objectId: "b" },
        { type: "remove_object", objectId: "a" }
      ]
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("object_locked");
    }
    expect(getObjects(engine).map((object) => object.id)).toEqual(["a", "b"]);
    expect(engine.getHistoryState().undoCount).toBe(undoBefore);
  });

  it("validates the command shape and requires at least one operation", () => {
    const document = createDocument();

    expect(
      applyCommandToDocument(document, {
        type: "batch_apply_operations",
        operations: []
      }).ok
    ).toBe(false);

    expect(
      applyCommandToDocument(document, {
        type: "batch_apply_operations",
        operations: [],
        extra: true
      }).ok
    ).toBe(false);
  });

  it("supports mixed geometry and property updates atomically", () => {
    const engine = createEditorEngine(createDocument());

    const result = engine.dispatch({
      type: "batch_apply_operations",
      operations: [
        { type: "move_object", objectId: "a", xMm: 50, yMm: 50 },
        {
          type: "update_object",
          objectId: "b",
          patch: { fill: "#abcdef", zIndex: 5 }
        }
      ]
    });

    expect(result.ok).toBe(true);
    const objects = getObjects(engine);
    const a = objects.find((object) => object.id === "a");
    const b = objects.find((object) => object.id === "b");

    expect(a?.xMm).toBe(50);
    expect(a?.yMm).toBe(50);
    expect(b?.type === "shape" ? b.fill : undefined).toBe("#abcdef");
    expect(b?.zIndex).toBe(5);
  });
});

describe("object names", () => {
  it("renames an object and clears the name back to undefined", () => {
    const engine = createEditorEngine(createDocument());

    expect(
      engine.dispatch({
        type: "update_object",
        objectId: "a",
        patch: { name: "Hero block" }
      }).ok
    ).toBe(true);
    expect(getObjects(engine).find((o) => o.id === "a")?.name).toBe("Hero block");

    expect(
      engine.dispatch({
        type: "update_object",
        objectId: "a",
        patch: { name: null }
      }).ok
    ).toBe(true);
    expect(getObjects(engine).find((o) => o.id === "a")?.name).toBeUndefined();
  });

  it("rejects an empty name", () => {
    const engine = createEditorEngine(createDocument());
    const result = engine.dispatch({
      type: "update_object",
      objectId: "a",
      patch: { name: "   " }
    });

    expect(result.ok).toBe(false);
  });

  it("refuses to rename a locked object", () => {
    const engine = createEditorEngine(createDocument());
    engine.dispatch({
      type: "update_object",
      objectId: "a",
      patch: { locked: true }
    });

    const result = engine.dispatch({
      type: "update_object",
      objectId: "a",
      patch: { name: "Nope" }
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("object_locked");
    }
  });
});

describe("rename_document", () => {
  it("renames the document as one undoable command", () => {
    const engine = createEditorEngine(createDocument());

    const result = engine.dispatch({ type: "rename_document", name: "Summer tee" });
    expect(result.ok).toBe(true);
    expect(engine.getDocument().metadata.name).toBe("Summer tee");
    expect(engine.getHistoryState().undoCount).toBe(1);

    expect(engine.undo().ok).toBe(true);
    expect(engine.getDocument().metadata.name).toBe("Batch apply");
  });

  it("rejects an empty or whitespace-only name", () => {
    const engine = createEditorEngine(createDocument());
    expect(engine.dispatch({ type: "rename_document", name: "" }).ok).toBe(false);
    expect(engine.dispatch({ type: "rename_document", name: "   " }).ok).toBe(false);
    expect(engine.getDocument().metadata.name).toBe("Batch apply");
  });
});
