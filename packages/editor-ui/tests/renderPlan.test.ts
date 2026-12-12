import { describe, expect, it } from "vitest";
import type { DesignDocument, TextObject } from "@clothing-studio/design-types";
import {
  createRenderPlan,
  DEFAULT_VIEW_FRAME_MM,
  getActiveGarmentView,
  getObjectNodeTransformMm,
  sortObjectPlans
} from "../src";
import { createTestDocument, testTemplate } from "./fixtures";

describe("render plan construction", () => {
  it("maps the active garment view, print areas, safe zones, and object order", () => {
    const document = createTestDocument();
    const plan = createRenderPlan(document, testTemplate, "front");

    expect(plan.viewId).toBe("front");
    expect(plan.frameMm).toEqual({ widthMm: 300, heightMm: 400 });
    expect(plan.printAreas).toHaveLength(2);
    expect(plan.unassignedObjects).toEqual([]);

    const chest = plan.printAreas[0];
    expect(chest?.printArea.id).toBe("front-chest");
    expect(chest?.safeZoneRectMm).toEqual({
      xMm: 10,
      yMm: 10,
      widthMm: 180,
      heightMm: 230
    });
    expect(chest?.objects.map((objectPlan) => objectPlan.object.id)).toEqual([
      "shape-1",
      "text-1",
      "image-1"
    ]);

    const textPlan = chest?.objects.find(
      (objectPlan) => objectPlan.object.id === "text-1"
    );
    expect(textPlan?.node).toEqual({
      centerXMm: 100,
      centerYMm: 40,
      offsetXMm: 80,
      offsetYMm: 20,
      widthMm: 160,
      heightMm: 40,
      rotationDegrees: 12
    });

    const pocket = plan.printAreas[1];
    expect(pocket?.printArea.id).toBe("front-pocket");
    expect(pocket?.objects.map((objectPlan) => objectPlan.object.id)).toEqual([
      "locked-shape"
    ]);
  });

  it("switches view frames and print areas with the active view", () => {
    const document = createTestDocument();
    const plan = createRenderPlan(document, testTemplate, "back");

    expect(plan.viewId).toBe("back");
    expect(plan.frameMm).toEqual({ widthMm: 300, heightMm: 400 });
    expect(plan.printAreas.map((area) => area.printArea.id)).toEqual([
      "back-center"
    ]);
    expect(plan.printAreas[0]?.objects.map((objectPlan) => objectPlan.object.id)).toEqual([
      "back-shape"
    ]);
  });

  it("keeps objects with unknown print areas visible as unassigned", () => {
    const document = createTestDocument();
    const front = document.views[0];
    const text = front?.objects.find(
      (object): object is TextObject =>
        object.type === "text" && object.id === "text-1"
    );

    if (!front || !text) {
      throw new Error("Fixture missing");
    }

    const orphan: TextObject = {
      ...text,
      id: "orphan-text",
      printAreaId: "missing-print-area"
    };
    const modified: DesignDocument = {
      ...document,
      views: document.views.map((view, index) =>
        index === 0 ? { ...view, objects: [...view.objects, orphan] } : view
      )
    };

    const plan = createRenderPlan(modified, testTemplate, "front");
    expect(plan.unassignedObjects.map((objectPlan) => objectPlan.object.id)).toEqual([
      "orphan-text"
    ]);
    expect(plan.printAreas.flatMap((area) => area.objects)).toHaveLength(4);
  });

  it("keeps objects with negative local coordinates renderable", () => {
    const document = createTestDocument();
    const front = document.views[0];
    const text = front?.objects.find(
      (object): object is TextObject =>
        object.type === "text" && object.id === "text-1"
    );

    if (!front || !text) {
      throw new Error("Fixture missing");
    }

    const negative: TextObject = {
      ...text,
      id: "negative-text",
      xMm: -50,
      yMm: -20
    };
    const modified: DesignDocument = {
      ...document,
      views: document.views.map((view, index) =>
        index === 0 ? { ...view, objects: [...view.objects, negative] } : view
      )
    };

    const plan = createRenderPlan(modified, testTemplate, "front");
    const objectPlan = plan.printAreas[0]?.objects.find(
      (candidate) => candidate.object.id === "negative-text"
    );

    expect(objectPlan?.node).toEqual({
      centerXMm: 30,
      centerYMm: 0,
      offsetXMm: 80,
      offsetYMm: 20,
      widthMm: 160,
      heightMm: 40,
      rotationDegrees: 12
    });
  });

  it("falls back to an object-aware frame when no garment template is available", () => {
    const document = createTestDocument();
    const plan = createRenderPlan(document, undefined, "front");

    expect(plan.printAreas).toEqual([]);
    expect(plan.unassignedObjects).toHaveLength(4);
    expect(plan.frameMm.widthMm).toBeGreaterThanOrEqual(DEFAULT_VIEW_FRAME_MM.widthMm);
    expect(plan.frameMm.heightMm).toBeGreaterThanOrEqual(DEFAULT_VIEW_FRAME_MM.heightMm);
  });

  it("resolves garment views and treats document order as the z-index tie-breaker", () => {
    expect(getActiveGarmentView(testTemplate, "front")?.name).toBe("Front");
    expect(getActiveGarmentView(testTemplate, "missing")).toBeUndefined();

    const document = createTestDocument();
    const objects = document.views[0]?.objects ?? [];
    const plans = objects.map((object, sourceIndex) => ({
      object: { ...object, zIndex: 1 },
      sourceIndex,
      node: getObjectNodeTransformMm(object)
    }));
    const sorted = sortObjectPlans(plans);

    expect(sorted.map((plan) => plan.object.id)).toEqual([
      "shape-1",
      "text-1",
      "image-1",
      "locked-shape"
    ]);
  });
});
