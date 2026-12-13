import { describe, expect, it } from "vitest";
import {
  DESIGN_DOCUMENT_SCHEMA_VERSION,
  DesignDocumentSchema,
  GarmentTemplateSchema,
  validateDesignAgainstGarment,
  UvMappingSchema
} from "../src";

const template = GarmentTemplateSchema.parse({
  id: "basic-shirt",
  version: "1.0.0",
  name: "Basic T-shirt",
  preview3d: {
    model: { kind: "storage", key: "models/basic-shirt.glb" },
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
          name: "Front chest",
          xMm: 50,
          yMm: 60,
          widthMm: 200,
          heightMm: 250,
          safeZoneMm: {
            top: 10,
            right: 10,
            bottom: 10,
            left: 10
          }
        }
      ]
    }
  ]
});

function makeDocument(overrides: Record<string, unknown> = {}) {
  return DesignDocumentSchema.parse({
    schemaVersion: DESIGN_DOCUMENT_SCHEMA_VERSION,
    id: "design-1",
    metadata: {
      name: "Test design",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z"
    },
    garment: {
      templateId: "basic-shirt",
      templateVersion: "1.0.0"
    },
    assets: [],
    views: [
      {
        id: "front",
        objects: [
          {
            id: "text-1",
            type: "text",
            printAreaId: "front-chest",
            xMm: 20,
            yMm: 20,
            widthMm: 60,
            heightMm: 20,
            content: "Hello",
            fontFamily: "Arial",
            fontSizeMm: 8,
            color: "#000000"
          }
        ]
      }
    ],
    ...overrides
  });
}

describe("validateDesignAgainstGarment", () => {
  it("accepts valid print-area-local object coordinates", () => {
    const result = validateDesignAgainstGarment(
      makeDocument(),
      template
    );

    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
    expect(result.warnings).toHaveLength(0);
  });

  it("rejects an unknown garment view", () => {
    const document = makeDocument({
      views: [{ id: "back", objects: [] }]
    });

    const result = validateDesignAgainstGarment(document, template);

    expect(result.valid).toBe(false);
    expect(result.errors[0]?.code).toBe("unknown_view");
  });

  it("rejects an unknown print area", () => {
    const document = makeDocument({
      views: [{
        id: "front",
        objects: [{
          id: "text-1",
          type: "text",
          printAreaId: "unknown-area",
          xMm: 20,
          yMm: 20,
          widthMm: 60,
          heightMm: 20,
          content: "Hello",
          fontFamily: "Arial",
          fontSizeMm: 8,
          color: "#000000"
        }]
      }]
    });

    const result = validateDesignAgainstGarment(document, template);

    expect(result.valid).toBe(false);
    expect(result.errors[0]?.code).toBe("unknown_print_area");
  });

  it("rejects an object extending beyond its print area", () => {
    const document = makeDocument({
      views: [{
        id: "front",
        objects: [{
          id: "text-1",
          type: "text",
          printAreaId: "front-chest",
          xMm: 180,
          yMm: 20,
          widthMm: 40,
          heightMm: 20,
          content: "Too wide",
          fontFamily: "Arial",
          fontSizeMm: 8,
          color: "#000000"
        }]
      }]
    });

    const result = validateDesignAgainstGarment(document, template);

    expect(result.valid).toBe(false);
    expect(result.errors[0]?.code).toBe("object_out_of_bounds");
  });

  it("warns when an object crosses the safe zone but stays in the print area", () => {
    const document = makeDocument({
      views: [{
        id: "front",
        objects: [{
          id: "text-1",
          type: "text",
          printAreaId: "front-chest",
          xMm: 2,
          yMm: 20,
          widthMm: 20,
          heightMm: 20,
          content: "Near edge",
          fontFamily: "Arial",
          fontSizeMm: 8,
          color: "#000000"
        }]
      }]
    });

    const result = validateDesignAgainstGarment(document, template);

    expect(result.valid).toBe(true);
    expect(result.warnings[0]?.code).toBe("outside_safe_zone");
  });

  it("rejects a mismatched template version", () => {
    const document = makeDocument({
      garment: {
        templateId: "basic-shirt",
        templateVersion: "2.0.0"
      }
    });

    const result = validateDesignAgainstGarment(document, template);

    expect(result.valid).toBe(false);
    expect(result.errors[0]?.code).toBe("template_mismatch");
  });

  it("checks rotated object bounds", () => {
    const document = makeDocument({
      views: [{
        id: "front",
        objects: [{
          id: "text-1",
          type: "text",
          printAreaId: "front-chest",
          xMm: 180,
          yMm: 20,
          widthMm: 15,
          heightMm: 30,
          rotationDegrees: 45,
          content: "Rotated",
          fontFamily: "Arial",
          fontSizeMm: 8,
          color: "#000000"
        }]
      }]
    });

    const result = validateDesignAgainstGarment(document, template);

    expect(result.valid).toBe(false);
    expect(result.errors[0]?.code).toBe("object_out_of_bounds");
  });
});

describe("UV mapping", () => {
  it("accepts valid normalized UV dimensions", () => {
    const result = UvMappingSchema.safeParse({
      u: 0.1,
      v: 0.2,
      width: 0.5,
      height: 0.6
    });

    expect(result.success).toBe(true);
  });

  it("rejects UV values outside the normalized range", () => {
    const result = UvMappingSchema.safeParse({
      u: 0.8,
      v: 0,
      width: 0.4,
      height: 0.5
    });

    expect(result.success).toBe(false);
  });

  it("rejects UV dimensions extending beyond texture bounds", () => {
    const invalid = {
      id: "shirt",
      version: "1.0.0",
      name: "Invalid shirt",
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
          widthMm: 200,
          heightMm: 200,
          safeZoneMm: { top: 0, right: 0, bottom: 0, left: 0 },
          preview3d: {
            materialName: "Fabric",
            uvMapping: { u: 0.8, v: 0, width: 0.4, height: 0.5 }
          }
        }]
      }]
    };

    expect(GarmentTemplateSchema.safeParse(invalid).success).toBe(false);
  });
});
