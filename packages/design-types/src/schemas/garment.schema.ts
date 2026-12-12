import { z } from "zod";
import {
  IdSchema,
  PositiveMillimetersSchema,
  NonNegativeMillimetersSchema,
  NormalizedNumberSchema,
  PositiveNormalizedNumberSchema,
  GEOMETRY_EPSILON_MM,
  NORMALIZED_EPSILON
} from "./common.schema";
import { AssetSourceSchema } from "./asset.schema";

// UV coordinates and dimensions are normalized texture fractions, not mm.
export const UvMappingSchema = z.object({
  u: NormalizedNumberSchema,
  v: NormalizedNumberSchema,
  width: PositiveNormalizedNumberSchema,
  height: PositiveNormalizedNumberSchema
}).strict().superRefine((mapping, ctx) => {
  if (mapping.u + mapping.width > 1 + NORMALIZED_EPSILON) {
    ctx.addIssue({
      code: "custom",
      path: ["width"],
      message: "UV mapping extends beyond the horizontal texture boundary"
    });
  }

  if (mapping.v + mapping.height > 1 + NORMALIZED_EPSILON) {
    ctx.addIssue({
      code: "custom",
      path: ["height"],
      message: "UV mapping extends beyond the vertical texture boundary"
    });
  }
});

export const PrintAreaSchema = z.object({
  id: IdSchema,
  name: z.string().trim().min(1).max(128),

  // Position relative to the garment view.
  xMm: NonNegativeMillimetersSchema,
  yMm: NonNegativeMillimetersSchema,
  widthMm: PositiveMillimetersSchema,
  heightMm: PositiveMillimetersSchema,

  safeZoneMm: z.object({
    top: NonNegativeMillimetersSchema,
    right: NonNegativeMillimetersSchema,
    bottom: NonNegativeMillimetersSchema,
    left: NonNegativeMillimetersSchema
  }).strict(),

  preview3d: z.object({
    materialName: z.string().trim().min(1),
    uvMapping: UvMappingSchema
  }).strict().optional()
}).strict().superRefine((area, ctx) => {
  const horizontalMargin = area.safeZoneMm.left + area.safeZoneMm.right;
  if (
    horizontalMargin > 0 &&
    horizontalMargin >= area.widthMm - GEOMETRY_EPSILON_MM
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["safeZoneMm"],
      message: "Horizontal safe zones leave no printable width"
    });
  }

  const verticalMargin = area.safeZoneMm.top + area.safeZoneMm.bottom;
  if (
    verticalMargin > 0 &&
    verticalMargin >= area.heightMm - GEOMETRY_EPSILON_MM
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["safeZoneMm"],
      message: "Vertical safe zones leave no printable height"
    });
  }
});

export const GarmentViewSchema = z.object({
  id: IdSchema,
  name: z.string().trim().min(1),
  widthMm: PositiveMillimetersSchema,
  heightMm: PositiveMillimetersSchema,
  printAreas: z.array(PrintAreaSchema).min(1)
}).strict().superRefine((view, ctx) => {
  const ids = new Set<string>();

  view.printAreas.forEach((area, index) => {
    if (ids.has(area.id)) {
      ctx.addIssue({
        code: "custom",
        path: ["printAreas", index, "id"],
        message: "Duplicate print area ID in this view"
      });
    }

    ids.add(area.id);

    if (area.xMm + area.widthMm > view.widthMm + GEOMETRY_EPSILON_MM) {
      ctx.addIssue({
        code: "custom",
        path: ["printAreas", index],
        message: "Print area exceeds garment view width"
      });
    }

    if (area.yMm + area.heightMm > view.heightMm + GEOMETRY_EPSILON_MM) {
      ctx.addIssue({
        code: "custom",
        path: ["printAreas", index],
        message: "Print area exceeds garment view height"
      });
    }
  });
});

export const GarmentTemplateSchema = z.object({
  id: IdSchema,
  version: z.string().trim().min(1),
  name: z.string().trim().min(1),
  views: z.array(GarmentViewSchema).min(1),

  preview3d: z.object({
    model: AssetSourceSchema,
    format: z.enum(["glb", "gltf"])
  }).strict()
}).strict().superRefine((template, ctx) => {
  const ids = new Set<string>();

  template.views.forEach((view, index) => {
    if (ids.has(view.id)) {
      ctx.addIssue({
        code: "custom",
        path: ["views", index, "id"],
        message: "Duplicate garment view ID"
      });
    }

    ids.add(view.id);
  });
});

export type UvMapping = z.infer<typeof UvMappingSchema>;
export type GarmentTemplate = z.infer<typeof GarmentTemplateSchema>;
export type GarmentView = z.infer<typeof GarmentViewSchema>;
export type PrintArea = z.infer<typeof PrintAreaSchema>;
