import { z } from "zod";
import { IdSchema } from "./common.schema";

export const AssetSourceSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("url"),
    url: z.string().url().refine(
      (value) => /^https?:\/\//i.test(value),
      "Only HTTP and HTTPS URLs are supported"
    )
  }).strict(),

  z.object({
    kind: z.literal("storage"),
    key: z.string().trim().min(1).max(512)
  }).strict()
]);

export const ImageAssetSchema = z.object({
  id: IdSchema,
  type: z.literal("image"),
  source: AssetSourceSchema,
  mimeType: z.enum([
    "image/png",
    "image/jpeg",
    "image/webp",
    "image/svg+xml"
  ]),
  widthPx: z.number().int().positive(),
  heightPx: z.number().int().positive()
}).strict();

export const AssetSchema = z.discriminatedUnion("type", [
  ImageAssetSchema
]);

export type AssetSource = z.infer<typeof AssetSourceSchema>;
export type Asset = z.infer<typeof AssetSchema>;
export type ImageAsset = z.infer<typeof ImageAssetSchema>;
