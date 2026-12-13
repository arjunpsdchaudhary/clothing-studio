import {
  DesignObjectSchema,
  getObjectBoundingBoxMm,
  type DesignDocument,
  type DesignObject,
  type GarmentTemplate,
  type GarmentView,
  type PrintArea
} from "@clothing-studio/design-types";
import type {
  CommandError,
  EditorEngine,
  ObjectUpdatePatch
} from "@clothing-studio/canvas-core";
import { createDesignObjectId } from "../text/createDesignObjectId";
import { placeObjectByRotatedBoundsMm, resolveDropPositionMm } from "./placement";

export type WorkflowActionResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly error: CommandError };

export function workflowError(
  code: CommandError["code"],
  message: string
): WorkflowActionResult {
  return { ok: false, error: { code, message } };
}

/** Resolves the garment view that corresponds to the engine's active view. */
export function getActiveGarmentViewFromTemplate(
  template: GarmentTemplate | undefined,
  activeViewId: string
): GarmentView | undefined {
  return template?.views.find((view) => view.id === activeViewId);
}

/**
 * Chooses the print area for a new object: the print area of the single
 * selected object when it belongs to the active view, otherwise the first print
 * area of the active garment view.
 */
export function resolveTargetPrintArea(
  engine: EditorEngine,
  template: GarmentTemplate | undefined
): PrintArea | undefined {
  const activeViewId = engine.getActiveViewId();
  const garmentView = getActiveGarmentViewFromTemplate(template, activeViewId);

  if (!garmentView) {
    return undefined;
  }

  const selection = engine.getSelection();
  if (selection.length === 1) {
    const selectedId = selection[0];
    const document = engine.getDocument();
    const activeView = document.views.find((view) => view.id === activeViewId);
    const selectedObject = activeView?.objects.find(
      (object) => object.id === selectedId
    );

    if (selectedObject) {
      const selectedArea = garmentView.printAreas.find(
        (area) => area.id === selectedObject.printAreaId
      );
      if (selectedArea) {
        return selectedArea;
      }
    }
  }

  return garmentView.printAreas[0];
}

export function getNextZIndex(
  document: DesignDocument,
  viewId: string
): number {
  const view = document.views.find((candidate) => candidate.id === viewId);
  return (
    view?.objects.reduce(
      (maximum, object) => Math.max(maximum, object.zIndex),
      -1
    ) ?? -1
  ) + 1;
}

/**
 * Adds one object through a single `add_object` command and selects it only
 * after the command succeeds. Returns the new object ID on success.
 */
export function insertDesignObject(
  engine: EditorEngine,
  object: DesignObject
): WorkflowActionResult {
  if (engine.isDisposed()) {
    return workflowError(
      "engine_disposed",
      "Cannot add an object to a disposed EditorEngine"
    );
  }

  const viewId = engine.getActiveViewId();
  const dispatched = engine.dispatch({
    type: "add_object",
    viewId,
    object
  });

  if (!dispatched.ok) {
    return { ok: false, error: dispatched.error };
  }

  const selection = engine.selectObjects([object.id]);
  if (!selection.ok) {
    return { ok: false, error: selection.error };
  }

  return { ok: true };
}

/* -------------------------------------------------------------------------- */
/* Selection helpers                                                          */
/* -------------------------------------------------------------------------- */

export function getActiveViewObjects(
  document: DesignDocument,
  activeViewId: string
): readonly DesignObject[] {
  return (
    document.views.find((view) => view.id === activeViewId)?.objects ?? []
  );
}

export function findObjectsById(
  document: DesignDocument,
  activeViewId: string,
  ids: readonly string[]
): DesignObject[] {
  const wanted = new Set(ids);
  return getActiveViewObjects(document, activeViewId).filter((object) =>
    wanted.has(object.id)
  );
}

export function selectionIncludesVisibleUnlocked(
  objects: readonly DesignObject[]
): boolean {
  return objects.some((object) => object.visible && !object.locked);
}

/* -------------------------------------------------------------------------- */
/* Object property updates                                                    */
/* -------------------------------------------------------------------------- */

/**
 * Updates any set of objects through a single atomic command. A one-object
 * update uses `update_object`; a larger set uses one `batch_update_objects`
 * command, so undo/redo treats the operation as one step.
 */
export function updateObjects(
  engine: EditorEngine,
  updates: readonly { readonly objectId: string; readonly patch: ObjectUpdatePatch }[]
): WorkflowActionResult {
  if (engine.isDisposed()) {
    return workflowError(
      "engine_disposed",
      "Cannot update objects on a disposed EditorEngine"
    );
  }

  const first = updates[0];
  if (!first) {
    return { ok: true };
  }

  if (updates.length === 1) {
    const result = engine.dispatch({
      type: "update_object",
      objectId: first.objectId,
      patch: first.patch
    });
    return result.ok ? { ok: true } : { ok: false, error: result.error };
  }

  const result = engine.dispatch({
    type: "batch_update_objects",
    operations: updates.map((update) => ({
      type: "update_object" as const,
      objectId: update.objectId,
      patch: update.patch
    }))
  });

  return result.ok ? { ok: true } : { ok: false, error: result.error };
}

/**
 * Removes every unlocked object in one undoable step. Group removals are sent
 * as one `batch_apply_operations` command, so undo restores all of them at once.
 */
export function removeObjects(
  engine: EditorEngine,
  objects: readonly DesignObject[]
): WorkflowActionResult {
  const removable = objects.filter((object) => !object.locked);

  if (removable.length === 0) {
    return workflowError(
      "object_locked",
      "Locked objects cannot be removed. Unlock them first."
    );
  }

  if (removable.length === 1) {
    const target = removable[0];
    if (!target) {
      return { ok: true };
    }
    const result = engine.dispatch({
      type: "remove_object",
      objectId: target.id
    });
    return result.ok ? { ok: true } : { ok: false, error: result.error };
  }

  const result = engine.dispatch({
    type: "batch_apply_operations",
    operations: removable.map((object) => ({
      type: "remove_object" as const,
      objectId: object.id
    }))
  });

  return result.ok ? { ok: true } : { ok: false, error: result.error };
}

/* -------------------------------------------------------------------------- */
/* Duplicate                                                                  */
/* -------------------------------------------------------------------------- */

const DUPLICATE_OFFSET_MM = 5;

/**
 * Duplicates the given objects with a small offset. IDs are regenerated and the
 * copies are inserted above the originals in z-order. The operation is a single
 * `batch_update_objects` call when it contains `add_object` operations.
 */
export function duplicateObjects(
  engine: EditorEngine,
  document: DesignDocument,
  objects: readonly DesignObject[],
  options: { readonly createId?: (() => string) | undefined } = {}
): WorkflowActionResult {
  if (engine.isDisposed()) {
    return workflowError(
      "engine_disposed",
      "Cannot duplicate objects on a disposed EditorEngine"
    );
  }

  const source = objects.filter((object) => !object.locked);
  if (source.length === 0) {
    return workflowError(
      "object_locked",
      "Locked objects cannot be duplicated. Unlock them first."
    );
  }

  const createId = options.createId ?? createDesignObjectId;
  const viewId = engine.getActiveViewId();
  let zIndex = getNextZIndex(document, viewId);
  const copies: DesignObject[] = [];

  for (const object of source) {
    const candidate = {
      ...object,
      id: createId(),
      xMm: object.xMm + DUPLICATE_OFFSET_MM,
      yMm: object.yMm + DUPLICATE_OFFSET_MM,
      locked: false,
      zIndex
    };
    zIndex += 1;

    const parsed = DesignObjectSchema.safeParse(candidate);
    if (!parsed.success) {
      return workflowError(
        "invalid_command",
        `Duplicated object "${object.id}" failed validation`
      );
    }

    copies.push(parsed.data);
  }

  // One atomic, undoable step regardless of how many objects are copied.
  const result = engine.dispatch({
    type: "batch_apply_operations",
    operations: copies.map((copy) => ({
      type: "add_object" as const,
      viewId,
      object: copy
    }))
  });

  if (!result.ok) {
    return { ok: false, error: result.error };
  }

  const selection = engine.selectObjects(copies.map((copy) => copy.id));
  if (!selection.ok) {
    return { ok: false, error: selection.error };
  }

  return { ok: true };
}

/* -------------------------------------------------------------------------- */
/* Alignment                                                                  */
/* -------------------------------------------------------------------------- */

export type AlignmentMode =
  | "left"
  | "center-horizontal"
  | "right"
  | "top"
  | "center-vertical"
  | "bottom";

/**
 * Returns per-object translation patches that align a selection inside a
 * reference rectangle. A single selected object is aligned to its print area;
 * two or more objects are aligned to their combined bounding box.
 */
export function computeAlignmentUpdates(
  objects: readonly DesignObject[],
  printAreasById: ReadonlyMap<string, PrintArea>,
  mode: AlignmentMode
): { readonly objectId: string; readonly patch: ObjectUpdatePatch }[] {
  if (objects.length === 0) {
    return [];
  }

  const single = objects.length === 1 ? objects[0] : undefined;

  if (single) {
    const printArea = printAreasById.get(single.printAreaId);
    if (!printArea) {
      return [];
    }

    const box = getObjectBoundingBoxMm(single);
    const targetX =
      mode === "left"
        ? 0 - box.left
        : mode === "right"
          ? printArea.widthMm - box.right
          : mode === "center-horizontal"
            ? (printArea.widthMm - (box.left + box.right)) / 2
            : 0;
    const targetY =
      mode === "top"
        ? 0 - box.top
        : mode === "bottom"
          ? printArea.heightMm - box.bottom
          : mode === "center-vertical"
            ? (printArea.heightMm - (box.top + box.bottom)) / 2
            : 0;

    if (targetX === 0 && targetY === 0) {
      return [];
    }

    return [
      {
        objectId: single.id,
        patch: {
          xMm: single.xMm + targetX,
          yMm: single.yMm + targetY
        }
      }
    ];
  }

  // Align every object to the selection bounds of each print area involved.
  const byPrintArea = new Map<string, DesignObject[]>();
  for (const object of objects) {
    const list = byPrintArea.get(object.printAreaId);
    if (list) {
      list.push(object);
    } else {
      byPrintArea.set(object.printAreaId, [object]);
    }
  }

  const updates: { objectId: string; patch: ObjectUpdatePatch }[] = [];

  for (const [printAreaId, group] of byPrintArea) {
    if (!printAreasById.has(printAreaId)) {
      continue;
    }

    const boxes = group.map((object) => getObjectBoundingBoxMm(object));
    const bounds = boxes.reduce(
      (acc, box) => ({
        left: Math.min(acc.left, box.left),
        top: Math.min(acc.top, box.top),
        right: Math.max(acc.right, box.right),
        bottom: Math.max(acc.bottom, box.bottom)
      }),
      { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity }
    );

    group.forEach((object, index) => {
      const box = boxes[index];
      if (!box) {
        return;
      }

      const deltaX =
        mode === "left"
          ? bounds.left - box.left
          : mode === "right"
            ? bounds.right - box.right
            : mode === "center-horizontal"
              ? (bounds.left + bounds.right) / 2 - (box.left + box.right) / 2
              : 0;
      const deltaY =
        mode === "top"
          ? bounds.top - box.top
          : mode === "bottom"
            ? bounds.bottom - box.bottom
            : mode === "center-vertical"
              ? (bounds.top + bounds.bottom) / 2 - (box.top + box.bottom) / 2
              : 0;

      if (deltaX === 0 && deltaY === 0) {
        return;
      }

      updates.push({
        objectId: object.id,
        patch: { xMm: object.xMm + deltaX, yMm: object.yMm + deltaY }
      });
    });
  }

  return updates;
}

/* -------------------------------------------------------------------------- */
/* Layer ordering                                                             */
/* -------------------------------------------------------------------------- */

export interface LayerEntry {
  readonly object: DesignObject;
  /** Visual stacking position: 0 is the bottom-most object. */
  readonly order: number;
}

/**
 * Returns the active view's objects sorted for display in a layers panel
 * (top-most first), matching how professional editors present stacking.
 */
export function getLayerEntries(
  document: DesignDocument,
  activeViewId: string
): LayerEntry[] {
  const objects = getActiveViewObjects(document, activeViewId);

  const indexed = objects.map((object, sourceIndex) => ({
    object,
    sourceIndex
  }));

  indexed.sort((a, b) => {
    if (a.object.zIndex !== b.object.zIndex) {
      return a.object.zIndex - b.object.zIndex;
    }
    return a.sourceIndex - b.sourceIndex;
  });

  return indexed
    .map((entry, order) => ({ object: entry.object, order }))
    .reverse();
}

/**
 * Computes the target stacking index (0 = bottom) for an object moved one step
 * up or down as seen in a layers list. Returns `undefined` when the object is
 * already at the top or bottom of the stack.
 */
export function getReorderTargetIndex(
  entries: readonly LayerEntry[],
  objectId: string,
  direction: "up" | "down"
): number | undefined {
  // Layers are displayed top-most first; stacking index counts from the bottom.
  const displayIndex = entries.findIndex((entry) => entry.object.id === objectId);
  if (displayIndex === -1) {
    return undefined;
  }

  const targetDisplayIndex = direction === "up" ? displayIndex - 1 : displayIndex + 1;
  if (targetDisplayIndex < 0 || targetDisplayIndex >= entries.length) {
    return undefined;
  }

  return entries.length - 1 - targetDisplayIndex;
}

/**
 * Builds the update patches needed to reorder one object to a new stacking
 * index (0 = bottom). Returns an empty list when the move is a no-op.
 */
export function computeReorderUpdates(
  entries: readonly LayerEntry[],
  objectId: string,
  targetIndex: number
): { readonly objectId: string; readonly patch: ObjectUpdatePatch }[] {
  const bottomUp = [...entries].sort((a, b) => a.order - b.order);
  const ids = bottomUp.map((entry) => entry.object.id);
  const from = ids.indexOf(objectId);

  if (from === -1) {
    return [];
  }

  const clamped = Math.max(0, Math.min(ids.length - 1, targetIndex));
  if (clamped === from) {
    return [];
  }

  const next = [...ids];
  next.splice(from, 1);
  next.splice(clamped, 0, objectId);

  const updates: { objectId: string; patch: ObjectUpdatePatch }[] = [];
  next.forEach((id, index) => {
    if (ids[index] !== id) {
      updates.push({ objectId: id, patch: { zIndex: index } });
    }
  });

  return updates;
}

export function createLayerIdFactory(): () => string {
  return createDesignObjectId;
}

/* -------------------------------------------------------------------------- */
/* Library insertion                                                          */
/* -------------------------------------------------------------------------- */

/** Result of inserting a saved library element onto the artboard. */
export type InsertLibraryObjectResult =
  | { readonly ok: true; readonly object: DesignObject }
  | { readonly ok: false; readonly error: CommandError };

/**
 * Inserts a copy of a saved library object into the active view.
 *
 * The saved object is treated as a template: every style, geometry and content
 * property is preserved verbatim, while the parts that must not be shared with
 * the library entry are regenerated:
 *
 * - a fresh object ID, so later edits never touch the library copy;
 * - a z-index above all existing artwork, so the insert is immediately visible;
 * - a position inside the target print area, clamped without resizing.
 *
 * Image objects keep their `assetId` and are only inserted when the referenced
 * asset still exists in the document, because a dangling reference would fail
 * document validation.
 *
 * The object is created through the normal `add_object` command, so insertion
 * is one undoable step and shares the engine's validation and history.
 */
export function insertLibraryObject(
  engine: EditorEngine,
  document: DesignDocument,
  saved: DesignObject,
  printArea: PrintArea,
  options: { readonly createId?: (() => string) | undefined } = {}
): InsertLibraryObjectResult {
  if (engine.isDisposed()) {
    return {
      ok: false,
      error: {
        code: "engine_disposed",
        message: "Cannot insert a library element on a disposed EditorEngine"
      }
    };
  }

  const viewId = engine.getActiveViewId();
  const createId = options.createId ?? createDesignObjectId;

  // Reject a missing asset reference up front so the failure has a clear
  // message instead of surfacing as a generic invalid-document error.
  if (saved.type === "image") {
    const assetExists = document.assets.some((asset) => asset.id === saved.assetId);
    if (!assetExists) {
      return {
        ok: false,
        error: {
          code: "invalid_command",
          message: `Image "${saved.assetId}" is not available in this design, so the element cannot be inserted.`
        }
      };
    }
  }

  const positioned: DesignObject = {
    ...structuredClone(saved),
    id: createId(),
    printAreaId: printArea.id,
    zIndex: getNextZIndex(document, viewId),
    // A saved element is always inserted unlocked so it can be edited straight
    // away; lock state is a working-state flag, not part of the artwork.
    locked: false
  };

  // Start from the centre of the printable rect, then move so the object's
  // *rotated* bounding box is inside it. Rotation is preserved; only position
  // changes.
  const centred = resolveDropPositionMm(
    {
      xMm: printArea.widthMm / 2,
      yMm: printArea.heightMm / 2
    },
    positioned,
    printArea
  );

  const placement = placeObjectByRotatedBoundsMm(
    { ...positioned, xMm: centred.xMm, yMm: centred.yMm },
    printArea
  );

  if (!placement.ok) {
    // The rotated footprint cannot fit without resizing, and resizing would
    // change the saved design. Report it instead of clamping and pretending.
    return {
      ok: false,
      error: {
        // Placement, not document validation, refused this insert: the rotated
        // footprint cannot fit the printable area without resizing.
        code: "invalid_command",
        message:
          `This element is ${Math.round(placement.requiredWidthMm)} × ` +
          `${Math.round(placement.requiredHeightMm)} mm once rotated, but the ` +
          `printable area is ${Math.round(placement.availableWidthMm)} × ` +
          `${Math.round(placement.availableHeightMm)} mm. It was not inserted ` +
          `because it cannot fit without being resized.`
      }
    };
  }

  const candidate: DesignObject = {
    ...positioned,
    xMm: placement.xMm,
    yMm: placement.yMm
  };

  const parsed = DesignObjectSchema.safeParse(candidate);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "invalid_command",
        message: `Saved element "${saved.id}" is not valid for this print area and was not inserted.`
      }
    };
  }

  const inserted = insertDesignObject(engine, parsed.data);
  if (!inserted.ok) {
    return { ok: false, error: inserted.error };
  }

  return { ok: true, object: parsed.data };
}
