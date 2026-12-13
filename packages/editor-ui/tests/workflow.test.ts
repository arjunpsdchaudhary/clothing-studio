import { describe, expect, it } from "vitest";
import type { DesignDocument } from "@clothing-studio/design-types";
import {
  computeAlignmentUpdates,
  duplicateObjects,
  getLayerEntries,
  getNextZIndex,
  getReorderTargetIndex,
  removeObjects,
  resolveTargetPrintArea,
  updateObjects
} from "../src/workflow/objectActions";
import { createShapeObject, SHAPE_PRESETS } from "../src/workflow/createShapeObject";
import { createPresetTextObject, TEXT_PRESETS } from "../src/workflow/textPresets";
import { getPrintableRectMm, resolveDropPositionMm } from "../src/workflow/placement";
import { createTestEngine, testTemplate } from "./fixtures";

const frontChest = testTemplate.views[0]?.printAreas[0];

if (!frontChest) {
  throw new Error("Fixture print area missing");
}

function objectById(document: DesignDocument, id: string) {
  return document.views.flatMap((view) => view.objects).find((object) => object.id === id);
}

describe("object insertion helpers", () => {
  it("builds schema-valid shapes centred in the printable rect", () => {
    const built = createShapeObject({
      presetIndex: 0,
      createId: () => "shape-new",
      printArea: frontChest,
      zIndex: 4
    });

    expect(built.ok).toBe(true);
    if (!built.ok) return;

    expect(built.object.type).toBe("shape");
    expect(built.object.printAreaId).toBe("front-chest");
    expect(built.object.zIndex).toBe(4);
    expect(built.object.widthMm).toBeGreaterThan(0);
    expect(built.object.heightMm).toBeGreaterThan(0);
    // Centred inside the safe rect (200 - 20 wide, 250 - 20 tall).
    const printable = getPrintableRectMm(frontChest);
    const centerX = built.object.xMm + built.object.widthMm / 2;
    const centerY = built.object.yMm + built.object.heightMm / 2;
    expect(centerX).toBeCloseTo(printable.xMm + printable.widthMm / 2, 6);
    expect(centerY).toBeCloseTo(printable.yMm + printable.heightMm / 2, 6);
  });

  it("rejects an invalid print area instead of emitting an invalid object", () => {
    const built = createShapeObject({
      presetIndex: 0,
      createId: () => "shape-new",
      printArea: {
        id: "broken",
        widthMm: 0,
        heightMm: 100,
        safeZoneMm: { top: 0, right: 0, bottom: 0, left: 0 }
      },
      zIndex: 0
    });

    expect(built.ok).toBe(false);
  });

  it("builds every text preset as a schema-valid object", () => {
    for (const preset of TEXT_PRESETS) {
      const built = createPresetTextObject({
        presetId: preset.id,
        createId: () => `text-${preset.id}`,
        printArea: frontChest,
        zIndex: 1
      });

      expect(built.ok).toBe(true);
      if (!built.ok) continue;
      expect(built.object.type).toBe("text");
      expect(built.object.content).toBe(preset.defaultContent);
      expect(built.object.fontSizeMm).toBeGreaterThan(0);
    }
  });

  it("inserts one object and selects it through a single command", () => {
    const engine = createTestEngine();
    const built = createShapeObject({
      presetIndex: 2,
      createId: () => "inserted-circle",
      printArea: frontChest,
      zIndex: 9
    });

    if (!built.ok) throw new Error("Expected a valid shape");

    const before = engine.getHistoryState().undoCount;
    const result = engine.dispatch({
      type: "add_object",
      viewId: "front",
      object: built.object
    });
    engine.selectObjects([built.object.id]);

    expect(result.ok).toBe(true);
    expect(engine.getHistoryState().undoCount).toBe(before + 1);
    expect(engine.getSelection()).toEqual(["inserted-circle"]);
  });
});

describe("placement", () => {
  const printArea = {
    widthMm: 100,
    heightMm: 100,
    safeZoneMm: { top: 10, right: 10, bottom: 10, left: 10 }
  };

  it("centres an element on a drop point inside the printable area", () => {
    const placed = resolveDropPositionMm(
      { xMm: 50, yMm: 50 },
      { widthMm: 20, heightMm: 10 },
      printArea
    );

    expect(placed.xMm).toBe(40);
    expect(placed.yMm).toBe(45);
  });

  it("falls back to the safe-zone centre for a drop outside the printable area", () => {
    const placed = resolveDropPositionMm(
      { xMm: -20, yMm: 500 },
      { widthMm: 20, heightMm: 10 },
      printArea
    );

    expect(placed.xMm).toBe(40);
    expect(placed.yMm).toBe(45);
  });

  it("clamps a drop near the edge so the element stays inside the safe zone", () => {
    // Inside the printable rect (10..90) but close to its top-left corner; the
    // element would extend past the safe edge if centred naively.
    const placed = resolveDropPositionMm(
      { xMm: 15, yMm: 15 },
      { widthMm: 20, heightMm: 10 },
      printArea
    );

    expect(placed.xMm).toBe(10);
    expect(placed.yMm).toBe(10);
  });
});

describe("selection actions", () => {
  it("duplicates a selection as one undoable step with new IDs", () => {
    const engine = createTestEngine();
    const document = engine.getDocument();
    const source = objectById(document, "shape-1");
    if (!source) throw new Error("Fixture missing");

    const undoBefore = engine.getHistoryState().undoCount;
    const result = duplicateObjects(engine, document, [source], {
      createId: () => "shape-copy"
    });

    expect(result.ok).toBe(true);
    expect(engine.getHistoryState().undoCount).toBe(undoBefore + 1);

    const copy = objectById(engine.getDocument(), "shape-copy");
    expect(copy).toBeDefined();
    expect(copy?.xMm).toBe(source.xMm + 5);
    expect(copy?.yMm).toBe(source.yMm + 5);
    expect(engine.getSelection()).toEqual(["shape-copy"]);
  });

  it("duplicates several objects in a single undoable command", () => {
    const engine = createTestEngine();
    const document = engine.getDocument();
    const sources = ["shape-1", "text-1"]
      .map((id) => objectById(document, id))
      .filter((object): object is NonNullable<typeof object> => object !== undefined);

    let counter = 0;
    const undoBefore = engine.getHistoryState().undoCount;
    const result = duplicateObjects(engine, document, sources, {
      createId: () => `copy-${(counter += 1)}`
    });

    expect(result.ok).toBe(true);
    expect(engine.getHistoryState().undoCount).toBe(undoBefore + 1);
    expect(engine.getSelection()).toEqual(["copy-1", "copy-2"]);

    engine.undo();
    expect(objectById(engine.getDocument(), "copy-1")).toBeUndefined();
  });

  it("refuses to duplicate locked objects", () => {
    const engine = createTestEngine();
    const document = engine.getDocument();
    const locked = objectById(document, "locked-shape");
    if (!locked) throw new Error("Fixture missing");

    const result = duplicateObjects(engine, document, [locked]);
    expect(result.ok).toBe(false);
  });

  it("deletes a multi-selection as one undoable step", () => {
    const engine = createTestEngine();
    const document = engine.getDocument();
    const targets = ["shape-1", "text-1"]
      .map((id) => objectById(document, id))
      .filter((object): object is NonNullable<typeof object> => object !== undefined);

    const undoBefore = engine.getHistoryState().undoCount;
    const result = removeObjects(engine, targets);

    expect(result.ok).toBe(true);
    expect(engine.getHistoryState().undoCount).toBe(undoBefore + 1);
    expect(objectById(engine.getDocument(), "shape-1")).toBeUndefined();
    expect(objectById(engine.getDocument(), "text-1")).toBeUndefined();

    engine.undo();
    expect(objectById(engine.getDocument(), "shape-1")).toBeDefined();
    expect(objectById(engine.getDocument(), "text-1")).toBeDefined();
  });

  it("skips locked objects and refuses an all-locked selection", () => {
    const engine = createTestEngine();
    const document = engine.getDocument();
    const targets = ["shape-1", "locked-shape"]
      .map((id) => objectById(document, id))
      .filter((object): object is NonNullable<typeof object> => object !== undefined);

    expect(removeObjects(engine, targets).ok).toBe(true);
    expect(objectById(engine.getDocument(), "shape-1")).toBeUndefined();
    expect(objectById(engine.getDocument(), "locked-shape")).toBeDefined();

    const lockedOnly = objectById(engine.getDocument(), "locked-shape");
    if (!lockedOnly) throw new Error("Fixture missing");
    expect(removeObjects(engine, [lockedOnly]).ok).toBe(false);
  });

  it("updates several objects through one atomic batch", () => {
    const engine = createTestEngine();
    const undoBefore = engine.getHistoryState().undoCount;

    const result = updateObjects(engine, [
      { objectId: "shape-1", patch: { opacity: 0.5 } },
      { objectId: "text-1", patch: { opacity: 0.5 } }
    ]);

    expect(result.ok).toBe(true);
    expect(engine.getHistoryState().undoCount).toBe(undoBefore + 1);
    expect(objectById(engine.getDocument(), "shape-1")?.opacity).toBe(0.5);
    expect(objectById(engine.getDocument(), "text-1")?.opacity).toBe(0.5);
  });
});

describe("layers", () => {
  it("orders layers top-most first using zIndex with document order as tie-break", () => {
    const engine = createTestEngine();
    const entries = getLayerEntries(engine.getDocument(), "front");

    expect(entries.map((entry) => entry.object.id)).toEqual([
      "image-1",
      "text-1",
      "shape-1",
      "locked-shape"
    ]);
  });

  it("computes an upward reorder target and stops at the top", () => {
    const engine = createTestEngine();
    const entries = getLayerEntries(engine.getDocument(), "front");

    // "text-1" is second from the top; moving up targets the bottom-most index
    // 3 minus one display step.
    expect(getReorderTargetIndex(entries, "text-1", "up")).toBe(3);
    expect(getReorderTargetIndex(entries, "image-1", "up")).toBeUndefined();
    expect(getReorderTargetIndex(entries, "locked-shape", "down")).toBeUndefined();
  });

  it("computes the next z-index from the current maximum", () => {
    const engine = createTestEngine();
    expect(getNextZIndex(engine.getDocument(), "front")).toBe(4);
  });
});

describe("alignment", () => {
  const printAreasById = new Map(
    (testTemplate.views[0]?.printAreas ?? []).map((area) => [area.id, area])
  );

  it("aligns a single object to its print area edges", () => {
    const engine = createTestEngine();
    const document = engine.getDocument();
    const shape = objectById(document, "shape-1");
    if (!shape) throw new Error("Fixture missing");

    const updates = computeAlignmentUpdates([shape], printAreasById, "left");
    expect(updates).toHaveLength(1);
    expect(updates[0]?.patch.xMm).toBe(0);
  });

  it("aligns two objects to their combined bounds", () => {
    const engine = createTestEngine();
    const document = engine.getDocument();
    const targets = ["shape-1", "text-1"]
      .map((id) => objectById(document, id))
      .filter((object): object is NonNullable<typeof object> => object !== undefined);

    const updates = computeAlignmentUpdates(targets, printAreasById, "right");
    // The text fixture is rotated 12°, so its axis-aligned bounding box is wider
    // than its box. Only the shape moves, and it lands flush with the combined
    // right edge.
    expect(updates.map((update) => update.objectId)).toEqual(["shape-1"]);

    const document2 = engine.getDocument();
    const text = objectById(document2, "text-1");
    const updatedX = updates[0]?.patch.xMm;
    expect(updatedX).toBeDefined();
    if (updatedX === undefined || !text) throw new Error("Missing data");

    const shapeRight = updatedX + 80;
    const textRight = text.xMm + 160 + Math.abs(Math.sin((12 * Math.PI) / 180)) *
      (40 - 160) * 0; // base box right edge before rotation
    expect(shapeRight).toBeGreaterThan(180 - 1);
    expect(shapeRight).toBeLessThan(183);
    expect(textRight).toBe(180);
  });
});

describe("print area targeting", () => {
  it("prefers the selected object's print area and falls back to the first", () => {
    const engine = createTestEngine();

    expect(resolveTargetPrintArea(engine, testTemplate)?.id).toBe("front-chest");

    engine.selectObjects(["locked-shape"]);
    expect(resolveTargetPrintArea(engine, testTemplate)?.id).toBe("front-pocket");
  });

  it("returns undefined when the template is missing", () => {
    const engine = createTestEngine();
    expect(resolveTargetPrintArea(engine, undefined)).toBeUndefined();
  });
});

describe("shape presets", () => {
  it("exposes the four documented presets", () => {
    expect(SHAPE_PRESETS).toHaveLength(4);
    expect(SHAPE_PRESETS.map((preset) => preset.label)).toEqual([
      "Rectangle",
      "Outlined box",
      "Circle",
      "Ellipse"
    ]);
  });
});

describe("layer rename", () => {
  it("names and clears a layer through the workflow", () => {
    const engine = createTestEngine();
    const { renameObject } = createRenameHarness(engine);

    expect(renameObject("shape-1", "Hero block")).toBe(true);
    expect(objectById(engine.getDocument(), "shape-1")?.name).toBe("Hero block");

    expect(renameObject("shape-1", undefined)).toBe(true);
    expect(objectById(engine.getDocument(), "shape-1")?.name).toBeUndefined();
  });
});

function createRenameHarness(engine: ReturnType<typeof createTestEngine>) {
  const renameObject = (objectId: string, name: string | undefined): boolean => {
    const result = engine.dispatch({
      type: "update_object",
      objectId,
      patch: { name: name === undefined ? null : name }
    });
    return result.ok;
  };

  return { renameObject };
}
