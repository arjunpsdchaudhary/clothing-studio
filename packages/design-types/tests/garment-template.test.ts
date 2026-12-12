import { describe, expect, it } from "vitest";
import { GarmentTemplateSchema } from "../src";

const printArea = {
  id: "front-center",
  name: "Front center",
  xMm: 100,
  yMm: 100,
  widthMm: 300,
  heightMm: 400,
  safeZoneMm: {
    top: 10,
    right: 10,
    bottom: 10,
    left: 10
  },
  preview3d: {
    materialName: "Front",
    uvMapping: {
      u: 0.1,
      v: 0.1,
      width: 0.4,
      height: 0.5
    }
  }
};

const frontView = {
  id: "front",
  name: "Front",
  widthMm: 500,
  heightMm: 700,
  printAreas: [printArea]
};

const validTemplate = {
  id: "basic-tshirt",
  version: "1.0.0",
  name: "Basic T-shirt",
  views: [frontView],
  preview3d: {
    model: {
      kind: "storage" as const,
      key: "models/basic-tshirt.glb"
    },
    format: "glb" as const
  }
};

describe("GarmentTemplateSchema", () => {
  it("accepts a valid garment template", () => {
    expect(GarmentTemplateSchema.safeParse(validTemplate).success).toBe(true);
  });

  it("rejects a print area outside the garment view", () => {
    const invalidTemplate = {
      ...validTemplate,
      views: [
        {
          ...frontView,
          printAreas: [
            {
              ...printArea,
              xMm: 400
            }
          ]
        }
      ]
    };

    expect(GarmentTemplateSchema.safeParse(invalidTemplate).success).toBe(false);
  });

  it("rejects UV coordinates outside the texture", () => {
    const invalidTemplate = {
      ...validTemplate,
      views: [
        {
          ...frontView,
          printAreas: [
            {
              ...printArea,
              preview3d: {
                materialName: "Front",
                uvMapping: {
                  u: 0.8,
                  v: 0.1,
                  width: 0.4,
                  height: 0.5
                }
              }
            }
          ]
        }
      ]
    };

    expect(GarmentTemplateSchema.safeParse(invalidTemplate).success).toBe(false);
  });
});
