import { describe, expect, it } from "vitest";
import type { DesignObject, PrintArea } from "@clothing-studio/design-types";
import { insertLibraryObject } from "../src/workflow/objectActions";
import { createTestEngine } from "./fixtures";

const printArea: PrintArea = {
  id: "front-chest",
  name: "Front Chest",
  xMm: 50,
  yMm: 70,
  widthMm: 200,
  heightMm: 240,
  safeZoneMm: { top: 10, right: 10, bottom: 10, left: 10 }
};

function objectById(
  objects: readonly DesignObject[],
  id: string
): DesignObject | undefined {
  return objects.find((object) => object.id === id);
}

function activeObjects(engine: ReturnType<typeof createTestEngine>): readonly DesignObject[] {
  const document = engine.getDocument();
  const view = document.views.find((candidate) => candidate.id === engine.getActiveViewId());
  return view?.objects ?? [];
}

describe("insertLibraryObject — customized shape", () => {
  const savedShape: DesignObject = {
    id: "saved-shape",
    type: "shape",
    printAreaId: "front-chest",
    shape: "ellipse",
    xMm: 12,
    yMm: 18,
    widthMm: 64,
    heightMm: 42,
    rotationDegrees: 15,
    opacity: 0.7,
    visible: true,
    locked: false,
    zIndex: 0,
    fill: "#c2410c",
    stroke: "#7c2d12",
    strokeWidthMm: 2,
    name: "Badge"
  };

  it("preserves every style and geometry property except identity", () => {
    const engine = createTestEngine();
    const result = insertLibraryObject(engine, engine.getDocument(), savedShape, printArea, {
      createId: () => "inserted-shape"
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const inserted = objectById(activeObjects(engine), "inserted-shape");
    expect(inserted).toBeDefined();
    if (!inserted || inserted.type !== "shape") throw new Error("missing shape");

    expect(inserted.shape).toBe("ellipse");
    expect(inserted.widthMm).toBe(64);
    expect(inserted.heightMm).toBe(42);
    expect(inserted.rotationDegrees).toBe(15);
    expect(inserted.opacity).toBe(0.7);
    expect(inserted.fill).toBe("#c2410c");
    expect(inserted.stroke).toBe("#7c2d12");
    expect(inserted.strokeWidthMm).toBe(2);
    expect(inserted.name).toBe("Badge");
    expect(inserted.printAreaId).toBe("front-chest");
  });

  it("gives the insert a new id and leaves the library copy untouched", () => {
    const engine = createTestEngine();
    const before = activeObjects(engine).length;

    const result = insertLibraryObject(engine, engine.getDocument(), savedShape, printArea, {
      createId: () => "inserted-shape"
    });

    expect(result.ok).toBe(true);
    expect(activeObjects(engine)).toHaveLength(before + 1);
    expect(objectById(activeObjects(engine), "saved-shape")).toBeUndefined();
  });

  it("places the insert above existing artwork", () => {
    const engine = createTestEngine();
    const maxBefore = Math.max(...activeObjects(engine).map((object) => object.zIndex));

    const result = insertLibraryObject(engine, engine.getDocument(), savedShape, printArea, {
      createId: () => "inserted-shape"
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.object.zIndex).toBeGreaterThan(maxBefore);
  });

  it("clamps the position inside the safe zone without resizing", () => {
    const engine = createTestEngine();
    const oversized: DesignObject = { ...savedShape, xMm: -500, yMm: -500 };

    const result = insertLibraryObject(engine, engine.getDocument(), oversized, printArea, {
      createId: () => "inserted-shape"
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    // Safe zone starts at (10, 10) in print-area-local mm.
    expect(result.object.xMm).toBeGreaterThanOrEqual(10);
    expect(result.object.yMm).toBeGreaterThanOrEqual(10);
    expect(result.object.widthMm).toBe(64);
    expect(result.object.heightMm).toBe(42);
  });

  it("is independently editable after insertion", () => {
    const engine = createTestEngine();
    const result = insertLibraryObject(engine, engine.getDocument(), savedShape, printArea, {
      createId: () => "inserted-shape"
    });

    if (!result.ok) throw new Error("insert failed");

    expect(
      engine.dispatch({
        type: "update_object",
        objectId: "inserted-shape",
        patch: { fill: "#2563eb" }
      }).ok
    ).toBe(true);

    const updated = objectById(activeObjects(engine), "inserted-shape");
    expect(updated?.type === "shape" ? updated.fill : undefined).toBe("#2563eb");
    // The template object passed in must not have been mutated.
    expect(savedShape.type === "shape" ? savedShape.fill : undefined).toBe("#c2410c");
  });

  it("undoes insertion as a single history step", () => {
    const engine = createTestEngine();
    const undoBefore = engine.getHistoryState().undoCount;

    expect(
      insertLibraryObject(engine, engine.getDocument(), savedShape, printArea, {
        createId: () => "inserted-shape"
      }).ok
    ).toBe(true);

    expect(engine.getHistoryState().undoCount).toBe(undoBefore + 1);
    expect(engine.undo().ok).toBe(true);
    expect(objectById(activeObjects(engine), "inserted-shape")).toBeUndefined();
    expect(engine.getHistoryState().undoCount).toBe(undoBefore);
  });
});

describe("insertLibraryObject — customized text", () => {
  const savedText: DesignObject = {
    id: "saved-text",
    type: "text",
    printAreaId: "front-chest",
    xMm: 20,
    yMm: 30,
    widthMm: 150,
    heightMm: 40,
    rotationDegrees: -6,
    opacity: 0.85,
    visible: true,
    locked: false,
    zIndex: 0,
    content: "Est. 2026",
    fontFamily: "Georgia, serif",
    fontSizeMm: 18.5,
    color: "#0f766e",
    textAlign: "center",
    bold: true,
    italic: true,
    name: "Tagline"
  };

  it("preserves content, typography and alignment", () => {
    const engine = createTestEngine();
    const result = insertLibraryObject(engine, engine.getDocument(), savedText, printArea, {
      createId: () => "inserted-text"
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const inserted = objectById(activeObjects(engine), "inserted-text");
    if (!inserted || inserted.type !== "text") throw new Error("missing text");

    expect(inserted.content).toBe("Est. 2026");
    expect(inserted.fontFamily).toBe("Georgia, serif");
    expect(inserted.fontSizeMm).toBe(18.5);
    expect(inserted.color).toBe("#0f766e");
    expect(inserted.textAlign).toBe("center");
    expect(inserted.bold).toBe(true);
    expect(inserted.italic).toBe(true);
    expect(inserted.rotationDegrees).toBe(-6);
    expect(inserted.opacity).toBe(0.85);
    expect(inserted.widthMm).toBe(150);
    expect(inserted.heightMm).toBe(40);
    expect(inserted.name).toBe("Tagline");
  });

  it("keeps the inserted text independently editable and undoable", () => {
    const engine = createTestEngine();
    insertLibraryObject(engine, engine.getDocument(), savedText, printArea, {
      createId: () => "inserted-text"
    });

    expect(
      engine.dispatch({
        type: "update_object",
        objectId: "inserted-text",
        patch: { content: "Edited copy" }
      }).ok
    ).toBe(true);

    expect(engine.undo().ok).toBe(true);
    const restored = objectById(activeObjects(engine), "inserted-text");
    expect(restored?.type === "text" ? restored.content : undefined).toBe("Est. 2026");
  });
});

describe("insertLibraryObject — image", () => {
  // The shared fixture document already carries a `logo-asset` image asset.
  const savedImage: DesignObject = {
    id: "saved-image",
    type: "image",
    printAreaId: "front-chest",
    xMm: 25,
    yMm: 25,
    widthMm: 90,
    heightMm: 60,
    rotationDegrees: 0,
    opacity: 1,
    visible: true,
    locked: false,
    zIndex: 0,
    assetId: "logo-asset",
    fit: "cover",
    name: "Logo"
  };

  function engineWithAsset() {
    return createTestEngine();
  }

  it("preserves the asset reference and fit mode", () => {
    const engine = engineWithAsset();
    const result = insertLibraryObject(engine, engine.getDocument(), savedImage, printArea, {
      createId: () => "inserted-image"
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const inserted = objectById(activeObjects(engine), "inserted-image");
    if (!inserted || inserted.type !== "image") throw new Error("missing image");

    expect(inserted.assetId).toBe("logo-asset");
    expect(inserted.fit).toBe("cover");
    expect(inserted.widthMm).toBe(90);
    expect(inserted.heightMm).toBe(60);
    expect(inserted.name).toBe("Logo");
  });

  it("refuses to insert when the referenced asset is missing", () => {
    const engine = createTestEngine();
    const orphaned = { ...savedImage, assetId: "missing-asset" };
    const undoBefore = engine.getHistoryState().undoCount;

    const result = insertLibraryObject(engine, engine.getDocument(), orphaned, printArea, {
      createId: () => "inserted-image"
    });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.code).toBe("invalid_command");
    expect(result.error.message).toMatch(/not available in this design/);
    expect(engine.getHistoryState().undoCount).toBe(undoBefore);
    expect(objectById(activeObjects(engine), "inserted-image")).toBeUndefined();
  });
});
