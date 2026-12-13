import { describe, expect, it } from "vitest";
import {
  DESIGN_DOCUMENT_SCHEMA_VERSION,
  DesignDocumentSchema,
  GarmentTemplateSchema,
  type DesignDocument
} from "@clothing-studio/design-types";
import {
  applyCommandToDocument,
  createEditorEngine,
  type EditorEngine
} from "../src";

function createDocument(): DesignDocument {
  return DesignDocumentSchema.parse({
    schemaVersion: DESIGN_DOCUMENT_SCHEMA_VERSION,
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

/**
 * Garment template matching `createDocument`. Cross-reference validation (print
 * areas, views) only runs when the engine knows the template, so tests that
 * assert `unknown_print_area` / `view_not_found` must use this.
 */
const template = GarmentTemplateSchema.parse({
  id: "tee",
  version: "1.0.0",
  name: "Tee",
  preview3d: {
    model: { kind: "storage", key: "models/tee.glb" },
    format: "glb"
  },
  views: [
    {
      id: "front",
      name: "Front",
      widthMm: 300,
      heightMm: 400,
      printAreas: [
        {
          id: "chest",
          name: "Chest",
          xMm: 50,
          yMm: 60,
          widthMm: 200,
          heightMm: 250,
          safeZoneMm: { top: 10, right: 10, bottom: 10, left: 10 }
        }
      ]
    }
  ]
});

function createTempletedEngine(): EditorEngine {
  return createEditorEngine(createDocument(), { garmentTemplate: template });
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

describe("batch_apply_operations — atomicity and history guarantees", () => {
  it("rejects a duplicate object ID within the batch without partial mutation", () => {
    const engine = createEditorEngine(createDocument());
    const before = structuredClone(engine.getDocument());

    const result = engine.dispatch({
      type: "batch_apply_operations",
      operations: [
        { type: "remove_object", objectId: "a" },
        {
          type: "add_object",
          viewId: "front",
          object: {
            id: "b",
            type: "shape",
            printAreaId: "chest",
            shape: "rectangle",
            xMm: 0,
            yMm: 0,
            widthMm: 10,
            heightMm: 10,
            fill: "#333333",
            strokeWidthMm: 0,
            zIndex: 4
          }
        }
      ]
    });

    expect(result.ok).toBe(false);
    // Whole document unchanged: the earlier remove was rolled back with the batch.
    expect(engine.getDocument()).toEqual(before);
    expect(engine.getHistoryState().undoCount).toBe(0);
  });

  it("rejects a duplicate ID created by two adds in the same batch", () => {
    const engine = createEditorEngine(createDocument());
    const duplicateAdd = {
      type: "add_object" as const,
      viewId: "front",
      object: {
        id: "same-id",
        type: "shape" as const,
        printAreaId: "chest",
        shape: "rectangle" as const,
        xMm: 0,
        yMm: 0,
        widthMm: 10,
        heightMm: 10,
        fill: "#333333",
        strokeWidthMm: 0,
        zIndex: 4
      }
    };

    const result = engine.dispatch({
      type: "batch_apply_operations",
      operations: [duplicateAdd, duplicateAdd]
    });

    expect(result.ok).toBe(false);
    expect(getObjects(engine)).toHaveLength(2);
    expect(engine.getHistoryState().undoCount).toBe(0);
  });

  it("rejects an unknown print area reference", () => {
    const engine = createTempletedEngine();

    const result = engine.dispatch({
      type: "batch_apply_operations",
      operations: [
        {
          type: "add_object",
          viewId: "front",
          object: {
            id: "orphan",
            type: "shape",
            printAreaId: "does-not-exist",
            shape: "rectangle",
            xMm: 0,
            yMm: 0,
            widthMm: 10,
            heightMm: 10,
            fill: "#333333",
            strokeWidthMm: 0,
            zIndex: 4
          }
        }
      ]
    });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    // The engine surfaces template violations as `garment_validation_failed`
    // and carries the specific `unknown_print_area` issue in `issues`.
    expect(result.error.code).toBe("garment_validation_failed");
    expect(
      result.error.issues?.some((issue) => issue.code === "unknown_print_area")
    ).toBe(true);
    expect(getObjects(engine)).toHaveLength(2);
  });

  it("rejects an unknown view id", () => {
    const engine = createTempletedEngine();

    const result = engine.dispatch({
      type: "batch_apply_operations",
      operations: [
        { type: "add_object", viewId: "nope", object: {
          id: "x",
          type: "shape",
          printAreaId: "chest",
          shape: "rectangle",
          xMm: 0,
          yMm: 0,
          widthMm: 10,
          heightMm: 10,
          fill: "#333333",
          strokeWidthMm: 0,
          zIndex: 4
        } }
      ]
    });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.code).toBe("view_not_found");
  });

  it("records exactly one history entry and supports redo", () => {
    const engine = createEditorEngine(createDocument());

    expect(
      engine.dispatch({
        type: "batch_apply_operations",
        operations: [
          { type: "remove_object", objectId: "a" },
          { type: "remove_object", objectId: "b" }
        ]
      }).ok
    ).toBe(true);

    const afterBatch = engine.getHistoryState();
    expect(afterBatch.undoCount).toBe(1);
    expect(afterBatch.redoCount).toBe(0);

    expect(engine.undo().ok).toBe(true);
    expect(engine.getHistoryState().undoCount).toBe(0);
    expect(engine.getHistoryState().redoCount).toBe(1);

    expect(engine.redo().ok).toBe(true);
    expect(getObjects(engine)).toHaveLength(0);
    expect(engine.getHistoryState().undoCount).toBe(1);
  });

  it("rejects an entire batch that mixes a valid unlink with a locked removal", () => {
    const engine = createEditorEngine(createDocument());
    engine.dispatch({ type: "update_object", objectId: "b", patch: { locked: true } });
    const before = structuredClone(engine.getDocument());
    const undoBefore = engine.getHistoryState().undoCount;

    const result = engine.dispatch({
      type: "batch_apply_operations",
      operations: [
        { type: "move_object", objectId: "a", xMm: 99, yMm: 99 },
        { type: "remove_object", objectId: "b" }
      ]
    });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.code).toBe("object_locked");
    expect(engine.getDocument()).toEqual(before);
    expect(engine.getHistoryState().undoCount).toBe(undoBefore);
  });

  it("rejects an empty operations array at the engine boundary", () => {
    const engine = createEditorEngine(createDocument());
    expect(
      engine.dispatch({ type: "batch_apply_operations", operations: [] }).ok
    ).toBe(false);
    expect(engine.getHistoryState().undoCount).toBe(0);
  });

  it("leaves the existing single-object commands unchanged", () => {
    const engine = createEditorEngine(createDocument());

    // move_object still behaves as a standalone, undoable command.
    expect(
      engine.dispatch({ type: "move_object", objectId: "a", xMm: 40, yMm: 40 }).ok
    ).toBe(true);
    expect(getObjects(engine).find((o) => o.id === "a")?.xMm).toBe(40);
    expect(engine.getHistoryState().undoCount).toBe(1);

    // update_object still refuses locked objects with the same error code.
    engine.dispatch({ type: "update_object", objectId: "b", patch: { locked: true } });
    const result = engine.dispatch({
      type: "update_object",
      objectId: "b",
      patch: { opacity: 0.5 }
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.code).toBe("object_locked");
  });
});

describe("rename_document — history and isolation", () => {
  it("does not disturb object data or selection", () => {
    const engine = createEditorEngine(createDocument());
    engine.selectObjects(["a"]);
    const objectsBefore = structuredClone(getObjects(engine));

    expect(engine.dispatch({ type: "rename_document", name: "Renamed" }).ok).toBe(true);

    expect(getObjects(engine)).toEqual(objectsBefore);
    expect(engine.getSelection()).toEqual(["a"]);
  });

  it("coalesces correctly through undo/redo cycles", () => {
    const engine = createEditorEngine(createDocument());

    engine.dispatch({ type: "rename_document", name: "One" });
    engine.dispatch({ type: "rename_document", name: "Two" });
    expect(engine.getHistoryState().undoCount).toBe(2);

    engine.undo();
    expect(engine.getDocument().metadata.name).toBe("One");
    engine.undo();
    expect(engine.getDocument().metadata.name).toBe("Batch apply");
    engine.redo();
    expect(engine.getDocument().metadata.name).toBe("One");
    engine.redo();
    expect(engine.getDocument().metadata.name).toBe("Two");
  });

  it("is not a valid nested batch operation", () => {
    // `batch_apply_operations` intentionally accepts only *object* operations.
    // Document-level commands are dispatched on their own, which keeps nesting
    // impossible and the atomicity contract easy to reason about.
    const engine = createEditorEngine(createDocument());

    const result = engine.dispatch({
      type: "batch_apply_operations",
      operations: [{ type: "rename_document", name: "Batched" }]
    });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.code).toBe("invalid_command");
    expect(engine.getDocument().metadata.name).toBe("Batch apply");
    expect(engine.getHistoryState().undoCount).toBe(0);
  });

  it("is rejected on a disposed engine", () => {
    const engine = createEditorEngine(createDocument());
    engine.dispose();
    const result = engine.dispatch({ type: "rename_document", name: "Nope" });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.code).toBe("engine_disposed");
  });
});

describe("initial document versioning", () => {
  it("loads a v1 document by migrating it to the current version", () => {
    const legacyV1 = { ...createDocument(), schemaVersion: 1 };
    const engine = createEditorEngine(legacyV1);

    expect(engine.getDocument().schemaVersion).toBe(DESIGN_DOCUMENT_SCHEMA_VERSION);
    expect(engine.getDocument().id).toBe("doc-batch-apply");
    // Object payloads survive the migration untouched.
    expect(getObjects(engine).map((object) => object.id)).toEqual(["a", "b"]);
  });

  it("still rejects documents newer than the supported version", () => {
    expect(() =>
      createEditorEngine({
        ...createDocument(),
        schemaVersion: DESIGN_DOCUMENT_SCHEMA_VERSION + 1
      })
    ).toThrow();
  });

  it("still rejects malformed documents", () => {
    expect(() => createEditorEngine({ not: "a document" })).toThrow();
  });
});
