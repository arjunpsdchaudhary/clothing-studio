import type {
  DesignDocument,
  TextObject
} from "@clothing-studio/design-types";

/**
 * Returns the selected text object when exactly one object is selected in the
 * active view. Multiple selections are intentionally not edited by the
 * single-object text panel.
 */
export function findSelectedTextObject(
  document: DesignDocument,
  activeViewId: string,
  selectedObjectIds: readonly string[]
): TextObject | undefined {
  if (selectedObjectIds.length !== 1) {
    return undefined;
  }

  const selectedId = selectedObjectIds[0];
  if (selectedId === undefined) {
    return undefined;
  }

  const activeView = document.views.find((view) => view.id === activeViewId);
  const object = activeView?.objects.find(
    (candidate) => candidate.id === selectedId
  );

  return object?.type === "text" ? object : undefined;
}
