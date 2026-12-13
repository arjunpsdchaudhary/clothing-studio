import { z } from "zod";
import {
  AssetSchema,
  ColorSchema,
  DesignDocumentSchema,
  DesignObjectSchema,
  IdSchema,
  MillimetersSchema,
  NonNegativeMillimetersSchema,
  OpacitySchema,
  PositiveMillimetersSchema,
  type DesignDocument,
  type DesignObject
} from "@clothing-studio/design-types";
import { clonePlainValue } from "./utils/clone";

export const ObjectUpdatePatchSchema = z.object({
  printAreaId: IdSchema.optional(),
  xMm: MillimetersSchema.optional(),
  yMm: MillimetersSchema.optional(),
  widthMm: PositiveMillimetersSchema.optional(),
  heightMm: PositiveMillimetersSchema.optional(),
  rotationDegrees: z.number().finite().optional(),
  opacity: OpacitySchema.optional(),
  visible: z.boolean().optional(),
  locked: z.boolean().optional(),
  zIndex: z.number().int().optional(),
  /** User-facing layer name; `null` clears it back to the derived label. */
  name: z.string().trim().min(1).max(80).nullable().optional(),

  // Text properties
  content: z.string().max(10000).optional(),
  fontFamily: z.string().trim().min(1).max(128).optional(),
  fontSizeMm: PositiveMillimetersSchema.optional(),
  color: ColorSchema.optional(),
  textAlign: z.enum(["left", "center", "right"]).optional(),
  bold: z.boolean().optional(),
  italic: z.boolean().optional(),

  // Image properties
  assetId: IdSchema.optional(),
  fit: z.enum(["contain", "cover", "stretch"]).optional(),

  // Shape properties (`null` removes stroke in JSON-serializable patches)
  shape: z.enum(["rectangle", "ellipse"]).optional(),
  fill: ColorSchema.optional(),
  stroke: ColorSchema.nullable().optional(),
  strokeWidthMm: NonNegativeMillimetersSchema.optional()
}).strict().refine(
  (patch) => Object.values(patch).some((value) => value !== undefined),
  "Update patch must specify at least one property"
);

export type ObjectUpdatePatch = z.infer<typeof ObjectUpdatePatchSchema>;

export const AddObjectCommandSchema = z.object({
  type: z.literal("add_object"),
  viewId: IdSchema,
  object: DesignObjectSchema,
  index: z.number().int().min(0).optional()
}).strict();

export const UpdateObjectCommandSchema = z.object({
  type: z.literal("update_object"),
  objectId: IdSchema,
  patch: ObjectUpdatePatchSchema
}).strict();

export const RemoveObjectCommandSchema = z.object({
  type: z.literal("remove_object"),
  objectId: IdSchema
}).strict();

export const MoveObjectCommandSchema = z.object({
  type: z.literal("move_object"),
  objectId: IdSchema,
  xMm: MillimetersSchema,
  yMm: MillimetersSchema,
  printAreaId: IdSchema.optional()
}).strict();

export const ResizeObjectCommandSchema = z.object({
  type: z.literal("resize_object"),
  objectId: IdSchema,
  widthMm: PositiveMillimetersSchema,
  heightMm: PositiveMillimetersSchema,
  xMm: MillimetersSchema.optional(),
  yMm: MillimetersSchema.optional()
}).strict();

export const RotateObjectCommandSchema = z.object({
  type: z.literal("rotate_object"),
  objectId: IdSchema,
  rotationDegrees: z.number().finite(),
  xMm: MillimetersSchema.optional(),
  yMm: MillimetersSchema.optional()
}).strict();

/**
 * Applies several single-object commands as one atomic operation.
 * Existing per-object schemas are reused so validation rules cannot drift.
 * Operations are document-level only (geometry and validated object property
 * updates); no UI, Konva, DOM or viewport concepts enter `canvas-core`.
 */
export const BatchUpdateObjectsCommandSchema = z.object({
  type: z.literal("batch_update_objects"),
  operations: z
    .array(
      z.discriminatedUnion("type", [
        MoveObjectCommandSchema,
        ResizeObjectCommandSchema,
        RotateObjectCommandSchema,
        UpdateObjectCommandSchema
      ])
    )
    .min(1)
}).strict();

export const ReorderObjectCommandSchema = z.object({
  type: z.literal("reorder_object"),
  objectId: IdSchema,
  zIndex: z.number().int().optional(),
  targetIndex: z.number().int().min(0).optional()
}).strict().refine(
  (cmd) => cmd.zIndex !== undefined || cmd.targetIndex !== undefined,
  "Reorder command must specify zIndex or targetIndex"
);

/**
 * Applies a sequence of ordinary document operations as one atomic, undoable
 * step. Used for group actions (duplicate, delete, reorder several objects)
 * that a single command cannot express.
 *
 * Every nested operation is validated by reusing the single-command rule set,
 * so locking, cross-reference and schema rules cannot drift. The engine
 * document is only replaced when the whole sequence succeeds.
 */
export const BatchApplyOperationsCommandSchema = z.object({
  type: z.literal("batch_apply_operations"),
  operations: z
    .array(
      z.discriminatedUnion("type", [
        AddObjectCommandSchema,
        UpdateObjectCommandSchema,
        RemoveObjectCommandSchema,
        MoveObjectCommandSchema,
        ResizeObjectCommandSchema,
        RotateObjectCommandSchema,
        ReorderObjectCommandSchema
      ])
    )
    .min(1)
}).strict();

export const RenameDocumentCommandSchema = z.object({
  type: z.literal("rename_document"),
  name: z.string().trim().min(1).max(256)
}).strict();

export const AddAssetCommandSchema = z.object({
  type: z.literal("add_asset"),
  asset: AssetSchema
}).strict();

export const RemoveAssetCommandSchema = z.object({
  type: z.literal("remove_asset"),
  assetId: IdSchema
}).strict();

export const AddViewCommandSchema = z.object({
  type: z.literal("add_view"),
  view: z.object({
    id: IdSchema,
    objects: z.array(DesignObjectSchema).default([])
  }).strict()
}).strict();

export const RemoveViewCommandSchema = z.object({
  type: z.literal("remove_view"),
  viewId: IdSchema
}).strict();

export const EditorCommandSchema = z.discriminatedUnion("type", [
  AddObjectCommandSchema,
  UpdateObjectCommandSchema,
  RemoveObjectCommandSchema,
  MoveObjectCommandSchema,
  ResizeObjectCommandSchema,
  RotateObjectCommandSchema,
  BatchUpdateObjectsCommandSchema,
  BatchApplyOperationsCommandSchema,
  ReorderObjectCommandSchema,
  AddAssetCommandSchema,
  RemoveAssetCommandSchema,
  AddViewCommandSchema,
  RemoveViewCommandSchema,
  RenameDocumentCommandSchema
]);

export type AddObjectCommand = z.input<typeof AddObjectCommandSchema>;
export type UpdateObjectCommand = z.input<typeof UpdateObjectCommandSchema>;
export type RemoveObjectCommand = z.input<typeof RemoveObjectCommandSchema>;
export type MoveObjectCommand = z.input<typeof MoveObjectCommandSchema>;
export type ResizeObjectCommand = z.input<typeof ResizeObjectCommandSchema>;
export type RotateObjectCommand = z.input<typeof RotateObjectCommandSchema>;
export type BatchUpdateObjectsCommand = z.input<typeof BatchUpdateObjectsCommandSchema>;
export type BatchApplyOperationsCommand = z.input<typeof BatchApplyOperationsCommandSchema>;
export type ReorderObjectCommand = z.input<typeof ReorderObjectCommandSchema>;
export type AddAssetCommand = z.input<typeof AddAssetCommandSchema>;
export type RemoveAssetCommand = z.input<typeof RemoveAssetCommandSchema>;
export type AddViewCommand = z.input<typeof AddViewCommandSchema>;
export type RemoveViewCommand = z.input<typeof RemoveViewCommandSchema>;
export type RenameDocumentCommand = z.input<typeof RenameDocumentCommandSchema>;

export type EditorCommand = z.input<typeof EditorCommandSchema>;
export type ParsedEditorCommand = z.infer<typeof EditorCommandSchema>;

export type CommandErrorCode =
  | "invalid_command"
  | "invalid_document"
  | "garment_validation_failed"
  | "view_not_found"
  | "object_not_found"
  | "object_locked"
  | "asset_not_found"
  | "asset_in_use"
  | "cannot_remove_last_view"
  | "nothing_to_undo"
  | "nothing_to_redo"
  | "engine_disposed";

export interface CommandIssue {
  readonly code: string;
  readonly message: string;
  readonly path: readonly (string | number)[];
}

export interface CommandError {
  readonly code: CommandErrorCode;
  readonly message: string;
  readonly issues?: readonly CommandIssue[];
}

export type ApplyCommandResult =
  | { readonly ok: true; readonly document: DesignDocument }
  | { readonly ok: false; readonly error: CommandError };

function toCommandIssues(
  issues: readonly { message: string; path: PropertyKey[] }[],
  code: string
): CommandIssue[] {
  return issues.map((issue) => ({
    code,
    message: issue.message,
    path: issue.path.map((part) =>
      typeof part === "symbol" ? String(part) : part
    )
  }));
}

interface LocatedObject {
  readonly viewIndex: number;
  readonly objectIndex: number;
  readonly object: DesignObject;
}

function findObjectById(
  document: DesignDocument,
  objectId: string
): LocatedObject | undefined {
  for (let viewIndex = 0; viewIndex < document.views.length; viewIndex += 1) {
    const view = document.views[viewIndex];
    if (!view) {
      continue;
    }

    for (let objectIndex = 0; objectIndex < view.objects.length; objectIndex += 1) {
      const object = view.objects[objectIndex];
      if (object && object.id === objectId) {
        return { viewIndex, objectIndex, object };
      }
    }
  }

  return undefined;
}

function isUnlockOnlyPatch(patch: ObjectUpdatePatch): boolean {
  const definedEntries = Object.entries(patch).filter(
    ([, value]) => value !== undefined
  );

  return (
    definedEntries.length === 1 &&
    definedEntries[0]?.[0] === "locked" &&
    definedEntries[0]?.[1] === false
  );
}

function fail(
  code: CommandErrorCode,
  message: string,
  issues?: readonly CommandIssue[]
): ApplyCommandResult {
  return issues
    ? { ok: false, error: { code, message, issues } }
    : { ok: false, error: { code, message } };
}

/**
 * Validates an unknown command payload and deterministically applies it to a
 * cloned `DesignDocument`, re-validating the resulting document contract.
 * Never mutates the input `document` or `commandInput`.
 */
export function applyCommandToDocument(
  document: DesignDocument,
  commandInput: unknown
): ApplyCommandResult {
  const commandResult = EditorCommandSchema.safeParse(commandInput);

  if (!commandResult.success) {
    return fail(
      "invalid_command",
      "Command payload failed validation",
      toCommandIssues(commandResult.error.issues, "invalid_command")
    );
  }

  const documentResult = DesignDocumentSchema.safeParse(document);

  if (!documentResult.success) {
    return fail(
      "invalid_document",
      "Input DesignDocument failed validation",
      toCommandIssues(documentResult.error.issues, "invalid_document")
    );
  }

  const command = commandResult.data;
  const nextDocument = clonePlainValue(documentResult.data);

  switch (command.type) {
    case "add_object": {
      const targetView = nextDocument.views.find(
        (view) => view.id === command.viewId
      );

      if (!targetView) {
        return fail("view_not_found", `Unknown view "${command.viewId}"`);
      }

      const insertIndex = command.index ?? targetView.objects.length;
      if (insertIndex > targetView.objects.length) {
        return fail(
          "invalid_command",
          `Insertion index ${insertIndex} exceeds view object count ${targetView.objects.length}`
        );
      }

      targetView.objects.splice(insertIndex, 0, clonePlainValue(command.object));
      break;
    }

    case "update_object": {
      const located = findObjectById(nextDocument, command.objectId);
      if (!located) {
        return fail(
          "object_not_found",
          `Unknown object "${command.objectId}"`
        );
      }

      if (located.object.locked && !isUnlockOnlyPatch(command.patch)) {
        return fail(
          "object_locked",
          `Object "${command.objectId}" is locked and cannot be modified`
        );
      }

      const merged: Record<string, unknown> = clonePlainValue(located.object);

      for (const [key, value] of Object.entries(command.patch)) {
        if (value === undefined) {
          continue;
        }

        if (key === "stroke" && value === null) {
          if (located.object.type !== "shape") {
            return fail(
              "invalid_command",
              `Update patch property "stroke" is only supported on shape objects, not "${located.object.type}"`
            );
          }

          delete merged.stroke;
          continue;
        }

        // `null` clears an optional layer name back to the derived label.
        if (key === "name" && value === null) {
          delete merged.name;
          continue;
        }

        merged[key] = value;
      }

      const parsedObject = DesignObjectSchema.safeParse(merged);
      if (!parsedObject.success) {
        return fail(
          "invalid_command",
          `Update patch is invalid for "${located.object.type}" object "${command.objectId}"`,
          toCommandIssues(parsedObject.error.issues, "invalid_command")
        );
      }

      const view = nextDocument.views[located.viewIndex];
      if (view) {
        view.objects[located.objectIndex] = parsedObject.data;
      }
      break;
    }

    case "remove_object": {
      const located = findObjectById(nextDocument, command.objectId);
      if (!located) {
        return fail(
          "object_not_found",
          `Unknown object "${command.objectId}"`
        );
      }

      if (located.object.locked) {
        return fail(
          "object_locked",
          `Object "${command.objectId}" is locked and cannot be removed`
        );
      }

      const view = nextDocument.views[located.viewIndex];
      if (view) {
        view.objects.splice(located.objectIndex, 1);
      }
      break;
    }

    case "move_object": {
      const located = findObjectById(nextDocument, command.objectId);
      if (!located) {
        return fail(
          "object_not_found",
          `Unknown object "${command.objectId}"`
        );
      }

      if (located.object.locked) {
        return fail(
          "object_locked",
          `Object "${command.objectId}" is locked and cannot be moved`
        );
      }

      located.object.xMm = command.xMm;
      located.object.yMm = command.yMm;
      if (command.printAreaId !== undefined) {
        located.object.printAreaId = command.printAreaId;
      }
      break;
    }

    case "resize_object": {
      const located = findObjectById(nextDocument, command.objectId);
      if (!located) {
        return fail(
          "object_not_found",
          `Unknown object "${command.objectId}"`
        );
      }

      if (located.object.locked) {
        return fail(
          "object_locked",
          `Object "${command.objectId}" is locked and cannot be resized`
        );
      }

      located.object.widthMm = command.widthMm;
      located.object.heightMm = command.heightMm;
      if (command.xMm !== undefined) {
        located.object.xMm = command.xMm;
      }
      if (command.yMm !== undefined) {
        located.object.yMm = command.yMm;
      }
      break;
    }

    case "rotate_object": {
      const located = findObjectById(nextDocument, command.objectId);
      if (!located) {
        return fail(
          "object_not_found",
          `Unknown object "${command.objectId}"`
        );
      }

      if (located.object.locked) {
        return fail(
          "object_locked",
          `Object "${command.objectId}" is locked and cannot be rotated`
        );
      }

      located.object.rotationDegrees = command.rotationDegrees;
      if (command.xMm !== undefined) {
        located.object.xMm = command.xMm;
      }
      if (command.yMm !== undefined) {
        located.object.yMm = command.yMm;
      }
      break;
    }

    case "reorder_object": {
      const located = findObjectById(nextDocument, command.objectId);
      if (!located) {
        return fail(
          "object_not_found",
          `Unknown object "${command.objectId}"`
        );
      }

      if (located.object.locked) {
        return fail(
          "object_locked",
          `Object "${command.objectId}" is locked and cannot be reordered`
        );
      }

      const view = nextDocument.views[located.viewIndex];
      if (!view) {
        return fail("view_not_found", "Object view could not be resolved");
      }

      if (command.zIndex !== undefined) {
        located.object.zIndex = command.zIndex;
      }

      if (command.targetIndex !== undefined) {
        if (command.targetIndex >= view.objects.length) {
          return fail(
            "invalid_command",
            `Target index ${command.targetIndex} is out of range for ${view.objects.length} objects`
          );
        }

        const [moved] = view.objects.splice(located.objectIndex, 1);
        if (moved) {
          view.objects.splice(command.targetIndex, 0, moved);
        }
      }
      break;
    }

    case "batch_update_objects": {
      const seen = new Set<string>();

      for (const operation of command.operations) {
        if (seen.has(operation.objectId)) {
          return fail(
            "invalid_command",
            `Duplicate object ID "${operation.objectId}" in batch`
          );
        }
        seen.add(operation.objectId);
      }

      // Reuse the single-command path so every object rule (locking,
      // validation, finite values) stays identical. Each call works on a
      // clone; the engine document is never touched until the whole batch
      // succeeds, so a failed operation cannot leave partial changes.
      let workingDocument: DesignDocument = documentResult.data;

      for (const operation of command.operations) {
        const applied = applyCommandToDocument(workingDocument, operation);
        if (!applied.ok) {
          return applied;
        }
        workingDocument = applied.document;
      }

      const validatedBatch = DesignDocumentSchema.safeParse(workingDocument);
      if (!validatedBatch.success) {
        return fail(
          "invalid_document",
          "Batch produced an invalid DesignDocument",
          toCommandIssues(validatedBatch.error.issues, "invalid_document")
        );
      }

      return { ok: true, document: validatedBatch.data };
    }

    case "batch_apply_operations": {
      // Apply each nested operation to a working copy using the same
      // single-command rules. Nothing is committed until every operation has
      // succeeded, so a failure cannot leave a partially applied group action.
      let workingDocument: DesignDocument = documentResult.data;

      for (const operation of command.operations) {
        const applied = applyCommandToDocument(workingDocument, operation);
        if (!applied.ok) {
          return applied;
        }
        workingDocument = applied.document;
      }

      const validatedBatch = DesignDocumentSchema.safeParse(workingDocument);
      if (!validatedBatch.success) {
        return fail(
          "invalid_document",
          "Batched operations produced an invalid DesignDocument",
          toCommandIssues(validatedBatch.error.issues, "invalid_document")
        );
      }

      return { ok: true, document: validatedBatch.data };
    }

    case "add_asset": {
      nextDocument.assets.push(clonePlainValue(command.asset));
      break;
    }

    case "remove_asset": {
      const assetIndex = nextDocument.assets.findIndex(
        (asset) => asset.id === command.assetId
      );

      if (assetIndex === -1) {
        return fail("asset_not_found", `Unknown asset "${command.assetId}"`);
      }

      const referencingObject = nextDocument.views
        .flatMap((view) => view.objects)
        .find(
          (object) =>
            object.type === "image" && object.assetId === command.assetId
        );

      if (referencingObject) {
        return fail(
          "asset_in_use",
          `Asset "${command.assetId}" is still referenced by object "${referencingObject.id}"`
        );
      }

      nextDocument.assets.splice(assetIndex, 1);
      break;
    }

    case "rename_document": {
      nextDocument.metadata.name = command.name;
      break;
    }

    case "add_view": {
      nextDocument.views.push(clonePlainValue(command.view));
      break;
    }

    case "remove_view": {
      const viewIndex = nextDocument.views.findIndex(
        (view) => view.id === command.viewId
      );

      if (viewIndex === -1) {
        return fail("view_not_found", `Unknown view "${command.viewId}"`);
      }

      if (nextDocument.views.length <= 1) {
        return fail(
          "cannot_remove_last_view",
          "Cannot remove the only remaining view in a DesignDocument"
        );
      }

      const targetView = nextDocument.views[viewIndex];
      const lockedObject = targetView?.objects.find((object) => object.locked);
      if (lockedObject) {
        return fail(
          "object_locked",
          `View "${command.viewId}" contains locked object "${lockedObject.id}"`
        );
      }

      nextDocument.views.splice(viewIndex, 1);
      break;
    }
  }

  const validated = DesignDocumentSchema.safeParse(nextDocument);
  if (!validated.success) {
    return fail(
      "invalid_document",
      "Command produced an invalid DesignDocument",
      toCommandIssues(validated.error.issues, "invalid_document")
    );
  }

  return { ok: true, document: validated.data };
}
