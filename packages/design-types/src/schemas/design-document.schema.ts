import { z } from "zod";
import { IdSchema } from "./common.schema";
import { AssetSchema } from "./asset.schema";
import { DesignObjectSchema } from "./object.schema";

/**
 * Current canonical DesignDocument schema version.
 *
 * Version history:
 * - v1: initial canonical format.
 * - v2: design objects gained an optional, human-readable `name`. Strict object
 *   validation means a v1 reader rejects that field, so the addition needed a
 *   real version bump and a deterministic v1 -> v2 migration rather than a
 *   silent in-place extension of v1.
 */
export const DESIGN_DOCUMENT_SCHEMA_VERSION = 2 as const;

export const SUPPORTED_DESIGN_DOCUMENT_SCHEMA_VERSIONS = [
  1,
  DESIGN_DOCUMENT_SCHEMA_VERSION
] as const;

export type DesignDocumentSchemaVersion =
  (typeof SUPPORTED_DESIGN_DOCUMENT_SCHEMA_VERSIONS)[number];

export const DesignDocumentSchema = z.object({
  schemaVersion: z.literal(DESIGN_DOCUMENT_SCHEMA_VERSION),

  id: IdSchema,

  metadata: z.object({
    name: z.string().trim().min(1).max(256),
    createdAt: z.iso.datetime({ offset: true }),
    updatedAt: z.iso.datetime({ offset: true })
  }).strict(),

  garment: z.object({
    templateId: IdSchema,
    templateVersion: z.string().trim().min(1),
    variantId: IdSchema.optional()
  }).strict(),

  assets: z.array(AssetSchema),

  views: z.array(z.object({
    id: IdSchema,
    objects: z.array(DesignObjectSchema)
  }).strict()).min(1)
}).strict().superRefine((document, ctx) => {
  const assetsById = new Map<string, (typeof document.assets)[number]>();
  const viewIds = new Set<string>();
  const objectIds = new Set<string>();

  document.assets.forEach((asset, index) => {
    if (assetsById.has(asset.id)) {
      ctx.addIssue({
        code: "custom",
        path: ["assets", index, "id"],
        message: "Duplicate asset ID"
      });
    }

    assetsById.set(asset.id, asset);
  });

  document.views.forEach((view, viewIndex) => {
    if (viewIds.has(view.id)) {
      ctx.addIssue({
        code: "custom",
        path: ["views", viewIndex, "id"],
        message: "Duplicate view ID"
      });
    }

    viewIds.add(view.id);

    view.objects.forEach((object, objectIndex) => {
      if (objectIds.has(object.id)) {
        ctx.addIssue({
          code: "custom",
          path: ["views", viewIndex, "objects", objectIndex, "id"],
          message: "Duplicate design object ID"
        });
      }

      objectIds.add(object.id);

      if (object.type === "image") {
        const asset = assetsById.get(object.assetId);

        if (!asset || asset.type !== "image") {
          ctx.addIssue({
            code: "custom",
            path: ["views", viewIndex, "objects", objectIndex, "assetId"],
            message: "Image object references an unknown asset"
          });
        }
      }
    });
  });

  const createdAtMs = Date.parse(document.metadata.createdAt);
  const updatedAtMs = Date.parse(document.metadata.updatedAt);

  if (!Number.isFinite(createdAtMs) || !Number.isFinite(updatedAtMs)) {
    ctx.addIssue({
      code: "custom",
      path: ["metadata", !Number.isFinite(updatedAtMs) ? "updatedAt" : "createdAt"],
      message: "Timestamp could not be parsed as a valid date"
    });
  } else if (updatedAtMs < createdAtMs) {
    ctx.addIssue({
      code: "custom",
      path: ["metadata", "updatedAt"],
      message: "updatedAt cannot be earlier than createdAt"
    });
  }
});

export type DesignDocument = z.infer<typeof DesignDocumentSchema>;
export type DesignDocumentInput = z.input<typeof DesignDocumentSchema>;
