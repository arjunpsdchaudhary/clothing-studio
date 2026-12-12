import { describe, expect, it } from "vitest";
import { screenPxToMm } from "@clothing-studio/canvas-core";
import {
  getViewportCenterAnchor,
  panEditorBy,
  switchEditorView,
  zoomEditorAt,
  zoomEditorBy
} from "../src";
import { createTestEngine } from "./fixtures";

describe("view switching", () => {
  it("switches the active view and clears selection", () => {
    const engine = createTestEngine();
    expect(engine.selectObjects(["shape-1"]).ok).toBe(true);
    expect(engine.getSelection()).toEqual(["shape-1"]);

    const result = switchEditorView(engine, "back");

    expect(result).toEqual({ ok: true, activeViewId: "back" });
    expect(engine.getActiveViewId()).toBe("back");
    expect(engine.getSelection()).toEqual([]);
  });

  it("reports an unknown view without changing the active view", () => {
    const engine = createTestEngine();
    const result = switchEditorView(engine, "missing");

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("view_not_found");
    }
    expect(engine.getActiveViewId()).toBe("front");
  });
});

describe("viewport actions", () => {
  it("zooms around a stage anchor without moving the underlying millimetre point", () => {
    const engine = createTestEngine();
    engine.setViewport({ zoom: 1, panX: 100, panY: 50 });

    const anchor = { xPx: 300, yPx: 250 };
    const before = screenPxToMm(anchor, engine.getViewport(), 1);
    const viewport = zoomEditorAt(engine, 2, anchor);

    expect(viewport?.zoom).toBe(2);
    const after = screenPxToMm(anchor, engine.getViewport(), 1);
    expect(after.xMm).toBeCloseTo(before.xMm);
    expect(after.yMm).toBeCloseTo(before.yMm);
  });

  it("clamps zoom and applies relative zoom factors", () => {
    const engine = createTestEngine();
    engine.setViewport({ zoom: 1, panX: 0, panY: 0 });

    expect(zoomEditorAt(engine, 100)?.zoom).toBe(8);
    expect(zoomEditorBy(engine, 0.5)?.zoom).toBe(4);
    expect(zoomEditorAt(engine, 0.0001)?.zoom).toBe(0.1);
  });

  it("pans by screen pixels and reports the viewport centre", () => {
    const engine = createTestEngine();
    engine.setViewport({ zoom: 1, panX: 10, panY: 20 });
    engine.setViewport({ widthPx: 800, heightPx: 600 });

    const panned = panEditorBy(engine, 25, -5);
    expect(panned).toEqual({
      zoom: 1,
      panX: 35,
      panY: 15,
      widthPx: 800,
      heightPx: 600
    });

    expect(getViewportCenterAnchor(engine.getViewport())).toEqual({
      xPx: 400,
      yPx: 300
    });
    expect(getViewportCenterAnchor({ zoom: 1, panX: 0, panY: 0 })).toBeUndefined();
  });

  it("does not modify the canonical document or history", () => {
    const engine = createTestEngine();
    const documentBefore = engine.getDocument();
    const historyBefore = engine.getHistoryState();

    zoomEditorAt(engine, 2, { xPx: 100, yPx: 100 });
    panEditorBy(engine, 10, -5);
    zoomEditorBy(engine, 0.5);
    switchEditorView(engine, "back");

    expect(engine.getDocument()).toEqual(documentBefore);
    expect(engine.getHistoryState()).toEqual(historyBefore);
  });

  it("stops viewport actions after the engine is disposed", () => {
    const engine = createTestEngine();
    engine.dispose();

    expect(zoomEditorAt(engine, 2)).toBeUndefined();
    expect(panEditorBy(engine, 10, 10)).toBeUndefined();
    const result = switchEditorView(engine, "back");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("engine_disposed");
    }
  });
});
