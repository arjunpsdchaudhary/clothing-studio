
import { describe, expect, it } from "vitest";
import packageJson from "../package.json";
import {
  DESIGN_DOCUMENT_SCHEMA_VERSION,
  DesignDocumentSchema,
  GarmentTemplateSchema,
  PrintAreaSchema,
  UvMappingSchema,
  validateDesignAgainstGarment,
  getObjectBoundingBoxMm
} from "../src";

const validTemplate = {
  id: "shirt",
  version: "1.0.0",
  name: "Basic shirt",
  preview3d: {
    model: { kind: "storage", key: "models/shirt.glb" },
    format: "glb"
  },
  views: [{
    id: "front",
    name: "Front",
    widthMm: 300,
    heightMm: 400,
    printAreas: [{
      id: "chest",
      name: "Chest",
      xMm: 0,
      yMm: 0,
      widthMm: 100,
      heightMm: 200,
      safeZoneMm: {
        top: 0,
        right: 0,
        bottom: 0,
        left: 0
      }
    }]
  }]
};

function makeDocument(overrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: DESIGN_DOCUMENT_SCHEMA_VERSION,
    id: "design",
    metadata: {
      name: "Test",
      createdAt: "2026-12-12T10:00:00Z",
      updatedAt: "2026-12-12T10:00:00.500Z"
    },
    garment: {
      templateId: "shirt",
      templateVersion: "1.0.0"
    },
    assets: [],
    views: [{
      id: "front",
      objects: [{
        id: "banner",
        type: "text",
        printAreaId: "chest",
        xMm: -30,
        yMm: 80,
        widthMm: 160,
        heightMm: 40,
        rotationDegrees: 90,
        content: "Banner",
        fontFamily: "Arial",
        fontSizeMm: 8,
        color: "#000000"
      }]
    }],
    ...overrides
  };
}

describe("timestamp correctness", () => {
  it("accepts updatedAt later than createdAt with mixed precision", () => {
    expect(
      DesignDocumentSchema.safeParse(makeDocument()).success
    ).toBe(true);
  });

  it("rejects updatedAt earlier than createdAt with mixed precision", () => {
    const document = makeDocument({
      metadata: {
        name: "Test",
        createdAt: "2026-12-12T10:00:00.500Z",
        updatedAt: "2026-12-12T10:00:00Z"
      }
    });

    expect(DesignDocumentSchema.safeParse(document).success).toBe(false);
  });

  it("accepts valid timestamps with timezone offsets", () => {
    const document = makeDocument({
      metadata: {
        name: "Test",
        createdAt: "2026-12-12T12:00:00+02:00",
        updatedAt: "2026-12-12T10:00:01Z"
      }
    });

    expect(DesignDocumentSchema.safeParse(document).success).toBe(true);
  });
});

describe("rotated object geometry", () => {
  it("accepts negative unrotated coordinates when the rotated bounds fit", () => {
    const document = makeDocument();

    const result = validateDesignAgainstGarment(
      document,
      validTemplate
    );

    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it("calculates rotated bounds around the object's center", () => {
    const bounds = getObjectBoundingBoxMm({
      xMm: -30,
      yMm: 80,
      widthMm: 160,
      heightMm: 40,
      rotationDegrees: 90
    });

    expect(bounds.left).toBeCloseTo(30);
    expect(bounds.right).toBeCloseTo(70);
    expect(bounds.top).toBeCloseTo(20);
    expect(bounds.bottom).toBeCloseTo(180);
  });
});

describe("defensive validation", () => {
  it("rejects NaN coordinates", () => {
    const document = makeDocument();
    const view = document.views[0];

    if (!view) {
      throw new Error("Missing test view");
    }

    const object = view.objects[0];

    if (!object) {
      throw new Error("Missing test object");
    }

    object.xMm = Number.NaN;

    const result = validateDesignAgainstGarment(
      document,
      validTemplate
    );

    expect(result.valid).toBe(false);
    expect(result.errors[0]?.code).toBe("invalid_document");
  });

  it("rejects duplicate template view IDs", () => {
    const duplicateTemplate = {
      ...validTemplate,
      views: [
        ...validTemplate.views,
        ...validTemplate.views
      ]
    };

    const result = validateDesignAgainstGarment(
      makeDocument(),
      duplicateTemplate
    );

    expect(result.valid).toBe(false);
    expect(result.errors[0]?.code).toBe("invalid_template");
  });
});

describe("floating-point geometry tolerance", () => {
  it("accepts a print area at a floating-point boundary", () => {
    const template = {
      ...validTemplate,
      views: [{
        id: "front",
        name: "Front",
        widthMm: 0.3,
        heightMm: 10,
        printAreas: [{
          id: "small",
          name: "Small",
          xMm: 0.1,
          yMm: 0,
          widthMm: 0.2,
          heightMm: 10,
          safeZoneMm: {
            top: 0,
            right: 0,
            bottom: 0,
            left: 0
          }
        }]
      }]
    };

    expect(GarmentTemplateSchema.safeParse(template).success).toBe(true);
  });

  it("rejects safe zones leaving zero width due to IEEE-754 rounding", () => {
    const result = PrintAreaSchema.safeParse({
      id: "chest",
      name: "Chest",
      xMm: 0,
      yMm: 0,
      widthMm: 30.3,
      heightMm: 100,
      safeZoneMm: {
        top: 0,
        right: 20.2,
        bottom: 0,
        left: 10.1
      }
    });

    expect(result.success).toBe(false);
  });

  it("accepts zero safe zones on very small print areas", () => {
    const result = PrintAreaSchema.safeParse({
      id: "micro",
      name: "Micro",
      xMm: 0,
      yMm: 0,
      widthMm: 1e-9,
      heightMm: 1e-9,
      safeZoneMm: {
        top: 0,
        right: 0,
        bottom: 0,
        left: 0
      }
    });

    expect(result.success).toBe(true);
  });

  it("accepts UV mappings right at the normalized boundary", () => {
    expect(
      UvMappingSchema.safeParse({
        u: 0.1 + 0.2,
        v: 0,
        width: 0.7,
        height: 1
      }).success
    ).toBe(true);
  });
});

describe("diagnostic completeness", () => {
  it("reports both out-of-bounds error and safe-zone warning", () => {
    const templateWithSafeZone = {
      ...validTemplate,
      views: [{
        ...validTemplate.views[0],
        printAreas: [{
          ...validTemplate.views[0]!.printAreas[0],
          safeZoneMm: {
            top: 10,
            right: 10,
            bottom: 10,
            left: 10
          }
        }]
      }]
    };

    const document = makeDocument({
      views: [{
        id: "front",
        objects: [{
          id: "banner",
          type: "text",
          printAreaId: "chest",
          xMm: -5,
          yMm: 20,
          widthMm: 40,
          heightMm: 20,
          rotationDegrees: 0,
          content: "Overflow",
          fontFamily: "Arial",
          fontSizeMm: 8,
          color: "#000000"
        }]
      }]
    });

    const result = validateDesignAgainstGarment(document, templateWithSafeZone);

    expect(result.valid).toBe(false);
    expect(result.errors.map((issue) => issue.code)).toContain("object_out_of_bounds");
    expect(result.warnings.map((warning) => warning.code)).toContain("outside_safe_zone");
  });

  it("reports both invalid_document and invalid_template when both inputs fail", () => {
    const result = validateDesignAgainstGarment(null, {});

    expect(result.valid).toBe(false);
    expect(result.errors.some((issue) => issue.code === "invalid_document")).toBe(true);
    expect(result.errors.some((issue) => issue.code === "invalid_template")).toBe(true);
  });
});

describe("shape stroke geometry", () => {
  it("includes visible centered strokeWidthMm in bounding box and boundary validation", () => {
    const shapeAtEdge = {
      id: "box-1",
      type: "shape" as const,
      printAreaId: "chest",
      shape: "rectangle" as const,
      xMm: 0,
      yMm: 20,
      widthMm: 50,
      heightMm: 40,
      rotationDegrees: 0,
      fill: "#ffffff",
      stroke: "#000000",
      strokeWidthMm: 10
    };

    const bounds = getObjectBoundingBoxMm(shapeAtEdge);
    expect(bounds.left).toBe(-5);
    expect(bounds.top).toBe(15);
    expect(bounds.right).toBe(55);
    expect(bounds.bottom).toBe(65);
    expect(bounds.width).toBe(60);
    expect(bounds.height).toBe(50);

    const outOfBoundsResult = validateDesignAgainstGarment(
      makeDocument({ views: [{ id: "front", objects: [shapeAtEdge] }] }),
      validTemplate
    );
    expect(outOfBoundsResult.valid).toBe(false);
    expect(outOfBoundsResult.errors[0]?.code).toBe("object_out_of_bounds");
    expect(outOfBoundsResult.warnings[0]?.code).toBe("outside_safe_zone");

    const insetShape = { ...shapeAtEdge, xMm: 5, yMm: 5, widthMm: 90, heightMm: 190 };
    const flushResult = validateDesignAgainstGarment(
      makeDocument({ views: [{ id: "front", objects: [insetShape] }] }),
      validTemplate
    );
    expect(flushResult.valid).toBe(true);
    expect(flushResult.errors).toHaveLength(0);
    expect(flushResult.warnings).toHaveLength(0);
  });

  it("detects safe-zone crossing caused by shape strokeWidthMm", () => {
    const templateWithSafeZone = {
      ...validTemplate,
      views: [{
        ...validTemplate.views[0],
        printAreas: [{
          ...validTemplate.views[0]!.printAreas[0],
          safeZoneMm: { top: 15, right: 15, bottom: 15, left: 15 }
        }]
      }]
    };

    const document = makeDocument({
      views: [{
        id: "front",
        objects: [{
          id: "box-safe",
          type: "shape",
          printAreaId: "chest",
          shape: "ellipse",
          xMm: 16,
          yMm: 20,
          widthMm: 50,
          heightMm: 50,
          fill: "#ffffff",
          stroke: "#ff0000",
          strokeWidthMm: 10
        }]
      }]
    });

    const result = validateDesignAgainstGarment(document, templateWithSafeZone);

    expect(result.valid).toBe(true);
    expect(result.warnings.map((warning) => warning.code)).toContain("outside_safe_zone");
  });

  it("includes strokeWidthMm when calculating rotated shape bounds", () => {
    const bounds = getObjectBoundingBoxMm({
      type: "shape",
      xMm: 10,
      yMm: 10,
      widthMm: 20,
      heightMm: 20,
      rotationDegrees: 45,
      stroke: "#000000",
      strokeWidthMm: 10
    });

    const expectedSpan = 30 * Math.SQRT2;
    expect(bounds.width).toBeCloseTo(expectedSpan);
    expect(bounds.height).toBeCloseTo(expectedSpan);
  });

  it("does not expand bounds when shape stroke color is omitted", () => {
    const document = makeDocument({
      views: [{
        id: "front",
        objects: [{
          id: "box-no-stroke",
          type: "shape",
          printAreaId: "chest",
          shape: "rectangle",
          xMm: 0,
          yMm: 0,
          widthMm: 100,
          heightMm: 200,
          fill: "#ffffff",
          strokeWidthMm: 10
        }]
      }]
    });

    const result = validateDesignAgainstGarment(document, validTemplate);
    expect(result.valid).toBe(true);
  });
});

describe("exact axis-aligned rotations and timestamp offsets", () => {
  it("computes exact bounds at 90, 180, 270, and -90 degrees", () => {
    for (const rotationDegrees of [0, 180, 360]) {
      const bounds = getObjectBoundingBoxMm({
        xMm: 0,
        yMm: 0,
        widthMm: 100,
        heightMm: 200,
        rotationDegrees
      });
      expect(bounds.left).toBe(0);
      expect(bounds.top).toBe(0);
      expect(bounds.right).toBe(100);
      expect(bounds.bottom).toBe(200);
    }

    for (const rotationDegrees of [90, 270, -90]) {
      const bounds = getObjectBoundingBoxMm({
        xMm: -30,
        yMm: 80,
        widthMm: 160,
        heightMm: 40,
        rotationDegrees
      });
      expect(bounds.left).toBe(30);
      expect(bounds.top).toBe(20);
      expect(bounds.right).toBe(70);
      expect(bounds.bottom).toBe(180);
    }
  });

  it("handles equal instants across timezones and rejects offsetless or reversed timestamps", () => {
    const sameInstant = makeDocument({
      metadata: {
        name: "Test",
        createdAt: "2026-12-12T12:00:00+02:00",
        updatedAt: "2026-12-12T10:00:00Z"
      }
    });
    expect(DesignDocumentSchema.safeParse(sameInstant).success).toBe(true);

    const reversedAcrossTz = makeDocument({
      metadata: {
        name: "Test",
        createdAt: "2026-12-12T12:00:00+02:00",
        updatedAt: "2026-12-12T09:59:59Z"
      }
    });
    expect(DesignDocumentSchema.safeParse(reversedAcrossTz).success).toBe(false);

    const offsetless = makeDocument({
      metadata: {
        name: "Test",
        createdAt: "2026-12-12T10:00:00",
        updatedAt: "2026-12-12T10:00:01"
      }
    });
    expect(DesignDocumentSchema.safeParse(offsetless).success).toBe(false);
  });
});

describe("duplicate IDs and package export metadata", () => {
  it("rejects duplicate object IDs across different views and duplicate asset IDs with whitespace", () => {
    const duplicateAcrossViews = makeDocument({
      views: [
        {
          id: "front",
          objects: [{
            id: "shared-id",
            type: "text",
            printAreaId: "chest",
            xMm: 10,
            yMm: 10,
            widthMm: 20,
            heightMm: 10,
            content: "A",
            fontFamily: "Arial",
            fontSizeMm: 6,
            color: "#000000"
          }]
        },
        {
          id: "back",
          objects: [{
            id: " shared-id ",
            type: "text",
            printAreaId: "chest",
            xMm: 10,
            yMm: 10,
            widthMm: 20,
            heightMm: 10,
            content: "B",
            fontFamily: "Arial",
            fontSizeMm: 6,
            color: "#000000"
          }]
        }
      ]
    });
    expect(DesignDocumentSchema.safeParse(duplicateAcrossViews).success).toBe(false);

    const duplicateTrimmedAssets = makeDocument({
      assets: [
        {
          id: " img-1 ",
          type: "image",
          source: { kind: "storage", key: "a.png" },
          mimeType: "image/png",
          widthPx: 100,
          heightPx: 100
        },
        {
          id: "img-1",
          type: "image",
          source: { kind: "storage", key: "b.png" },
          mimeType: "image/png",
          widthPx: 100,
          heightPx: 100
        }
      ]
    });
    expect(DesignDocumentSchema.safeParse(duplicateTrimmedAssets).success).toBe(false);
  });

  it("exposes conditional ESM and CommonJS type and runtime exports in package.json", () => {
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
