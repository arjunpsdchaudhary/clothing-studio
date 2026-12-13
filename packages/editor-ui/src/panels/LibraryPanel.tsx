import { useState } from "react";
import type { DesignObject } from "@clothing-studio/design-types";
import { EditorIcon } from "../ui/icons";
import {
  EDITOR_COLORS,
  EDITOR_RADIUS,
  EDITOR_SPACE,
  EDITOR_TYPE
} from "../ui/tokens";
import { Callout, EmptyState, PanelHeading } from "../ui/primitives";

interface LibraryItem {
  readonly key: string;
  readonly label: string;
  readonly description: string;
  readonly object: DesignObject;
}

export interface LibraryPanelProps {
  readonly activeViewObjects: readonly DesignObject[];
  readonly onSaveSelection: () => readonly DesignObject[];
  readonly onInsert: (object: DesignObject) => void;
  readonly canInsert: boolean;
}

function describeObject(object: DesignObject): string {
  if (object.type === "text") {
    return `Text · ${Math.round(object.fontSizeMm)} mm`;
  }
  if (object.type === "shape") {
    return `${object.shape === "ellipse" ? "Ellipse" : "Rectangle"} · ${Math.round(
      object.widthMm
    )} × ${Math.round(object.heightMm)} mm`;
  }
  return "Image";
}

function objectLabel(object: DesignObject, index: number): string {
  if (object.type === "text") {
    const trimmed = object.content.trim();
    return trimmed.length > 0 ? trimmed.slice(0, 32) : `Text ${index + 1}`;
  }
  if (object.type === "shape") {
    return object.shape === "ellipse" ? "Ellipse" : "Rectangle";
  }
  return `Image ${index + 1}`;
}

/**
 * Session library: objects saved from the current design so they can be reused
 * within this editing session. Persistence is explicitly not implemented — the
 * panel states this instead of faking saved items.
 */
export function LibraryPanel({
  activeViewObjects,
  onSaveSelection,
  onInsert,
  canInsert
}: LibraryPanelProps) {
  const [items, setItems] = useState<readonly LibraryItem[]>([]);
  const [note, setNote] = useState<string | undefined>(undefined);

  const saveable = activeViewObjects.filter((object) => !object.locked && object.visible);

  const handleSave = (): void => {
    const saved = onSaveSelection();

    if (saved.length === 0) {
      setNote("Select one or more unlocked objects before saving to the library.");
      return;
    }

    setItems((previous) => [
      ...previous,
      ...saved.map((object, index) => ({
        key: `${object.id}-${previous.length + index}`,
        label: objectLabel(object, previous.length + index),
        description: describeObject(object),
        object
      }))
    ]);
    setNote(
      saved.length === 1
        ? "1 element saved to this session library."
        : `${saved.length} elements saved to this session library.`
    );
  };

  return (
    <div style={{ display: "grid", alignContent: "start" }}>
      <PanelHeading
        title="Library"
        description="Reuse elements from this design."
      />

      <div style={{ display: "grid", gap: EDITOR_SPACE.md, padding: EDITOR_SPACE.lg }}>
        <button
          type="button"
          className="cs-btn"
          data-variant="outline"
          onClick={handleSave}
          disabled={saveable.length === 0}
          style={{ height: 34, fontSize: EDITOR_TYPE.caption, fontWeight: 550 }}
        >
          <EditorIcon name="plus" size={15} />
          Save selection to library
        </button>

        {note ? (
          <p
            role="status"
            style={{
              margin: 0,
              fontSize: EDITOR_TYPE.micro,
              lineHeight: 1.5,
              color: EDITOR_COLORS.textSecondary
            }}
          >
            {note}
          </p>
        ) : null}

        {items.length === 0 ? (
          <EmptyState
            icon="library"
            title="Your library is empty"
            description="Select objects on the canvas and save them here to reuse them in this design."
          />
        ) : (
          <ul
            style={{
              margin: 0,
              padding: 0,
              listStyle: "none",
              display: "grid",
              gap: 4
            }}
          >
            {items.map((item) => (
              <li
                key={item.key}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "8px 10px",
                  border: `1px solid ${EDITOR_COLORS.border}`,
                  borderRadius: EDITOR_RADIUS.md,
                  background: EDITOR_COLORS.surface
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    display: "inline-flex",
                    width: 28,
                    height: 28,
                    alignItems: "center",
                    justifyContent: "center",
                    borderRadius: EDITOR_RADIUS.sm,
                    background: EDITOR_COLORS.surfaceMuted,
                    border: `1px solid ${EDITOR_COLORS.divider}`,
                    color: EDITOR_COLORS.textMuted
                  }}
                >
                  <EditorIcon
                    name={
                      item.object.type === "text"
                        ? "type"
                        : item.object.type === "image"
                          ? "image"
                          : "shapes"
                    }
                    size={14}
                  />
                </span>
                <div style={{ display: "grid", gap: 1, minWidth: 0, flex: "1 1 auto" }}>
                  <span
                    style={{
                      fontSize: EDITOR_TYPE.caption,
                      fontWeight: 550,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap"
                    }}
                  >
                    {item.label}
                  </span>
                  <span
                    style={{
                      fontSize: EDITOR_TYPE.micro,
                      color: EDITOR_COLORS.textMuted
                    }}
                  >
                    {item.description}
                  </span>
                </div>
                <button
                  type="button"
                  className="cs-btn"
                  data-variant="soft"
                  onClick={() => onInsert(item.object)}
                  disabled={!canInsert}
                  style={{
                    flex: "0 0 auto",
                    width: 96,
                    minWidth: 96,
                    minHeight: 32,
                    height: 32,
                    padding: "0 8px",
                    fontSize: EDITOR_TYPE.micro,
                    fontWeight: 600,
                    whiteSpace: "nowrap"
                  }}
                >
                  Insert
                </button>
              </li>
            ))}
          </ul>
        )}

        <Callout tone="neutral" title="Session only">
          Saved elements live in memory for this editing session and are cleared
          on refresh. Persistent libraries need a storage backend, which is not
          part of this build.
        </Callout>
      </div>
    </div>
  );
}
