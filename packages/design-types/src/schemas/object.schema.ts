import { z } from "zod";
import {
  IdSchema,
  MillimetersSchema,
  NonNegativeMillimetersSchema,
  PositiveMillimetersSchema,
  ColorSchema,
  OpacitySchema
} from "./common.schema";

// Object coordinates are local to the top-left corner of their print area.
const ObjectBaseSchema = z.object({
  id: IdSchema,
  printAreaId: IdSchema,

  xMm: MillimetersSchema,
  yMm: MillimetersSchema,
  widthMm: PositiveMillimetersSchema,
  heightMm: PositiveMillimetersSchema,

  rotationDegrees: z.number().finite().default(0),
  opacity: OpacitySchema.default(1),
  visible: z.boolean().default(true),
  locked: z.boolean().default(false),
  zIndex: z.number().int().default(0),

  /**
   * Optional user-facing layer name. Omitted objects fall back to a label
   * derived from their type and content, so existing documents stay valid.
   */
  name: z.string().trim().min(1).max(80).optional()
});

export const TextObjectSchema = ObjectBaseSchema.extend({
  type: z.literal("text"),
  content: z.string().max(10000),
  fontFamily: z.string().trim().min(1).max(128),
  fontSizeMm: PositiveMillimetersSchema,
  color: ColorSchema,
  textAlign: z.enum(["left", "center", "right"]).default("left"),
  bold: z.boolean().default(false),
  italic: z.boolean().default(false)
}).strict();

export const ImageObjectSchema = ObjectBaseSchema.extend({
  type: z.literal("image"),
  assetId: IdSchema,
  fit: z.enum(["contain", "cover", "stretch"]).default("contain")
}).strict();

export const ShapeObjectSchema = ObjectBaseSchema.extend({
  type: z.literal("shape"),
  shape: z.enum(["rectangle", "ellipse"]),
  fill: ColorSchema,
  stroke: ColorSchema.optional(),
  strokeWidthMm: NonNegativeMillimetersSchema.default(0)
}).strict();

export const DesignObjectSchema = z.discriminatedUnion("type", [
  TextObjectSchema,
  ImageObjectSchema,
  ShapeObjectSchema
]);

export type DesignObject = z.infer<typeof DesignObjectSchema>;
export type TextObject = z.infer<typeof TextObjectSchema>;
export type ImageObject = z.infer<typeof ImageObjectSchema>;
export type ShapeObject = z.infer<typeof ShapeObjectSchema>;
