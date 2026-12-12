import { describe, expect, it, vi } from "vitest";
import { createEditorEngine } from "@clothing-studio/canvas-core";
import {
  addTextObject,
  resolveActivePrintArea
} from "../src/text/addTextObject";
import { createTestDocument, createTestEngine, testTemplate } from "./fixtures";

describe("addTextObject", () => {
  it("adds text to the first print area as one undoable command and selects it", () => {
    const engine = createTestEngine();
    const dispatchSpy = vi.spyOn(engine, "dispatch");

    const result = addTextObject(engine, testTemplate, {
      createId: () => "new-text"
    });

    expect(result).toEqual({ ok: true, objectId: "new-text" });
    expect(dispatchSpy).toHaveBeenCalledTimes(1);
    expect(dispatchSpy.mock.calls[0]?.[0]).toMatchObject({
      type: "add_object",
      viewId: "front"
    });
    expect(engine.getSelection()).toEqual(["new-text"]);
    expect(engine.getHistoryState().undoCount).toBe(1);

    const created = engine
      .getDocument()
      .views.find((view) => view.id === "front")
      ?.objects.find((object) => object.id === "new-text");

    expect(created).toMatchObject({
      type: "text",
      printAreaId: "front-chest"
    });
  });

  it("uses the selected object's print area when exactly one object is selected", () => {
    const engine = createTestEngine();
    engine.selectObjects(["locked-shape"]);

    const result = addTextObject(engine, testTemplate, {
      createId: () => "pocket-text"
    });

    expect(result.ok).toBe(true);
    const created = engine
      .getDocument()
      .views.flatMap((view) => view.objects)
      .find((object) => object.id === "pocket-text");
    expect(created).toMatchObject({ printAreaId: "front-pocket" });
  });

  it("uses the active view's print area after switching views", () => {
    const engine = createTestEngine();
    engine.setActiveView("back");

    const result = addTextObject(engine, testTemplate, {
      createId: () => "back-text"
    });

    expect(result.ok).toBe(true);
    expect(engine.getActiveViewId()).toBe("back");
    const created = engine
      .getDocument()
      .views.find((view) => view.id === "back")
      ?.objects.find((object) => object.id === "back-text");
    expect(created).toMatchObject({ printAreaId: "back-center" });
  });

  it("does not select or mutate the document when the command is rejected", () => {
    const engine = createTestEngine();
    const before = engine.getDocument();

    const result = addTextObject(engine, testTemplate, {
      // Collides with the existing text fixture ID.
      createId: () => "text-1"
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("invalid_document");
    }
    expect(engine.getSelection()).toEqual([]);
    expect(engine.getHistoryState().undoCount).toBe(0);
    expect(engine.getDocument()).toEqual(before);
  });

  it("reports a placement error when no garment template is available", () => {
    const engine = createEditorEngine(createTestDocument());

    expect(resolveActivePrintArea(engine, undefined)).toBeUndefined();

    const result = addTextObject(engine, undefined, {
      createId: () => "unplaced-text"
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("invalid_command");
    }
    expect(engine.getHistoryState().undoCount).toBe(0);
  });

  it("rejects adding text to a disposed engine", () => {
    const engine = createTestEngine();
    engine.dispose();

    const result = addTextObject(engine, testTemplate, {
      createId: () => "disposed-text"
    });

    expect(result).toEqual({
      ok: false,
      error: expect.objectContaining({ code: "engine_disposed" })
    });
  });
});
