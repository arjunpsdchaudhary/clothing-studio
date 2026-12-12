import { describe, expect, it } from "vitest";
import { PrintAreaSchema } from "@clothing-studio/design-types";
import {
  doBoundingBoxesIntersectMm,
  doObjectsIntersectMm,
  getObjectBoundsMm,
  getObjectCenterMm,
  getObjectOrientedBoxMm,
  getPrintAreaRectMm,
  getPrintAreaViewRectMm,
  getSafeZoneRectMm,
  isObjectWithinPrintAreaMm,
  isObjectWithinRectMm,
  isObjectWithinSafeZoneMm,
  isPointInObjectMm,
  isPointInRectMm,
  normalizeRotationDegrees,
  printAreaPointToViewPointMm,
  viewPointToPrintAreaPointMm
} from "../src";

const printArea = PrintAreaSchema.parse({
  id: "chest",
  name: "Chest",
  xMm: 50,
  yMm: 60,
  widthMm: 200,
  heightMm: 250,
  safeZoneMm: { top: 10, right: 15, bottom: 20, left: 25 }
});

describe("rotation and bounding boxes", () => {
  it("normalizes angles into [0, 360) and computes object centers", () => {
    expect(normalizeRotationDegrees(0)).toBe(0);
    expect(normalizeRotationDegrees(-0)).toBe(0);
    expect(normalizeRotationDegrees(-90)).toBe(270);
    expect(normalizeRotationDegrees(450)).toBe(90);
    expect(normalizeRotationDegrees(720)).toBe(0);

    expect(
      getObjectCenterMm({ xMm: 10, yMm: 20, widthMm: 100, heightMm: 40 })
    ).toEqual({ xMm: 60, yMm: 40 });
  });

  it("computes rotated oriented boxes and stroke-aware bounds", () => {
    const shape = {
      type: "shape" as const,
      xMm: 10,
      yMm: 20,
      widthMm: 40,
      heightMm: 20,
      rotationDegrees: 90,
      stroke: "#000000",
      strokeWidthMm: 4
    };

    const bounds = getObjectBoundsMm(shape);
    expect(bounds.left).toBe(18);
    expect(bounds.right).toBe(42);
    expect(bounds.top).toBe(8);
    expect(bounds.bottom).toBe(52);

    const oriented = getObjectOrientedBoxMm(shape);
    expect(oriented.center).toEqual({ xMm: 30, yMm: 30 });
    expect(oriented.widthMm).toBe(44);
    expect(oriented.heightMm).toBe(24);
    expect(oriented.corners).toEqual([
      { xMm: 42, yMm: 8 },
      { xMm: 42, yMm: 52 },
      { xMm: 18, yMm: 52 },
      { xMm: 18, yMm: 8 }
    ]);
  });
});

describe("object intersections and point containment", () => {
  it("distinguishes AABB overlap from rotated SAT separation", () => {
    // Two parallel 45-degree bars whose AABBs overlap, but the bars do not touch.
    const barA = {
      xMm: 0,
      yMm: 40,
      widthMm: 100,
      heightMm: 10,
      rotationDegrees: 45
    };
    const barB = {
      xMm: 25,
      yMm: 15,
      widthMm: 100,
      heightMm: 10,
      rotationDegrees: 45
    };

    expect(
      doBoundingBoxesIntersectMm(
        getObjectBoundsMm(barA),
        getObjectBoundsMm(barB)
      )
    ).toBe(true);
    expect(doObjectsIntersectMm(barA, barB)).toBe(false);

    // Moving barB onto barA makes them intersect
    const overlappingB = { ...barB, xMm: 5, yMm: 35 };
    expect(doObjectsIntersectMm(barA, overlappingB)).toBe(true);
  });

  it("checks point containment for rotated rectangles, stroked shapes, and ellipses", () => {
    const rotatedRect = {
      xMm: 0,
      yMm: 0,
      widthMm: 100,
      heightMm: 20,
      rotationDegrees: 45
    };

    // Center (50, 10) is inside; far unrotated corner (99, 19) rotated away is outside
    expect(isPointInObjectMm({ xMm: 50, yMm: 10 }, rotatedRect)).toBe(true);
    expect(isPointInObjectMm({ xMm: 99, yMm: 19 }, rotatedRect)).toBe(false);

    // Stroke expands containment by strokeWidthMm / 2
    const strokedRect = {
      type: "shape" as const,
      shape: "rectangle" as const,
      xMm: 10,
      yMm: 10,
      widthMm: 20,
      heightMm: 20,
      rotationDegrees: 0,
      stroke: "#000000",
      strokeWidthMm: 6
    };
    expect(isPointInObjectMm({ xMm: 7, yMm: 20 }, strokedRect)).toBe(true);
    expect(isPointInObjectMm({ xMm: 6.5, yMm: 20 }, strokedRect)).toBe(false);

    // Ellipse corner is outside the inscribed ellipse even inside its AABB
    const ellipse = {
      type: "shape" as const,
      shape: "ellipse" as const,
      xMm: 0,
      yMm: 0,
      widthMm: 100,
      heightMm: 100,
      rotationDegrees: 0
    };
    expect(isPointInObjectMm({ xMm: 50, yMm: 50 }, ellipse)).toBe(true);
    expect(isPointInObjectMm({ xMm: 2, yMm: 2 }, ellipse)).toBe(false);
  });
});

describe("print-area and safe-zone geometry", () => {
  it("computes local/view print-area rects and converts coordinates", () => {
    expect(getPrintAreaRectMm(printArea)).toEqual({
      xMm: 0,
      yMm: 0,
      widthMm: 200,
      heightMm: 250
    });

    expect(getPrintAreaViewRectMm(printArea)).toEqual({
      xMm: 50,
      yMm: 60,
      widthMm: 200,
      heightMm: 250
    });

    expect(getSafeZoneRectMm(printArea)).toEqual({
      xMm: 25,
      yMm: 10,
      widthMm: 160,
      heightMm: 220
    });

    const viewPoint = printAreaPointToViewPointMm(
      { xMm: 15, yMm: 25 },
      printArea
    );
    expect(viewPoint).toEqual({ xMm: 65, yMm: 85 });
    expect(viewPointToPrintAreaPointMm(viewPoint, printArea)).toEqual({
      xMm: 15,
      yMm: 25
    });

    expect(
      isPointInRectMm({ xMm: 25, yMm: 10 }, getSafeZoneRectMm(printArea))
    ).toBe(true);
  });

  it("validates print-area and safe-zone containment including rotated negative xMm/yMm", () => {
    const rotatedBanner = {
      xMm: -20,
      yMm: 80,
      widthMm: 160,
      heightMm: 40,
      rotationDegrees: 90
    };
    // Center (60, 100), rotated width 40 -> [40, 80], rotated height 160 -> [20, 180]
    expect(isObjectWithinPrintAreaMm(rotatedBanner, printArea)).toBe(true);
    expect(isObjectWithinSafeZoneMm(rotatedBanner, printArea)).toBe(true);

    const nearLeftEdge = {
      xMm: 10,
      yMm: 20,
      widthMm: 40,
      heightMm: 40,
      rotationDegrees: 0
    };
    expect(isObjectWithinPrintAreaMm(nearLeftEdge, printArea)).toBe(true);
    expect(isObjectWithinSafeZoneMm(nearLeftEdge, printArea)).toBe(false);
  });

  it("handles rotated stroked ellipses and rejects invalid/non-finite geometry", () => {
    const rotatedEllipse = {
      type: "shape" as const,
      shape: "ellipse" as const,
      xMm: 0,
      yMm: 0,
      widthMm: 20,
      heightMm: 10,
      rotationDegrees: 90,
      stroke: "#000000",
      strokeWidthMm: 4
    };
    // Center is (10, 5); rotated 90 deg -> major axis (half = 12) along Y, minor (half = 7) along X
    expect(isPointInObjectMm({ xMm: 10, yMm: 17 }, rotatedEllipse)).toBe(true);
    expect(isPointInObjectMm({ xMm: 10, yMm: 17.1 }, rotatedEllipse)).toBe(false);
    expect(isPointInObjectMm({ xMm: 17, yMm: 5 }, rotatedEllipse)).toBe(true);
    expect(isPointInObjectMm({ xMm: 17.1, yMm: 5 }, rotatedEllipse)).toBe(false);

    // Negative epsilon larger than half-axis must safely return false
    expect(isPointInObjectMm({ xMm: 10, yMm: 5 }, rotatedEllipse, -100)).toBe(false);

    // Non-positive or non-finite objects/rects must never falsely pass containment or intersection
    const invalidZeroBox = {
      xMm: 10,
      yMm: 10,
      widthMm: 0,
      heightMm: 10,
      rotationDegrees: 0
    };
    const invalidNegativeBox = {
      xMm: 50,
      yMm: 50,
      widthMm: -10,
      heightMm: -10,
      rotationDegrees: 0
    };
    expect(isObjectWithinPrintAreaMm(invalidZeroBox, printArea)).toBe(false);
    expect(isObjectWithinPrintAreaMm(invalidNegativeBox, printArea)).toBe(false);
    expect(
      isObjectWithinRectMm(
        { xMm: 10, yMm: 10, widthMm: 20, heightMm: 20, rotationDegrees: 0 },
        { xMm: 0, yMm: 0, widthMm: Number.POSITIVE_INFINITY, heightMm: 100 }
      )
    ).toBe(false);
    expect(
      isObjectWithinRectMm(
        { xMm: 10, yMm: 10, widthMm: 20, heightMm: 20, rotationDegrees: 0 },
        { xMm: 0, yMm: 0, widthMm: 0, heightMm: 100 }
      )
    ).toBe(false);
    expect(
      doBoundingBoxesIntersectMm(
        { left: Number.NEGATIVE_INFINITY, top: 0, right: Number.POSITIVE_INFINITY, bottom: 10, width: 10, height: 10 },
        { left: 0, top: 0, right: 10, bottom: 10, width: 10, height: 10 }
      )
    ).toBe(false);
    expect(
      doObjectsIntersectMm(
        { xMm: 0, yMm: 0, widthMm: 10, heightMm: 10, rotationDegrees: 0 },
        { xMm: 0, yMm: 0, widthMm: 10, heightMm: 10, rotationDegrees: Number.NaN }
      )
    ).toBe(false);
    expect(() => normalizeRotationDegrees(Number.NaN)).toThrow();
    expect(() => normalizeRotationDegrees(Number.POSITIVE_INFINITY)).toThrow();
  });
});
