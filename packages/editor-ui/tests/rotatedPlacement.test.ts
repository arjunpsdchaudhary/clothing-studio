import { describe, expect, it } from "vitest";
import {
  getObjectBoundingBoxMm,
  type DesignObject,
  type PrintArea
} from "@clothing-studio/design-types";
import {
  getPrintableRectMm,
  placeObjectByRotatedBoundsMm
} from "../src/workflow/placement";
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

const printable = getPrintableRectMm(printArea);

/** Asserts the rotated footprint really is inside the printable rect. */
function expectInsideSafeZone(object: {
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
  rotationDegrees?: number | undefined;
  type?: string | undefined;
  stroke?: string | undefined;
  strokeWidthMm?: number | undefined;
}): void {
  const bounds = getObjectBoundingBoxMm({
    xMm: object.xMm,
    yMm: object.yMm,
    widthMm: object.widthMm,
    heightMm: object.heightMm,
    rotationDegrees: object.rotationDegrees ?? 0,
    ...(object.type !== undefined ? { type: object.type } : {}),
    ...(object.stroke !== undefined ? { stroke: object.stroke } : {}),
    ...(object.strokeWidthMm !== undefined
      ? { strokeWidthMm: object.strokeWidthMm }
      : {})
  });

  expect(bounds.left).toBeGreaterThanOrEqual(printable.xMm - 1e-6);
  expect(bounds.top).toBeGreaterThanOrEqual(printable.yMm - 1e-6);
  expect(bounds.right).toBeLessThanOrEqual(printable.xMm + printable.widthMm + 1e-6);
  expect(bounds.bottom).toBeLessThanOrEqual(
    printable.yMm + printable.heightMm + 1e-6
  );
}

describe("placeObjectByRotatedBoundsMm — rotated shape", () => {
  it("enlarges the footprint when a wide box is rotated", () => {
    const box = {
      xMm: 0,
      yMm: 0,
      widthMm: 160,
      heightMm: 30,
      rotationDegrees: 45
    };

    const upright = getObjectBoundingBoxMm({ ...box, rotationDegrees: 0 });
    const rotated = getObjectBoundingBoxMm(box);

    // Rotating trades along-axis extent for cross-axis extent: a wide, short
    // box gets narrower horizontally but much taller, so its area of influence
    // is fundamentally different from the unrotated 160 x 30.
    expect(rotated.width).toBeLessThan(upright.width);
    expect(rotated.height).toBeGreaterThan(upright.height);
    // The footprint's long axis follows the rotation: 134 x 134 here, versus
    // the upright 160 x 30. Placement must reason about the taller box, which
    // is exactly what the unrotated clamp got wrong.
    expect(rotated.height).toBeGreaterThan(upright.height * 4);
  });

  it("moves a rotated object fully inside the safe zone", () => {
    // Upright this fits; once rotated 45° it spills past the left/top edges.
    const result = placeObjectByRotatedBoundsMm(
      { xMm: 0, yMm: 0, widthMm: 120, heightMm: 40, rotationDegrees: 45 },
      printArea
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expectInsideSafeZone({
      xMm: result.xMm,
      yMm: result.yMm,
      widthMm: 120,
      heightMm: 40,
      rotationDegrees: 45
    });
  });

  it("preserves dimensions and rotation (only position changes)", () => {
    const original = {
      xMm: -40,
      yMm: -40,
      widthMm: 120,
      heightMm: 40,
      rotationDegrees: 45
    };

    const result = placeObjectByRotatedBoundsMm(original, printArea);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const before = getObjectBoundingBoxMm(original);
    const after = getObjectBoundingBoxMm({
      ...original,
      xMm: result.xMm,
      yMm: result.yMm
    });

    // Same footprint size: this is a translation, not a resize.
    expect(after.width).toBeCloseTo(before.width, 6);
    expect(after.height).toBeCloseTo(before.height, 6);
  });

  it("leaves an object that already fits untouched", () => {
    const alreadyInside = {
      xMm: 50,
      yMm: 60,
      widthMm: 80,
      heightMm: 40,
      rotationDegrees: 20
    };

    const result = placeObjectByRotatedBoundsMm(alreadyInside, printArea);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.xMm).toBe(50);
    expect(result.yMm).toBe(60);
  });

  it("applies the minimal correction for an object crossing one edge", () => {
    // At 90° a 120 x 40 box occupies a 40 wide x 120 tall footprint. Placed at
    // yMm = 40 its footprint starts at y = 40 - 40 = 0, above the safe zone, so
    // only the vertical axis needs correcting.
    const result = placeObjectByRotatedBoundsMm(
      { xMm: 60, yMm: 40, widthMm: 120, heightMm: 40, rotationDegrees: 90 },
      printArea
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expectInsideSafeZone({
      xMm: result.xMm,
      yMm: result.yMm,
      widthMm: 120,
      heightMm: 40,
      rotationDegrees: 90
    });
    // The horizontal axis already fit, so x is unchanged.
    expect(result.xMm).toBe(60);
    expect(result.yMm).toBeGreaterThan(40);
  });
});

describe("placeObjectByRotatedBoundsMm — safe-zone edges", () => {
  it("snaps an object tight to the top-left corner of the safe zone", () => {
    const result = placeObjectByRotatedBoundsMm(
      { xMm: -200, yMm: -200, widthMm: 40, heightMm: 40, rotationDegrees: 17 },
      printArea
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const bounds = getObjectBoundingBoxMm({
      xMm: result.xMm,
      yMm: result.yMm,
      widthMm: 40,
      heightMm: 40,
      rotationDegrees: 17
    });

    expect(bounds.left).toBeCloseTo(printable.xMm, 6);
    expect(bounds.top).toBeCloseTo(printable.yMm, 6);
  });

  it("snaps an object tight to the bottom-right corner", () => {
    const result = placeObjectByRotatedBoundsMm(
      { xMm: 900, yMm: 900, widthMm: 40, heightMm: 40, rotationDegrees: 17 },
      printArea
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const bounds = getObjectBoundingBoxMm({
      xMm: result.xMm,
      yMm: result.yMm,
      widthMm: 40,
      heightMm: 40,
      rotationDegrees: 17
    });

    expect(bounds.right).toBeCloseTo(printable.xMm + printable.widthMm, 6);
    expect(bounds.bottom).toBeCloseTo(printable.yMm + printable.heightMm, 6);
  });

  it("accounts for visible shape stroke when judging fit", () => {
    // 170 wide + 10 mm stroke = 180 effective; still fits the 180 mm rect only
    // because the stroke is included in the footprint.
    const withStroke = {
      xMm: -100,
      yMm: 0,
      widthMm: 170,
      heightMm: 40,
      rotationDegrees: 0,
      type: "shape",
      stroke: "#000000",
      strokeWidthMm: 10
    };

    const result = placeObjectByRotatedBoundsMm(withStroke, printArea);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expectInsideSafeZone({ ...withStroke, xMm: result.xMm, yMm: result.yMm });
  });
});

describe("placeObjectByRotatedBoundsMm — oversized objects", () => {
  it("reports does_not_fit instead of pretending a rotated object fits", () => {
    const result = placeObjectByRotatedBoundsMm(
      { xMm: 0, yMm: 0, widthMm: 260, heightMm: 260, rotationDegrees: 45 },
      printArea
    );

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe("does_not_fit");
    expect(result.requiredWidthMm).toBeGreaterThan(result.availableWidthMm);
    expect(result.requiredHeightMm).toBeGreaterThan(result.availableHeightMm);
  });

  it("reports does_not_fit when only the rotated axis overflows", () => {
    // Upright 180 x 60 fits (60 < 220 tall); rotated 90° it becomes 60 x 180,
    // still fits. At 45° the footprint exceeds the 180 mm width.
    const result = placeObjectByRotatedBoundsMm(
      { xMm: 0, yMm: 0, widthMm: 260, heightMm: 20, rotationDegrees: 45 },
      printArea
    );

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.requiredWidthMm).toBeGreaterThan(result.availableWidthMm);
  });

  it("accepts an object that exactly fills the printable rect", () => {
    const result = placeObjectByRotatedBoundsMm(
      {
        xMm: 0,
        yMm: 0,
        widthMm: printable.widthMm,
        heightMm: printable.heightMm,
        rotationDegrees: 0
      },
      printArea
    );

    expect(result.ok).toBe(true);
  });
});

describe("library insertion of rotated objects", () => {
  const rotatedText: DesignObject = {
    id: "saved-rotated-text",
    type: "text",
    printAreaId: "front-chest",
    xMm: 0,
    yMm: 0,
    widthMm: 150,
    heightMm: 40,
    rotationDegrees: 35,
    opacity: 1,
    visible: true,
    locked: false,
    zIndex: 0,
    content: "Rotated tagline",
    fontFamily: "Georgia, serif",
    fontSizeMm: 14,
    color: "#0f766e",
    textAlign: "center",
    bold: false,
    italic: false
  };

  it("inserts rotated text inside the safe zone and keeps its rotation", () => {
    const engine = createTestEngine();
    const result = insertLibraryObject(
      engine,
      engine.getDocument(),
      rotatedText,
      printArea,
      { createId: () => "inserted-rotated-text" }
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.object.rotationDegrees).toBe(35);
    expect(result.object.widthMm).toBe(150);
    expect(result.object.heightMm).toBe(40);
    expectInsideSafeZone(result.object);
  });

  it("refuses an oversized rotated object and leaves the document untouched", () => {
    const engine = createTestEngine();
    const undoBefore = engine.getHistoryState().undoCount;
    const oversized: DesignObject = {
      ...rotatedText,
      id: "saved-oversized",
      widthMm: 300,
      heightMm: 300,
      rotationDegrees: 45
    };

    const result = insertLibraryObject(
      engine,
      engine.getDocument(),
      oversized,
      printArea,
      { createId: () => "inserted-oversized" }
    );

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.message).toMatch(/cannot fit without being resized/);
    expect(engine.getHistoryState().undoCount).toBe(undoBefore);
  });
});
