import { describe, expect, it } from "vitest";
import {
  DESIGN_DOCUMENT_SCHEMA_VERSION,
  DesignDocumentSchema
} from "../src";

const imageAsset = {
  id: "image-001",
  type: "image" as const,
  source: {
    kind: "storage" as const,
    key: "designs/logo.png"
  },
  mimeType: "image/png" as const,
  widthPx: 1000,
  heightPx: 1000
};

const imageObject = {
  id: "object-001",
  type: "image" as const,
  printAreaId: "front-center",
  assetId: "image-001",
  xMm: 20,
  yMm: 20,
  widthMm: 100,
  heightMm: 100
};

const validDocument = {
  schemaVersion: DESIGN_DOCUMENT_SCHEMA_VERSION,
  id: "design-001",
  metadata: {
    name: "My T-shirt",
    createdAt: "2026-12-12T10:00:00.000Z",
    updatedAt: "2026-12-12T10:00:00.000Z"
  },
  garment: {
    templateId: "basic-tshirt",
    templateVersion: "1.0.0"
  },
  assets: [imageAsset],
  views: [
    {
      id: "front",
      objects: [imageObject]
    }
  ]
};

describe("DesignDocumentSchema", () => {
  it("accepts a valid design document", () => {
    expect(DesignDocumentSchema.safeParse(validDocument).success).toBe(true);
  });

  it("rejects an unsupported schema version", () => {
    const result = DesignDocumentSchema.safeParse({
      ...validDocument,
      schemaVersion: 99
    });

    expect(result.success).toBe(false);
  });

  it("rejects an image referencing a missing asset", () => {
    const invalidDocument = {
      ...validDocument,
      views: [
        {
          id: "front",
          objects: [
            {
              ...imageObject,
              assetId: "missing-image"
            }
          ]
        }
      ]
    };

    expect(DesignDocumentSchema.safeParse(invalidDocument).success).toBe(false);
  });

  it("rejects duplicate object IDs", () => {
    const invalidDocument = {
      ...validDocument,
      views: [
        {
          id: "front",
          objects: [imageObject, { ...imageObject, printAreaId: "another-area" }]
        }
      ]
    };

    expect(DesignDocumentSchema.safeParse(invalidDocument).success).toBe(false);
  });
});
