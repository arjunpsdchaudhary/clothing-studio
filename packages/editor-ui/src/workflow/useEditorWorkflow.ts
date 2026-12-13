import { useCallback, useMemo, useRef, useState } from "react";
import type {
  CommandError,
  EditorEngine,
  ObjectUpdatePatch
} from "@clothing-studio/canvas-core";
import type { DesignObject, PrintArea } from "@clothing-studio/design-types";
import { createDesignObjectId } from "../text/createDesignObjectId";
import {
  computeAlignmentUpdates,
  duplicateObjects,
  findObjectsById,
  getActiveViewObjects,
  getNextZIndex,
  insertDesignObject,
  removeObjects,
  resolveTargetPrintArea,
  updateObjects,
  insertLibraryObject as insertLibraryObjectAction,
  type AlignmentMode
} from "./objectActions";
import { SHAPE_PRESETS, createShapeObject } from "./createShapeObject";
import { createPresetTextObject } from "./textPresets";
import { resolveDropPositionMm, type PlacementMm } from "./placement";

export interface EditorWorkflowOptions {
  readonly engine: EditorEngine;
  readonly onCommandError?: ((error: CommandError) => void) | undefined;
  readonly createObjectId?: (() => string) | undefined;
}

export interface DragPayload {
  readonly kind: "shape" | "text";
  /** Shape preset index; unused for text drags. */
  readonly presetIndex: number;
  /** Text preset ID; unused for shape drags. */
  readonly presetId: string;
  readonly label: string;
}

export interface DropTarget {
  readonly printAreaId: string;
  readonly xMm: number;
  readonly yMm: number;
}

/**
 * Shared command layer for every panel, toolbar action and drag-drop gesture.
 *
 * All document changes go through engine commands; this hook never mutates the
 * canonical document. It centralises selection, z-order, alignment, duplication
 * and deletion so panels only express intent.
 */
export function useEditorWorkflow({
  engine,
  onCommandError,
  createObjectId
}: EditorWorkflowOptions) {
  const createId = createObjectId ?? createDesignObjectId;
  const [dragPayload, setDragPayload] = useState<DragPayload | undefined>(undefined);
  const dragPayloadRef = useRef<DragPayload | undefined>(undefined);

  const report = useCallback(
    (error: CommandError): void => {
      onCommandError?.(error);
    },
    [onCommandError]
  );

  const template = useMemo(() => engine.getGarmentTemplate(), [engine]);

  const getPrintAreas = useCallback((): readonly PrintArea[] => {
    const activeViewId = engine.getActiveViewId();
    return (
      template?.views.find((view) => view.id === activeViewId)?.printAreas ?? []
    );
  }, [engine, template]);

  const getPrintArea = useCallback(
    (printAreaId: string): PrintArea | undefined =>
      getPrintAreas().find((area) => area.id === printAreaId),
    [getPrintAreas]
  );

  const canInsert = !engine.isDisposed() && getPrintAreas().length > 0;

  const describeShapePreset = useCallback((presetIndex: number): string => {
    return SHAPE_PRESETS[presetIndex]?.label ?? "Element";
  }, []);

  const beginShapeDrag = useCallback(
    (presetIndex: number, label: string): void => {
      const payload: DragPayload = {
        kind: "shape",
        presetIndex,
        presetId: "",
        label
      };
      dragPayloadRef.current = payload;
      setDragPayload(payload);
    },
    []
  );

  const beginTextDrag = useCallback((presetId: string, label: string): void => {
    const payload: DragPayload = {
      kind: "text",
      presetIndex: -1,
      presetId,
      label
    };
    dragPayloadRef.current = payload;
    setDragPayload(payload);
  }, []);

  const cancelDrag = useCallback((): void => {
    dragPayloadRef.current = undefined;
    setDragPayload(undefined);
  }, []);

  /** Inserts a shape preset centred in the target print area. */
  const addShape = useCallback(
    (presetIndex: number, target?: DropTarget): boolean => {
      if (!canInsert) {
        report({
          code: "invalid_command",
          message: "The active garment view has no print area to place artwork in."
        });
        return false;
      }

      const document = engine.getDocument();
      const viewId = engine.getActiveViewId();
      const preset = SHAPE_PRESETS[presetIndex];
      const printArea = target
        ? getPrintArea(target.printAreaId)
        : resolveTargetPrintArea(engine, template);

      if (!preset || !printArea) {
        report({
          code: "invalid_command",
          message: "That print area is no longer available."
        });
        return false;
      }

      const built = createShapeObject({
        presetIndex,
        createId,
        printArea,
        zIndex: getNextZIndex(document, viewId)
      });

      if (!built.ok) {
        report({ code: "invalid_command", message: built.error.message });
        return false;
      }

      const placed = target
        ? resolveDropPositionMm(target, built.object, printArea)
        : { xMm: built.object.xMm, yMm: built.object.yMm };

      const result = insertDesignObject(engine, {
        ...built.object,
        xMm: placed.xMm,
        yMm: placed.yMm
      });

      if (!result.ok) {
        report(result.error);
        return false;
      }

      return true;
    },
    [canInsert, createId, engine, getPrintArea, report, template]
  );

  /** Inserts a typographic preset centred in the target print area. */
  const addTextPreset = useCallback(
    (presetId: string, target?: DropTarget): boolean => {
      if (!canInsert) {
        report({
          code: "invalid_command",
          message: "The active garment view has no print area to place text in."
        });
        return false;
      }

      const document = engine.getDocument();
      const viewId = engine.getActiveViewId();
      const printArea = target
        ? getPrintArea(target.printAreaId)
        : resolveTargetPrintArea(engine, template);

      if (!printArea) {
        report({
          code: "invalid_command",
          message: "That print area is no longer available."
        });
        return false;
      }

      const built = createPresetTextObject({
        presetId,
        createId,
        printArea,
        zIndex: getNextZIndex(document, viewId)
      });

      if (!built.ok) {
        report({ code: "invalid_command", message: built.message });
        return false;
      }

      const placed: PlacementMm = target
        ? resolveDropPositionMm(target, built.object, printArea)
        : { xMm: built.object.xMm, yMm: built.object.yMm };

      const result = insertDesignObject(engine, {
        ...built.object,
        xMm: placed.xMm,
        yMm: placed.yMm
      });

      if (!result.ok) {
        report(result.error);
        return false;
      }

      return true;
    },
    [canInsert, createId, engine, getPrintArea, report, template]
  );

  /**
   * Completes a panel drag gesture at a drop point. Returns true when an
   * object was inserted.
   */
  const dropAt = useCallback(
    (target: DropTarget): boolean => {
      const payload = dragPayloadRef.current;
      if (!payload) {
        return false;
      }

      dragPayloadRef.current = undefined;
      setDragPayload(undefined);

      return payload.kind === "shape"
        ? addShape(payload.presetIndex, target)
        : addTextPreset(payload.presetId, target);
    },
    [addShape, addTextPreset]
  );

  const duplicateSelection = useCallback((): boolean => {
    const document = engine.getDocument();
    const selection = engine.getSelection();
    const objects = findObjectsById(
      document,
      engine.getActiveViewId(),
      selection
    );

    const result = duplicateObjects(engine, document, objects, { createId });
    if (!result.ok) {
      report(result.error);
      return false;
    }
    return true;
  }, [createId, engine, report]);

  const deleteSelection = useCallback((): boolean => {
    const document = engine.getDocument();
    const selection = engine.getSelection();
    const objects = findObjectsById(
      document,
      engine.getActiveViewId(),
      selection
    );

    if (objects.length === 0) {
      return false;
    }

    const result = removeObjects(engine, objects);
    if (!result.ok) {
      report(result.error);
      return false;
    }
    return true;
  }, [engine, report]);

  const alignSelection = useCallback(
    (mode: AlignmentMode): boolean => {
      const document = engine.getDocument();
      const selection = engine.getSelection();
      const objects = findObjectsById(
        document,
        engine.getActiveViewId(),
        selection
      ).filter((object) => !object.locked);

      if (objects.length === 0) {
        return false;
      }

      const printAreasById = new Map(getPrintAreas().map((area) => [area.id, area]));
      const updates = computeAlignmentUpdates(objects, printAreasById, mode);

      if (updates.length === 0) {
        return true;
      }

      const result = updateObjects(engine, updates);
      if (!result.ok) {
        report(result.error);
        return false;
      }
      return true;
    },
    [engine, getPrintAreas, report]
  );

  const updateObjectProps = useCallback(
    (objectId: string, patch: ObjectUpdatePatch): boolean => {
      const result = engine.dispatch({
        type: "update_object",
        objectId,
        patch
      });
      if (!result.ok) {
        report(result.error);
        return false;
      }
      return true;
    },
    [engine, report]
  );

  const selectObject = useCallback(
    (objectId: string): void => {
      const result = engine.selectObjects([objectId]);
      if (!result.ok) {
        report(result.error);
      }
    },
    [engine, report]
  );

  const toggleObjectVisibility = useCallback(
    (objectId: string): boolean => {
      const document = engine.getDocument();
      const object = getActiveViewObjects(document, engine.getActiveViewId()).find(
        (candidate) => candidate.id === objectId
      );
      if (!object) {
        return false;
      }

      // Visibility is not a geometry mutation: use the plain update command.
      const result = engine.dispatch({
        type: "update_object",
        objectId,
        patch: { visible: !object.visible }
      });
      if (!result.ok) {
        report(result.error);
        return false;
      }
      return true;
    },
    [engine, report]
  );

  const toggleObjectLock = useCallback(
    (objectId: string): boolean => {
      const document = engine.getDocument();
      const object = getActiveViewObjects(document, engine.getActiveViewId()).find(
        (candidate) => candidate.id === objectId
      );
      if (!object) {
        return false;
      }

      const result = engine.dispatch({
        type: "update_object",
        objectId,
        patch: { locked: !object.locked }
      });
      if (!result.ok) {
        report(result.error);
        return false;
      }
      return true;
    },
    [engine, report]
  );

  /**
   * Inserts a copy of a saved library element. The saved object is preserved
   * property-for-property except for the parts that must be unique or placed:
   * a fresh ID, a top-most z-index and a position inside the target print area.
   */
  const insertLibraryObject = useCallback(
    (saved: DesignObject): boolean => {
      const printArea = resolveTargetPrintArea(engine, template);

      if (!printArea) {
        report({
          code: "invalid_command",
          message: "The active garment view has no print area to place artwork in."
        });
        return false;
      }

      const result = insertLibraryObjectAction(
        engine,
        engine.getDocument(),
        saved,
        printArea,
        { createId }
      );

      if (!result.ok) {
        report(result.error);
        return false;
      }

      return true;
    },
    [createId, engine, report, template]
  );

  /**
   * Renames a layer. An empty name clears the explicit label so the row falls
   * back to its derived name (`Rectangle`, text content, ...).
   */
  const renameObject = useCallback(
    (objectId: string, name: string | undefined): boolean => {
      const result = engine.dispatch({
        type: "update_object",
        objectId,
        patch: { name: name === undefined ? null : name }
      });
      if (!result.ok) {
        report(result.error);
        return false;
      }
      return true;
    },
    [engine, report]
  );

  return {
    engine,
    template,
    canInsert,
    printAreas: getPrintAreas(),
    getPrintArea,
    dragPayload,
    describeShapePreset,
    beginShapeDrag,
    beginTextDrag,
    cancelDrag,
    dropAt,
    addShape,
    addTextPreset,
    duplicateSelection,
    deleteSelection,
    alignSelection,
    updateObjectProps,
    selectObject,
    toggleObjectVisibility,
    toggleObjectLock,
    renameObject,
    insertLibraryObject
  };
}

export type EditorWorkflow = ReturnType<typeof useEditorWorkflow>;
