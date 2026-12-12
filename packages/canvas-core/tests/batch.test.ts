import { describe, expect, it } from "vitest";
import {
  DESIGN_DOCUMENT_SCHEMA_VERSION,
  DesignDocumentSchema,
  GarmentTemplateSchema,
  type DesignDocument
} from "@clothing-studio/design-types";
import {
  EditorEngine,
  applyCommandToDocument,
  createEditorEngine,
  type EditorCommand
} from "../src";

const template = GarmentTemplateSchema.parse({
  id: "classic-tee",
  version: "1.0.0",
  name: "Classic Tee",
  preview3d: {
    model: { kind: "storage", key: "models/classic-tee.glb" },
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
          id: "front-chest",
          name: "Front Chest",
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

function makeDocument(overrides: Record<string, unknown> = {}): DesignDocument {
  return DesignDocumentSchema.parse({
    schemaVersion: DESIGN_DOCUMENT_SCHEMA_VERSION,
    id: "batch-design",
    metadata: {
      name: "Batch",
      createdAt: "2026-12-12T10:00:00.000Z",
      updatedAt: "2026-12-12T10:00:00.000Z"
    },
    garment: { templateId: "classic-tee", templateVersion: "1.0.0" },
    assets: [],
    views: [
      {
        id: "front",
        objects: [
          {
            id: "a",
            type: "shape",
            printAreaId: "front-chest",
            shape: "rectangle",
            xMm: 20,
            yMm: 20,
            widthMm: 40,
            heightMm: 30,
            fill: "#111111"
          },
          {
            id: "b",
            type: "shape",
            printAreaId: "front-chest",
            shape: "ellipse",
            xMm: 80,
            yMm: 60,
            widthMm: 30,
            heightMm: 20,
            fill: "#222222"
          }
        ]
      }
    ],
    ...overrides
  });
}

function findGeometry(engine: EditorEngine, objectId: string) {
  const object = engine
    .getDocument()
    .views[0]?.objects.find((candidate) => candidate.id === objectId);

  if (!object) {
    throw new Error(`Missing object ${objectId}`);
  }

  return {
    xMm: object.xMm,
    yMm: object.yMm,
    widthMm: object.widthMm,
    heightMm: object.heightMm,
    rotationDegrees: object.rotationDegrees
  };
}

describe("batch_update_objects", () => {
  it("applies mixed geometry operations atomically as one undoable step", () => {
    const engine = createEditorEngine(makeDocument(), {
      garmentTemplate: template
    });
    const command: EditorCommand = {
      type: "batch_update_objects",
      operations: [
        { type: "move_object", objectId: "a", xMm: 30, yMm: 40 },
        {
          type: "update_object",
          objectId: "b",
          patch: {
            xMm: 70,
            widthMm: 45,
            heightMm: 25,
            rotationDegrees: 30
          }
        }
      ]
    };

    const result = engine.dispatch(command);
    expect(result.ok).toBe(true);
    expect(engine.getHistoryState().undoCount).toBe(1);
    expect(findGeometry(engine, "a")).toMatchObject({ xMm: 30, yMm: 40 });
    expect(findGeometry(engine, "b")).toMatchObject({
      xMm: 70,
      yMm: 60,
      widthMm: 45,
      heightMm: 25,
      rotationDegrees: 30
    });

    expect(engine.undo().ok).toBe(true);
    expect(findGeometry(engine, "a")).toMatchObject({ xMm: 20, yMm: 20 });
    expect(findGeometry(engine, "b")).toMatchObject({
      xMm: 80,
      yMm: 60,
      widthMm: 30,
      heightMm: 20,
      rotationDegrees: 0
    });

    expect(engine.redo().ok).toBe(true);
    expect(findGeometry(engine, "a")).toMatchObject({ xMm: 30, yMm: 40 });
    expect(findGeometry(engine, "b")).toMatchObject({
      widthMm: 45,
      rotationDegrees: 30
    });
  });

  it("rejects an invalid operation without partially mutating the document or history", () => {
    const engine = createEditorEngine(makeDocument(), {
      garmentTemplate: template
    });
    const before = engine.getDocument();
    const historyBefore = engine.getHistoryState();

    const result = engine.dispatch({
      type: "batch_update_objects",
      operations: [
        { type: "move_object", objectId: "a", xMm: 40, yMm: 40 },
        { type: "move_object", objectId: "missing", xMm: 10, yMm: 10 }
      ]
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("object_not_found");
    }
    expect(engine.getDocument()).toEqual(before);
    expect(engine.getHistoryState()).toEqual(historyBefore);
  });

  it("rejects duplicate object IDs", () => {
    const engine = createEditorEngine(makeDocument());
    const before = engine.getDocument();

    const result = engine.dispatch({
      type: "batch_update_objects",
      operations: [
        { type: "move_object", objectId: "a", xMm: 30, yMm: 30 },
        { type: "rotate_object", objectId: "a", rotationDegrees: 15 }
      ]
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("invalid_command");
      expect(result.error.message).toContain("Duplicate object ID");
    }
    expect(engine.getDocument()).toEqual(before);
    expect(engine.getHistoryState().undoCount).toBe(0);
  });

  it("applies a combined geometry update to one object as one undo step", () => {
    const engine = createEditorEngine(makeDocument());
    const result = engine.dispatch({
      type: "batch_update_objects",
      operations: [
        {
          type: "update_object",
          objectId: "a",
          patch: {
            xMm: 25,
            yMm: 21,
            widthMm: 44,
            heightMm: 33,
            rotationDegrees: 18
          }
        }
      ]
    });

    expect(result.ok).toBe(true);
    expect(engine.getHistoryState().undoCount).toBe(1);
    expect(findGeometry(engine, "a")).toMatchObject({
      xMm: 25,
      yMm: 21,
      widthMm: 44,
      heightMm: 33,
      rotationDegrees: 18
    });

    expect(engine.undo().ok).toBe(true);
    expect(findGeometry(engine, "a")).toMatchObject({
      xMm: 20,
      yMm: 20,
      widthMm: 40,
      heightMm: 30,
      rotationDegrees: 0
    });

    expect(engine.redo().ok).toBe(true);
    expect(findGeometry(engine, "a")).toMatchObject({
      xMm: 25,
      rotationDegrees: 18
    });
  });

  it("rolls back earlier operations when a later operation hits a locked object", () => {
    const engine = createEditorEngine(
      makeDocument({
        views: [
          {
            id: "front",
            objects: [
              {
                id: "a",
                type: "shape",
                printAreaId: "front-chest",
                shape: "rectangle",
                xMm: 20,
                yMm: 20,
                widthMm: 40,
                heightMm: 30,
                fill: "#111111"
              },
              {
                id: "locked",
                type: "shape",
                printAreaId: "front-chest",
                shape: "rectangle",
                xMm: 80,
                yMm: 80,
                widthMm: 20,
                heightMm: 20,
                fill: "#222222",
                locked: true
              }
            ]
          }
        ]
      })
    );
    const before = engine.getDocument();

    const result = engine.dispatch({
      type: "batch_update_objects",
      operations: [
        { type: "move_object", objectId: "a", xMm: 30, yMm: 30 },
        { type: "move_object", objectId: "locked", xMm: 10, yMm: 10 }
      ]
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("object_locked");
    }
    expect(engine.getDocument()).toEqual(before);
    expect(engine.getHistoryState().undoCount).toBe(0);
  });

  it("rejects locked objects and invalid values without committing", () => {    const engine = createEditorEngine(
      makeDocument({
        views: [
          {
            id: "front",
            objects: [
              {
                id: "a",
                type: "shape",
                printAreaId: "front-chest",
                shape: "rectangle",
                xMm: 20,
                yMm: 20,
                widthMm: 40,
                heightMm: 30,
                fill: "#111111",
                locked: true
              }
            ]
          }
        ]
      })
    );
    const before = engine.getDocument();

    const lockedResult = engine.dispatch({
      type: "batch_update_objects",
      operations: [{ type: "move_object", objectId: "a", xMm: 30, yMm: 30 }]
    });
    expect(lockedResult.ok).toBe(false);
    if (!lockedResult.ok) {
      expect(lockedResult.error.code).toBe("object_locked");
    }
    expect(engine.getDocument()).toEqual(before);

    const invalidResult = engine.dispatch({
      type: "batch_update_objects",
      operations: [
        {
          type: "resize_object",
          objectId: "a",
          widthMm: -10,
          heightMm: 30
        }
      ]
    });
    expect(invalidResult.ok).toBe(false);
    if (!invalidResult.ok) {
      expect(invalidResult.error.code).toBe("invalid_command");
    }
    expect(engine.getDocument()).toEqual(before);
  });

  it("rejects empty batches and non-geometry commands", () => {
    const engine = createEditorEngine(makeDocument());
    const before = engine.getDocument();

    const empty = engine.dispatch({
      type: "batch_update_objects",
      operations: []
    });
    expect(empty.ok).toBe(false);
    if (!empty.ok) {
      expect(empty.error.code).toBe("invalid_command");
    }

    const nonGeometry = engine.dispatch({
      type: "batch_update_objects",
      operations: [{ type: "remove_object", objectId: "a" }]
    } as unknown as EditorCommand);
    expect(nonGeometry.ok).toBe(false);
    expect(engine.getDocument()).toEqual(before);
  });

  it("rejects the whole batch when a garment constraint is violated", () => {
    const engine = createEditorEngine(makeDocument(), {
      garmentTemplate: template
    });
    const before = engine.getDocument();

    const result = engine.dispatch({
      type: "batch_update_objects",
      operations: [
        { type: "move_object", objectId: "a", xMm: 25, yMm: 25 },
        { type: "move_object", objectId: "b", xMm: 190, yMm: 25 }
      ]
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("garment_validation_failed");
    }
    expect(engine.getDocument()).toEqual(before);
    expect(engine.getHistoryState().undoCount).toBe(0);
  });

  it("standalone applyCommandToDocument is atomic and does not mutate its input", () => {
    const document = makeDocument();
    const before = JSON.stringify(document);

    const failed = applyCommandToDocument(document, {
      type: "batch_update_objects",
      operations: [
        { type: "move_object", objectId: "a", xMm: 99, yMm: 99 },
        { type: "move_object", objectId: "absent", xMm: 1, yMm: 1 }
      ]
    });
    expect(failed.ok).toBe(false);
    expect(JSON.stringify(document)).toBe(before);

    const succeeded = applyCommandToDocument(document, {
      type: "batch_update_objects",
      operations: [
        { type: "move_object", objectId: "a", xMm: 25, yMm: 25 },
        { type: "move_object", objectId: "b", xMm: 85, yMm: 65 }
      ]
    });
    expect(succeeded.ok).toBe(true);
    expect(JSON.stringify(document)).toBe(before);
    if (succeeded.ok) {
      const objects = succeeded.document.views[0]?.objects ?? [];
      expect(objects.find((object) => object.id === "a")?.xMm).toBe(25);
      expect(objects.find((object) => object.id === "b")?.yMm).toBe(65);
    }
  });
});
