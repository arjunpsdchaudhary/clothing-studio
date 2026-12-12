import type {
  CommandError,
  EditorEngine
} from "@clothing-studio/canvas-core";
import type {
  GarmentTemplate,
  PrintArea
} from "@clothing-studio/design-types";
import { createDesignObjectId } from "./createDesignObjectId";
import { createTextObject } from "./createTextObject";

export interface AddTextObjectOptions {
  readonly createId?: (() => string) | undefined;
}

export type AddTextObjectResult =
  | { readonly ok: true; readonly objectId: string }
  | { readonly ok: false; readonly error: CommandError };

function placementError(message: string): CommandError {
  return { code: "invalid_command", message };
}

/**
 * Chooses the print area for a new text object: the selected object's print
 * area when exactly one object is selected, otherwise the first print area of
 * the active garment view.
 */
export function resolveActivePrintArea(
  engine: EditorEngine,
  template: GarmentTemplate | undefined
): PrintArea | undefined {
  if (!template) {
    return undefined;
  }

  const activeViewId = engine.getActiveViewId();
  const garmentView = template.views.find((view) => view.id === activeViewId);
  if (!garmentView) {
    return undefined;
  }

  const selection = engine.getSelection();
  if (selection.length === 1) {
    const selectedId = selection[0];
    const activeView = engine
      .getDocument()
      .views.find((view) => view.id === activeViewId);
    const selectedObject = activeView?.objects.find(
      (object) => object.id === selectedId
    );

    if (selectedObject) {
      const selectedPrintArea = garmentView.printAreas.find(
        (area) => area.id === selectedObject.printAreaId
      );

      if (selectedPrintArea) {
        return selectedPrintArea;
      }
    }
  }

  return garmentView.printAreas[0];
}

/**
 * Creates and inserts one text object through a single `add_object` command.
 * Selection changes only after the command succeeds; a rejected command leaves
 * the document, history and selection untouched.
 */
export function addTextObject(
  engine: EditorEngine,
  template: GarmentTemplate | undefined,
  options: AddTextObjectOptions = {}
): AddTextObjectResult {
  if (engine.isDisposed()) {
    return {
      ok: false,
      error: {
        code: "engine_disposed",
        message: "Cannot add text to a disposed EditorEngine"
      }
    };
  }

  const viewId = engine.getActiveViewId();
  const printArea = resolveActivePrintArea(engine, template);

  if (!printArea) {
    return {
      ok: false,
      error: placementError(
        "No print area is available for the active garment view"
      )
    };
  }

  const activeView = engine
    .getDocument()
    .views.find((view) => view.id === viewId);
  const maxZIndex =
    activeView?.objects.reduce(
      (maximum, object) => Math.max(maximum, object.zIndex),
      -1
    ) ?? -1;

  const created = createTextObject({
    createId: options.createId ?? createDesignObjectId,
    viewId,
    printArea,
    zIndex: maxZIndex + 1
  });

  if (!created.ok) {
    return {
      ok: false,
      error: placementError(created.error.message)
    };
  }

  const dispatched = engine.dispatch({
    type: "add_object",
    viewId: created.viewId,
    object: created.object
  });

  if (!dispatched.ok) {
    return { ok: false, error: dispatched.error };
  }

  const selection = engine.selectObjects([created.object.id]);
  if (!selection.ok) {
    return { ok: false, error: selection.error };
  }

  return { ok: true, objectId: created.object.id };
}
