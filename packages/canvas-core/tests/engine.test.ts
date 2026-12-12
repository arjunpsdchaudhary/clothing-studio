import { describe, expect, it, vi } from "vitest";
import {
  DESIGN_DOCUMENT_SCHEMA_VERSION,
  GarmentTemplateSchema,
  migrateDesignDocument,
  type DesignDocument
} from "@clothing-studio/design-types";
import packageJson from "../package.json";
import {
  EditorEngine,
  EditorEngineError,
  applyCommandToDocument,
  createEditorEngine,
  type EditorChangeEvent,
  type EditorCommand
} from "../src";

function deepFreeze<T>(value: T): T {
  if (typeof value === "object" && value !== null) {
    Object.freeze(value);
    for (const child of Object.values(value)) {
      deepFreeze(child);
    }
  }
  return value;
}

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
        },
        {
          id: "front-pocket",
          name: "Front Pocket",
          xMm: 60,
          yMm: 70,
          widthMm: 80,
          heightMm: 80,
          safeZoneMm: { top: 5, right: 5, bottom: 5, left: 5 }
        }
      ]
    },
    {
      id: "back",
      name: "Back",
      widthMm: 300,
      heightMm: 400,
      printAreas: [
        {
          id: "back-center",
          name: "Back Center",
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

function makeDocument(overrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: DESIGN_DOCUMENT_SCHEMA_VERSION,
    id: "design-1",
    metadata: {
      name: "My Shirt",
      createdAt: "2026-12-12T10:00:00.000Z",
      updatedAt: "2026-12-12T10:00:00.000Z"
    },
    garment: {
      templateId: "classic-tee",
      templateVersion: "1.0.0"
    },
    assets: [
      {
        id: "logo-asset",
        type: "image" as const,
        source: { kind: "storage" as const, key: "uploads/logo.png" },
        mimeType: "image/png" as const,
        widthPx: 1000,
        heightPx: 1000
      }
    ],
    views: [
      {
        id: "front",
        objects: [
          {
            id: "text-1",
            type: "text" as const,
            printAreaId: "front-chest",
            xMm: 20,
            yMm: 20,
            widthMm: 80,
            heightMm: 25,
            content: "Hello",
            fontFamily: "Inter",
            fontSizeMm: 10,
            color: "#111111"
          }
        ]
      }
    ],
    ...overrides
  };
}

describe("EditorEngine initialization and validation", () => {
  it("initializes from a valid DesignDocument and returns isolated clones", () => {
    const rawDoc = makeDocument();
    const engine = createEditorEngine(rawDoc, { garmentTemplate: template });

    expect(engine.getActiveViewId()).toBe("front");
    expect(engine.getSelection()).toEqual([]);
    expect(engine.getHistoryState()).toEqual({
      canUndo: false,
      canRedo: false,
      undoCount: 0,
      redoCount: 0,
      historyLimit: 100
    });
    expect(engine.getValidationResult()?.valid).toBe(true);

    const readDoc = engine.getDocument();
    readDoc.metadata.name = "Mutated externally";
    expect(engine.getDocument().metadata.name).toBe("My Shirt");
  });

  it("rejects invalid documents and mismatched garment templates on init", () => {
    expect(() =>
      createEditorEngine({ id: "missing-fields" })
    ).toThrow(EditorEngineError);

    expect(() =>
      createEditorEngine(
        makeDocument({
          garment: { templateId: "other-template", templateVersion: "1.0.0" }
        }),
        { garmentTemplate: template }
      )
    ).toThrow(EditorEngineError);

    expect(() =>
      createEditorEngine(makeDocument(), { initialViewId: "non-existent" })
    ).toThrow(EditorEngineError);

    expect(() =>
      createEditorEngine(makeDocument(), { historyLimit: -1 })
    ).toThrow(EditorEngineError);
  });
});

describe("EditorEngine commands", () => {
  it("supports add, update, move, resize, rotate, reorder, and remove object commands", () => {
    const engine = createEditorEngine(makeDocument(), {
      garmentTemplate: template
    });

    const addResult = engine.dispatch({
      type: "add_object",
      viewId: "front",
      object: {
        id: "rect-1",
        type: "shape",
        printAreaId: "front-chest",
        shape: "rectangle",
        xMm: 30,
        yMm: 60,
        widthMm: 50,
        heightMm: 40,
        fill: "#ff0000",
        stroke: "#000000",
        strokeWidthMm: 2
      }
    } satisfies EditorCommand);
    expect(addResult.ok).toBe(true);
    expect(engine.getDocument().views[0]?.objects).toHaveLength(2);

    const updateResult = engine.dispatch({
      type: "update_object",
      objectId: "rect-1",
      patch: { fill: "#00ff00", stroke: null, strokeWidthMm: 0 }
    } satisfies EditorCommand);
    expect(updateResult.ok).toBe(true);
    const updatedRect = engine.getDocument().views[0]?.objects[1];
    expect(updatedRect?.type).toBe("shape");
    if (updatedRect?.type === "shape") {
      expect(updatedRect.fill).toBe("#00ff00");
      expect(updatedRect.stroke).toBeUndefined();
    }

    const moveResult = engine.dispatch({
      type: "move_object",
      objectId: "rect-1",
      xMm: 15,
      yMm: 25,
      printAreaId: "front-pocket"
    } satisfies EditorCommand);
    expect(moveResult.ok).toBe(true);
    expect(engine.getDocument().views[0]?.objects[1]?.printAreaId).toBe(
      "front-pocket"
    );

    const resizeResult = engine.dispatch({
      type: "resize_object",
      objectId: "rect-1",
      widthMm: 40,
      heightMm: 30,
      xMm: 10,
      yMm: 20
    } satisfies EditorCommand);
    expect(resizeResult.ok).toBe(true);
    expect(engine.getDocument().views[0]?.objects[1]?.widthMm).toBe(40);

    const rotateResult = engine.dispatch({
      type: "rotate_object",
      objectId: "rect-1",
      rotationDegrees: 45
    } satisfies EditorCommand);
    expect(rotateResult.ok).toBe(true);
    expect(engine.getDocument().views[0]?.objects[1]?.rotationDegrees).toBe(45);

    const reorderResult = engine.dispatch({
      type: "reorder_object",
      objectId: "rect-1",
      targetIndex: 0,
      zIndex: 10
    } satisfies EditorCommand);
    expect(reorderResult.ok).toBe(true);
    expect(engine.getDocument().views[0]?.objects[0]?.id).toBe("rect-1");
    expect(engine.getDocument().views[0]?.objects[0]?.zIndex).toBe(10);

    const removeResult = engine.dispatch({
      type: "remove_object",
      objectId: "rect-1"
    } satisfies EditorCommand);
    expect(removeResult.ok).toBe(true);
    expect(engine.getDocument().views[0]?.objects).toHaveLength(1);
  });

  it("supports asset and view commands safely", () => {
    const engine = createEditorEngine(makeDocument(), {
      garmentTemplate: template
    });

    const addAssetRes = engine.dispatch({
      type: "add_asset",
      asset: {
        id: "badge-asset",
        type: "image",
        source: { kind: "url", url: "https://example.com/badge.png" },
        mimeType: "image/png",
        widthPx: 500,
        heightPx: 500
      }
    });
    expect(addAssetRes.ok).toBe(true);

    const addViewRes = engine.dispatch({
      type: "add_view",
      view: {
        id: "back",
        objects: [
          {
            id: "back-img",
            type: "image",
            printAreaId: "back-center",
            assetId: "badge-asset",
            xMm: 20,
            yMm: 20,
            widthMm: 80,
            heightMm: 80
          }
        ]
      }
    });
    expect(addViewRes.ok).toBe(true);
    expect(engine.getDocument().views).toHaveLength(2);

    // Cannot remove asset while image object references it
    const removeInUseRes = engine.dispatch({
      type: "remove_asset",
      assetId: "badge-asset"
    });
    expect(removeInUseRes.ok).toBe(false);
    if (!removeInUseRes.ok) {
      expect(removeInUseRes.error.code).toBe("asset_in_use");
    }

    // Removing the view removes the referencing object, allowing asset removal
    expect(engine.setActiveView("back").ok).toBe(true);
    const removeViewRes = engine.dispatch({
      type: "remove_view",
      viewId: "back"
    });
    expect(removeViewRes.ok).toBe(true);
    expect(engine.getActiveViewId()).toBe("front");

    const removeLastViewRes = engine.dispatch({
      type: "remove_view",
      viewId: "front"
    });
    expect(removeLastViewRes.ok).toBe(false);
    if (!removeLastViewRes.ok) {
      expect(removeLastViewRes.error.code).toBe("cannot_remove_last_view");
    }

    const removeAssetRes = engine.dispatch({
      type: "remove_asset",
      assetId: "badge-asset"
    });
    expect(removeAssetRes.ok).toBe(true);
  });

  it("enforces locked object protection while allowing unlock", () => {
    const engine = createEditorEngine(makeDocument());

    expect(
      engine.dispatch({
        type: "update_object",
        objectId: "text-1",
        patch: { locked: true }
      }).ok
    ).toBe(true);

    const blockedMove = engine.dispatch({
      type: "move_object",
      objectId: "text-1",
      xMm: 50,
      yMm: 50
    });
    expect(blockedMove.ok).toBe(false);
    if (!blockedMove.ok) {
      expect(blockedMove.error.code).toBe("object_locked");
    }

    const blockedRemove = engine.dispatch({
      type: "remove_object",
      objectId: "text-1"
    });
    expect(blockedRemove.ok).toBe(false);

    expect(
      engine.dispatch({
        type: "update_object",
        objectId: "text-1",
        patch: { locked: false }
      }).ok
    ).toBe(true);

    expect(
      engine.dispatch({
        type: "move_object",
        objectId: "text-1",
        xMm: 50,
        yMm: 50
      }).ok
    ).toBe(true);
  });

  it("rejects missing object IDs, invalid payloads, and failed garment bounds without corrupting state", () => {
    const engine = createEditorEngine(makeDocument(), {
      garmentTemplate: template
    });
    const listener = vi.fn();
    engine.subscribe(listener);

    const beforeDoc = engine.getDocument();

    const missingId = engine.dispatch({
      type: "move_object",
      objectId: "does-not-exist",
      xMm: 10,
      yMm: 10
    });
    expect(missingId.ok).toBe(false);
    if (!missingId.ok) {
      expect(missingId.error.code).toBe("object_not_found");
    }

    const invalidPayload = engine.dispatch({
      type: "resize_object",
      objectId: "text-1",
      widthMm: -10,
      heightMm: 20
    });
    expect(invalidPayload.ok).toBe(false);
    if (!invalidPayload.ok) {
      expect(invalidPayload.error.code).toBe("invalid_command");
    }

    const mismatchedPatch = engine.dispatch({
      type: "update_object",
      objectId: "text-1",
      patch: { fit: "cover" }
    });
    expect(mismatchedPatch.ok).toBe(false);
    if (!mismatchedPatch.ok) {
      expect(mismatchedPatch.error.code).toBe("invalid_command");
    }

    const outOfBoundsMove = engine.dispatch({
      type: "move_object",
      objectId: "text-1",
      xMm: 180,
      yMm: 20
    });
    expect(outOfBoundsMove.ok).toBe(false);
    if (!outOfBoundsMove.ok) {
      expect(outOfBoundsMove.error.code).toBe("garment_validation_failed");
    }

    expect(engine.getDocument()).toEqual(beforeDoc);
    expect(engine.getHistoryState().canUndo).toBe(false);
    expect(listener).not.toHaveBeenCalled();

    // Moving into safe-zone margin (inside print area) succeeds with a warning
    const safeZoneMove = engine.dispatch({
      type: "move_object",
      objectId: "text-1",
      xMm: 2,
      yMm: 20
    });
    expect(safeZoneMove.ok).toBe(true);
    if (safeZoneMove.ok) {
      expect(safeZoneMove.validation?.valid).toBe(true);
      expect(safeZoneMove.validation?.warnings[0]?.code).toBe(
        "outside_safe_zone"
      );
    }
  });
});

describe("EditorEngine history, undo/redo, and limits", () => {
  it("supports deterministic undo/redo and clears redo branch on new command", () => {
    const engine = createEditorEngine(makeDocument());

    engine.dispatch({
      type: "move_object",
      objectId: "text-1",
      xMm: 30,
      yMm: 30
    });
    engine.dispatch({
      type: "move_object",
      objectId: "text-1",
      xMm: 45,
      yMm: 45
    });

    expect(engine.getHistoryState()).toMatchObject({
      canUndo: true,
      canRedo: false,
      undoCount: 2,
      redoCount: 0
    });

    const undo1 = engine.undo();
    expect(undo1.ok).toBe(true);
    expect(engine.getDocument().views[0]?.objects[0]?.xMm).toBe(30);
    expect(engine.getHistoryState()).toMatchObject({
      canUndo: true,
      canRedo: true,
      undoCount: 1,
      redoCount: 1
    });

    const undo2 = engine.undo();
    expect(undo2.ok).toBe(true);
    expect(engine.getDocument().views[0]?.objects[0]?.xMm).toBe(20);
    expect(engine.getHistoryState()).toMatchObject({
      canUndo: false,
      canRedo: true,
      undoCount: 0,
      redoCount: 2
    });

    const undoAtBoundary = engine.undo();
    expect(undoAtBoundary.ok).toBe(false);
    if (!undoAtBoundary.ok) {
      expect(undoAtBoundary.error.code).toBe("nothing_to_undo");
    }

    const redo1 = engine.redo();
    expect(redo1.ok).toBe(true);
    expect(engine.getDocument().views[0]?.objects[0]?.xMm).toBe(30);

    // Executing a new command clears redo branch
    engine.dispatch({
      type: "update_object",
      objectId: "text-1",
      patch: { content: "Branched" }
    });
    expect(engine.getHistoryState()).toMatchObject({
      canUndo: true,
      canRedo: false,
      undoCount: 2,
      redoCount: 0
    });

    const redoCleared = engine.redo();
    expect(redoCleared.ok).toBe(false);
    if (!redoCleared.ok) {
      expect(redoCleared.error.code).toBe("nothing_to_redo");
    }
  });

  it("enforces configurable history limits cleanly", () => {
    const engine = createEditorEngine(makeDocument(), { historyLimit: 2 });

    engine.dispatch({ type: "move_object", objectId: "text-1", xMm: 21, yMm: 20 });
    engine.dispatch({ type: "move_object", objectId: "text-1", xMm: 22, yMm: 20 });
    engine.dispatch({ type: "move_object", objectId: "text-1", xMm: 23, yMm: 20 });

    expect(engine.getHistoryState().undoCount).toBe(2);

    expect(engine.undo().ok).toBe(true);
    expect(engine.getDocument().views[0]?.objects[0]?.xMm).toBe(22);

    expect(engine.undo().ok).toBe(true);
    expect(engine.getDocument().views[0]?.objects[0]?.xMm).toBe(21);

    expect(engine.undo().ok).toBe(false);

    const zeroHistoryEngine = createEditorEngine(makeDocument(), {
      historyLimit: 0
    });
    expect(
      zeroHistoryEngine.dispatch({
        type: "move_object",
        objectId: "text-1",
        xMm: 25,
        yMm: 25
      }).ok
    ).toBe(true);
    expect(zeroHistoryEngine.getHistoryState().canUndo).toBe(false);
    expect(zeroHistoryEngine.undo().ok).toBe(false);
  });
});

describe("EditorEngine subscriptions, disposal, selection, viewport, and serialization", () => {
  it("notifies subscribers and respects unsubscribe and dispose", () => {
    const engine = createEditorEngine(makeDocument());
    const events: EditorChangeEvent[] = [];

    const unsubscribe = engine.subscribe((event) => {
      events.push(event);
    });

    engine.dispatch({
      type: "move_object",
      objectId: "text-1",
      xMm: 35,
      yMm: 25
    });
    engine.selectObjects(["text-1"]);
    engine.setViewport({ zoom: 2, panX: 120, panY: 80 });
    engine.undo();

    expect(events.map((e) => e.reason)).toEqual([
      "command",
      "selection",
      "viewport",
      "undo"
    ]);

    unsubscribe();
    engine.dispatch({
      type: "move_object",
      objectId: "text-1",
      xMm: 40,
      yMm: 25
    });
    expect(events).toHaveLength(4);

    engine.dispose();
    expect(engine.isDisposed()).toBe(true);

    const afterDispose = engine.dispatch({
      type: "move_object",
      objectId: "text-1",
      xMm: 50,
      yMm: 25
    });
    expect(afterDispose.ok).toBe(false);
    if (!afterDispose.ok) {
      expect(afterDispose.error.code).toBe("engine_disposed");
    }
    expect(() => engine.setViewport({ zoom: 3 })).toThrow(EditorEngineError);
  });

  it("keeps selection and viewport strictly isolated from DesignDocument serialization and reconstructs cleanly", () => {
    const engine = createEditorEngine(makeDocument(), {
      garmentTemplate: template,
      initialViewport: { zoom: 1.5, panX: 40, panY: 60 }
    });

    expect(engine.selectObjects(["text-1"]).ok).toBe(true);
    engine.setViewport({ zoom: 2.5, panX: -120, panY: 300, widthPx: 800, heightPx: 600 });

    engine.dispatch({
      type: "move_object",
      objectId: "text-1",
      xMm: 42,
      yMm: 44
    });

    const serialized = engine.serializeDocument();
    const parsedJson: unknown = JSON.parse(serialized);
    const migrated = migrateDesignDocument(parsedJson);

    expect(migrated.success).toBe(true);
    if (!migrated.success) {
      throw new Error("Expected serialized document to pass migration/schema");
    }

    const rawRecord = parsedJson as Record<string, unknown>;
    expect("zoom" in rawRecord).toBe(false);
    expect("viewport" in rawRecord).toBe(false);
    expect("selectedObjectIds" in rawRecord).toBe(false);
    expect("activeViewId" in rawRecord).toBe(false);

    // Reconstruct a new engine from serialized JSON
    const reconstructed = new EditorEngine(migrated.document as DesignDocument, {
      garmentTemplate: template
    });
    expect(reconstructed.getDocument()).toEqual(engine.getDocument());
    expect(reconstructed.getViewport()).toEqual({ zoom: 1, panX: 0, panY: 0 });
    expect(reconstructed.getSelection()).toEqual([]);

    // Viewport changes never push onto undo history
    expect(engine.getHistoryState().undoCount).toBe(1);
    engine.undo();
    expect(engine.getViewport()).toEqual({
      zoom: 2.5,
      panX: -120,
      panY: 300,
      widthPx: 800,
      heightPx: 600
    });
  });

  it("prunes selection automatically when selected object is removed or undone", () => {
    const engine = createEditorEngine(makeDocument());

    engine.dispatch({
      type: "add_object",
      viewId: "front",
      object: {
        id: "rect-1",
        type: "shape",
        printAreaId: "front-chest",
        shape: "rectangle",
        xMm: 10,
        yMm: 10,
        widthMm: 30,
        heightMm: 30,
        fill: "#ffffff"
      }
    });

    expect(engine.selectObjects(["text-1", "rect-1", "text-1"])).toEqual({
      ok: true,
      selectedObjectIds: ["text-1", "rect-1"]
    });

    engine.dispatch({ type: "remove_object", objectId: "rect-1" });
    expect(engine.getSelection()).toEqual(["text-1"]);

    engine.undo();
    // Restored rect-1 is not auto-selected, text-1 remains selected
    expect(engine.getSelection()).toEqual(["text-1"]);

    // Undoing add_object removes rect-1 again safely
    engine.selectObjects(["rect-1"]);
    engine.undo();
    expect(engine.getSelection()).toEqual([]);
  });
});

describe("canvas-core audit regressions", () => {
  it("isolates internal state from external mutations on inputs, getters, snapshots, and subscriber events", () => {
    const rawDoc = makeDocument();
    const rawTemplate = structuredClone(template);
    const engine = createEditorEngine(deepFreeze(structuredClone(rawDoc)), {
      garmentTemplate: deepFreeze(structuredClone(rawTemplate))
    });

    const mutableDocEngine = createEditorEngine(rawDoc, {
      garmentTemplate: rawTemplate
    });
    rawDoc.metadata.name = "Externally mutated input doc";
    rawDoc.views[0]!.objects[0]!.xMm = 999;
    rawTemplate.views[0]!.printAreas[0]!.widthMm = 1;
    expect(mutableDocEngine.getDocument().metadata.name).toBe("My Shirt");
    expect(mutableDocEngine.getDocument().views[0]?.objects[0]?.xMm).toBe(20);
    expect(
      mutableDocEngine.getGarmentTemplate()?.views[0]?.printAreas[0]?.widthMm
    ).toBe(200);

    const subscriberBSeenNames: string[] = [];
    const subscriberBSeenZooms: number[] = [];

    engine.subscribe((event) => {
      event.document.metadata.name = "Mutated in listener A";
      event.document.views[0]!.objects.length = 0;
      (event.state.selectedObjectIds as string[]).push("injected");
      (event.viewport as { zoom: number }).zoom = 999;
      if (event.validation) {
        event.validation.warnings.push({
          code: "outside_safe_zone",
          message: "Mutated warning",
          path: []
        });
      }
    });

    engine.subscribe((event) => {
      subscriberBSeenNames.push(event.document.metadata.name);
      subscriberBSeenZooms.push(event.viewport.zoom);
    });

    const cmd = {
      type: "add_object" as const,
      viewId: "front",
      object: {
        id: "rect-isolated",
        type: "shape" as const,
        printAreaId: "front-chest",
        shape: "rectangle" as const,
        xMm: 15,
        yMm: 15,
        widthMm: 30,
        heightMm: 30,
        fill: "#abcdef"
      }
    };
    const dispatchRes = engine.dispatch(cmd);
    cmd.object.xMm = 999;
    expect(dispatchRes.ok).toBe(true);
    if (dispatchRes.ok) {
      dispatchRes.document.metadata.name = "Mutated dispatch result";
      expect(dispatchRes.validation?.warnings).toHaveLength(0);
    }

    expect(subscriberBSeenNames).toEqual(["My Shirt"]);
    expect(subscriberBSeenZooms).toEqual([1]);
    expect(engine.getDocument().metadata.name).toBe("My Shirt");
    expect(engine.getDocument().views[0]?.objects[1]?.xMm).toBe(15);
    expect(engine.getSelection()).toEqual([]);

    const snapshot = engine.getSnapshot();
    snapshot.document.metadata.name = "Mutated snapshot";
    (snapshot.viewport as { zoom: number }).zoom = 50;
    expect(engine.getDocument().metadata.name).toBe("My Shirt");
    expect(engine.getViewport().zoom).toBe(1);
  });

  it("handles standalone applyCommandToDocument safely with invalid documents, frozen inputs, and edge validations", () => {
    const invalidDocResult = applyCommandToDocument(
      {} as DesignDocument,
      {
        type: "move_object",
        objectId: "text-1",
        xMm: 10,
        yMm: 10
      }
    );
    expect(invalidDocResult.ok).toBe(false);
    if (!invalidDocResult.ok) {
      expect(invalidDocResult.error.code).toBe("invalid_document");
    }

    const frozenDoc = deepFreeze(
      createEditorEngine(makeDocument()).getDocument()
    );
    const frozenCmd = deepFreeze({
      type: "update_object",
      objectId: "text-1",
      patch: { content: "Frozen safe" }
    });
    const applied = applyCommandToDocument(frozenDoc, frozenCmd);
    expect(applied.ok).toBe(true);
    expect(frozenDoc.views[0]?.objects[0]?.type).toBe("text");

    const engine = createEditorEngine(makeDocument(), {
      garmentTemplate: template
    });

    const badStrokeOnText = engine.dispatch({
      type: "update_object",
      objectId: "text-1",
      patch: { stroke: null }
    });
    expect(badStrokeOnText.ok).toBe(false);
    if (!badStrokeOnText.ok) {
      expect(badStrokeOnText.error.code).toBe("invalid_command");
    }

    const emptyPatch = engine.dispatch({
      type: "update_object",
      objectId: "text-1",
      patch: {}
    });
    expect(emptyPatch.ok).toBe(false);
    if (!emptyPatch.ok) {
      expect(emptyPatch.error.code).toBe("invalid_command");
    }

    const missingAssetRef = engine.dispatch({
      type: "add_object",
      viewId: "front",
      object: {
        id: "img-missing-asset",
        type: "image",
        printAreaId: "front-chest",
        assetId: "no-such-asset",
        xMm: 20,
        yMm: 20,
        widthMm: 40,
        heightMm: 40
      }
    });
    expect(missingAssetRef.ok).toBe(false);
    if (!missingAssetRef.ok) {
      expect(missingAssetRef.error.code).toBe("invalid_document");
    }

    const duplicateId = engine.dispatch({
      type: "add_object",
      viewId: "front",
      object: {
        id: "text-1",
        type: "shape",
        printAreaId: "front-chest",
        shape: "rectangle",
        xMm: 20,
        yMm: 20,
        widthMm: 20,
        heightMm: 20,
        fill: "#000000"
      }
    });
    expect(duplicateId.ok).toBe(false);
    if (!duplicateId.ok) {
      expect(duplicateId.error.code).toBe("invalid_document");
    }

    const badIndex = engine.dispatch({
      type: "add_object",
      viewId: "front",
      index: 99,
      object: {
        id: "rect-oob-idx",
        type: "shape",
        printAreaId: "front-chest",
        shape: "rectangle",
        xMm: 20,
        yMm: 20,
        widthMm: 20,
        heightMm: 20,
        fill: "#000000"
      }
    });
    expect(badIndex.ok).toBe(false);
    if (!badIndex.ok) {
      expect(badIndex.error.code).toBe("invalid_command");
    }

    // Cannot remove a view containing a locked object
    expect(
      engine.dispatch({
        type: "add_view",
        view: {
          id: "back",
          objects: [
            {
              id: "locked-back",
              type: "shape",
              printAreaId: "back-center",
              shape: "rectangle",
              xMm: 20,
              yMm: 20,
              widthMm: 30,
              heightMm: 30,
              fill: "#123456",
              locked: true
            }
          ]
        }
      }).ok
    ).toBe(true);
    const removeLockedView = engine.dispatch({
      type: "remove_view",
      viewId: "back"
    });
    expect(removeLockedView.ok).toBe(false);
    if (!removeLockedView.ok) {
      expect(removeLockedView.error.code).toBe("object_locked");
    }
  });

  it("preserves redo stack on failed commands, supports historyLimit = 1, and handles non-strict garment validation", () => {
    const engine = createEditorEngine(makeDocument(), {
      garmentTemplate: template,
      historyLimit: 1
    });

    engine.dispatch({
      type: "move_object",
      objectId: "text-1",
      xMm: 30,
      yMm: 30
    });
    engine.dispatch({
      type: "move_object",
      objectId: "text-1",
      xMm: 40,
      yMm: 40
    });
    expect(engine.getHistoryState().undoCount).toBe(1);

    expect(engine.undo().ok).toBe(true);
    expect(engine.getDocument().views[0]?.objects[0]?.xMm).toBe(30);
    expect(engine.getHistoryState()).toMatchObject({
      canUndo: false,
      canRedo: true,
      undoCount: 0,
      redoCount: 1
    });

    // Failed command must NOT clear redo branch
    const failedMove = engine.dispatch({
      type: "move_object",
      objectId: "text-1",
      xMm: 190,
      yMm: 20
    });
    expect(failedMove.ok).toBe(false);
    expect(engine.getHistoryState().canRedo).toBe(true);

    expect(engine.redo().ok).toBe(true);
    expect(engine.getDocument().views[0]?.objects[0]?.xMm).toBe(40);

    // Non-strict garment validation allows out-of-bounds but rejects structural errors
    const lenientEngine = createEditorEngine(makeDocument(), {
      garmentTemplate: template,
      strictGarmentValidation: false
    });
    const oobMove = lenientEngine.dispatch({
      type: "move_object",
      objectId: "text-1",
      xMm: 190,
      yMm: 20
    });
    expect(oobMove.ok).toBe(true);
    if (oobMove.ok) {
      expect(oobMove.validation?.valid).toBe(false);
      expect(oobMove.validation?.errors[0]?.code).toBe("object_out_of_bounds");
    }

    const structuralErr = lenientEngine.dispatch({
      type: "move_object",
      objectId: "text-1",
      xMm: 20,
      yMm: 20,
      printAreaId: "missing-print-area"
    });
    expect(structuralErr.ok).toBe(false);
    if (!structuralErr.ok) {
      expect(structuralErr.error.code).toBe("garment_validation_failed");
    }

    expect(lenientEngine.undo().ok).toBe(true);
    expect(lenientEngine.getValidationResult()?.valid).toBe(true);
  });

  it("handles mid-notify unsubscribe/dispose and rejects all mutations after dispose", () => {
    const engine = createEditorEngine(makeDocument());
    let unsubB: () => void = () => undefined;
    const listenerB = vi.fn();

    engine.subscribe(() => {
      unsubB();
    });
    unsubB = engine.subscribe(listenerB);

    engine.dispatch({
      type: "move_object",
      objectId: "text-1",
      xMm: 25,
      yMm: 25
    });
    expect(listenerB).not.toHaveBeenCalled();

    const listenerC = vi.fn();
    engine.subscribe(() => {
      engine.dispose();
    });
    engine.subscribe(listenerC);

    engine.dispatch({
      type: "move_object",
      objectId: "text-1",
      xMm: 30,
      yMm: 30
    });
    expect(listenerC).not.toHaveBeenCalled();
    expect(engine.isDisposed()).toBe(true);

    // Dispose is idempotent and blocks all post-dispose mutations/subscriptions
    engine.dispose();
    expect(engine.undo()).toEqual({
      ok: false,
      error: {
        code: "engine_disposed",
        message: "Cannot undo on a disposed EditorEngine"
      }
    });
    expect(engine.redo()).toEqual({
      ok: false,
      error: {
        code: "engine_disposed",
        message: "Cannot redo on a disposed EditorEngine"
      }
    });
    expect(engine.selectObjects(["text-1"])).toEqual({
      ok: false,
      error: {
        code: "engine_disposed",
        message: "Cannot change selection on a disposed EditorEngine"
      }
    });
    expect(engine.setActiveView("front")).toEqual({
      ok: false,
      error: {
        code: "engine_disposed",
        message: "Cannot switch views on a disposed EditorEngine"
      }
    });
    expect(() => engine.resetViewport()).toThrow(EditorEngineError);
    engine.clearSelection();
    const unsubPostDispose = engine.subscribe(() => undefined);
    unsubPostDispose();
    expect(engine.getSnapshot().state.disposed).toBe(true);
  });

  it("enforces zero UI/DOM/AI dependencies and valid ESM/CJS export metadata", () => {
    const deps = Object.keys(packageJson.dependencies ?? {});
    expect(deps.sort()).toEqual(["@clothing-studio/design-types", "zod"]);
    expect(packageJson.sideEffects).toBe(false);
    expect(packageJson.exports["."].import).toEqual({
      types: "./dist/index.d.ts",
      default: "./dist/index.js"
    });
    expect(packageJson.exports["."].require).toEqual({
      types: "./dist/index.d.cts",
      default: "./dist/index.cjs"
    });
  });
});
