import { describe, expect, it } from "vitest";
import type { ShapeObject, TextObject } from "@clothing-studio/design-types";
import {
  computeImageFitLayout,
  getObjectNodeTransformMm,
  getShapeRenderGeometry,
  getTextRenderProps
} from "../src";
import { createTestDocument } from "./fixtures";

const document = createTestDocument();
const textObject = document.views[0]?.objects.find(
  (object): object is TextObject => object.type === "text" && object.id === "text-1"
);
const rectangleObject = document.views[0]?.objects.find(
  (object): object is ShapeObject =>
    object.type === "shape" && object.id === "shape-1"
);
const ellipseObject = document.views[0]?.objects.find(
  (object): object is ShapeObject =>
    object.type === "shape" && object.id === "locked-shape"
);

describe("object render mapping", () => {
  it("maps text properties into Konva-compatible values", () => {
    if (!textObject) {
      throw new Error("Text fixture missing");
    }

    expect(getTextRenderProps(textObject)).toEqual({
      text: "Hello",
      fontFamily: "Inter",
      fontSize: 10,
      fill: "#111111",
      align: "center",
      fontStyle: "bold"
    });
  });

  it("computes centre-based node transforms matching rotated document geometry", () => {
    if (!textObject) {
      throw new Error("Text fixture missing");
    }

    expect(getObjectNodeTransformMm(textObject)).toEqual({
      centerXMm: 100,
      centerYMm: 40,
      offsetXMm: 80,
      offsetYMm: 20,
      widthMm: 160,
      heightMm: 40,
      rotationDegrees: 12
    });
  });

  it("maps rectangle and ellipse geometry", () => {
    if (!rectangleObject || !ellipseObject) {
      throw new Error("Shape fixtures missing");
    }

    expect(getShapeRenderGeometry(rectangleObject)).toEqual({
      kind: "rectangle",
      widthMm: 80,
      heightMm: 80,
      fill: "#ef4444",
      stroke: undefined,
      strokeWidthMm: 0
    });

    expect(getShapeRenderGeometry(ellipseObject)).toEqual({
      kind: "ellipse",
      centerXMm: 20,
      centerYMm: 10,
      radiusXMm: 20,
      radiusYMm: 10,
      fill: "#22c55e",
      stroke: "#166534",
      strokeWidthMm: 1
    });
  });
});

describe("image fit mapping", () => {
  const imageSize = { widthPx: 200, heightPx: 100 };

  it("computes contain, cover, and stretch layouts", () => {
    expect(computeImageFitLayout(imageSize, 100, 100, "contain")).toEqual({
      xMm: 0,
      yMm: 25,
      widthMm: 100,
      heightMm: 50,
      clipped: false
    });

    expect(computeImageFitLayout(imageSize, 100, 100, "cover")).toEqual({
      xMm: -50,
      yMm: 0,
      widthMm: 200,
      heightMm: 100,
      clipped: true
    });

    expect(computeImageFitLayout(imageSize, 100, 100, "stretch")).toEqual({
      xMm: 0,
      yMm: 0,
      widthMm: 100,
      heightMm: 100,
      clipped: false
    });
  });

  it("returns a safe layout for invalid image or box dimensions", () => {
    expect(
      computeImageFitLayout({ widthPx: 0, heightPx: 10 }, 100, 100, "contain")
    ).toEqual({
      xMm: 0,
      yMm: 0,
      widthMm: 100,
      heightMm: 100,
      clipped: false
    });

    expect(
      computeImageFitLayout({ widthPx: 10, heightPx: 10 }, -20, 10, "cover")
    ).toEqual({
      xMm: 0,
      yMm: 0,
      widthMm: 0,
      heightMm: 10,
      clipped: false
    });

    expect(
      computeImageFitLayout(
        { widthPx: 10, heightPx: 10 },
        Number.NaN,
        Number.POSITIVE_INFINITY,
        "contain"
      )
    ).toEqual({
      xMm: 0,
      yMm: 0,
      widthMm: 0,
      heightMm: 0,
      clipped: false
    });

    expect(
      computeImageFitLayout(
        { widthPx: Number.NaN, heightPx: 10 },
        Number.NEGATIVE_INFINITY,
        100,
        "cover"
      )
    ).toEqual({
      xMm: 0,
      yMm: 0,
      widthMm: 0,
      heightMm: 100,
      clipped: false
    });
  });
});
