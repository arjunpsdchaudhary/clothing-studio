import { useEffect, useRef, useState } from "react";
import type { DesignObject } from "@clothing-studio/design-types";
import { getLayerEntries } from "../workflow/objectActions";
import type { EditorSnapshot } from "@clothing-studio/canvas-core";
import { EditorIcon } from "../ui/icons";
import {
  EDITOR_COLORS,
  EDITOR_RADIUS,
  EDITOR_SPACE,
  EDITOR_TYPE
} from "../ui/tokens";
import { EmptyState } from "../ui/primitives";

export interface LayersPanelProps {
  readonly snapshot: EditorSnapshot;
  readonly onSelect: (objectId: string, additive: boolean) => void;
  readonly onToggleVisibility: (objectId: string) => void;
  readonly onToggleLock: (objectId: string) => void;
  readonly onRename: (objectId: string, name: string | undefined) => boolean;
  readonly onMoveUp: () => void;
  readonly onMoveDown: () => void;
  readonly canMoveUp: boolean;
  readonly canMoveDown: boolean;
  readonly selectedIds: readonly string[];
}

function objectIcon(object: DesignObject): "type" | "shapes" | "image" {
  if (object.type === "text") {
    return "type";
  }
  return object.type === "image" ? "image" : "shapes";
}

/** User-facing layer label: an explicit name wins over the derived one. */
function objectName(object: DesignObject): string {
  if (object.name !== undefined && object.name.length > 0) {
    return object.name;
  }

  if (object.type === "text") {
    const trimmed = object.content.trim().replace(/\s+/g, " ");
    if (trimmed.length === 0) {
      return "Text";
    }
    return trimmed.length > 28 ? `${trimmed.slice(0, 28)}…` : trimmed;
  }

  if (object.type === "shape") {
    return object.shape === "ellipse" ? "Ellipse" : "Rectangle";
  }

  return "Image";
}

/**
 * Layer list for the active view, top-most first. Rows select with
 * click / Shift-click, expose visibility and lock toggles, and the footer
 * reorders the current object one step up or down the stack.
 */
export function LayersPanel({
  snapshot,
  onSelect,
  onToggleVisibility,
  onToggleLock,
  onRename,
  onMoveUp,
  onMoveDown,
  canMoveUp,
  canMoveDown,
  selectedIds
}: LayersPanelProps) {
  const entries = getLayerEntries(snapshot.document, snapshot.state.activeViewId);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);

  if (entries.length === 0) {
    return (
      <div style={{ padding: EDITOR_SPACE.lg }}>
        <EmptyState
          icon="layers"
          title="No objects yet"
          description="Objects you add to the print area appear here, with the top-most layer first."
        />
      </div>
    );
  }

  return (
    <div style={{ display: "grid", gridTemplateRows: "1fr auto", minHeight: 0 }}>
      <ul
        aria-label="Layers"
        style={{
          margin: 0,
          padding: 6,
          listStyle: "none",
          display: "grid",
          alignContent: "start",
          gap: 2,
          minHeight: 0
        }}
      >
        {entries.map((entry) => {
          const object = entry.object;
          const selected = selectedIds.includes(object.id);

          return (
            <li key={object.id}>
              <div
                className="cs-row"
                data-selected={selected ? "true" : undefined}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 4,
                  padding: "2px 4px 2px 2px",
                  borderRadius: EDITOR_RADIUS.md,
                  background: selected ? EDITOR_COLORS.accentSoft : "transparent",
                  border: `1px solid ${selected ? EDITOR_COLORS.accentBorder : "transparent"}`
                }}
              >
                <button
                  type="button"
                  aria-label={
                    object.visible ? `Hide ${objectName(object)}` : `Show ${objectName(object)}`
                  }
                  aria-pressed={!object.visible}
                  onClick={() => onToggleVisibility(object.id)}
                  className="cs-btn"
                  style={{
                    width: 28,
                    height: 28,
                    minWidth: 28,
                    padding: 0,
                    color: object.visible
                      ? EDITOR_COLORS.textSecondary
                      : EDITOR_COLORS.textMuted,
                    opacity: object.visible ? 1 : 0.7
                  }}
                >
                  <EditorIcon name={object.visible ? "eye" : "eye-off"} size={14} />
                </button>

                {editingId === object.id ? (
                  <LayerNameEditor
                    object={object}
                    onCommit={(nextName) => {
                      const applied = onRename(object.id, nextName);
                      if (applied) {
                        setEditingId(undefined);
                      }
                      return applied;
                    }}
                    onCancel={() => setEditingId(undefined)}
                  />
                ) : (
                  <button
                    type="button"
                    aria-label={`Select ${objectName(object)}`}
                    aria-pressed={selected}
                    title={`${objectName(object)} — double-click to rename`}
                    onClick={(event) =>
                      onSelect(object.id, event.shiftKey || event.metaKey || event.ctrlKey)
                    }
                    onDoubleClick={() => setEditingId(object.id)}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      flex: "1 1 auto",
                      minWidth: 0,
                      minHeight: 32,
                      padding: "0 2px",
                      border: 0,
                      background: "transparent",
                      cursor: "pointer",
                      color: EDITOR_COLORS.text,
                      opacity: object.visible ? 1 : 0.55,
                      textAlign: "left"
                    }}
                  >
                    <EditorIcon
                      name={objectIcon(object)}
                      size={14}
                      color={selected ? EDITOR_COLORS.accent : EDITOR_COLORS.textMuted}
                    />
                    <span
                      style={{
                        flex: "1 1 auto",
                        minWidth: 0,
                        fontSize: EDITOR_TYPE.caption,
                        fontWeight: selected ? 600 : 500,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap"
                      }}
                    >
                      {objectName(object)}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  aria-label={
                    object.locked ? `Unlock ${objectName(object)}` : `Lock ${objectName(object)}`
                  }
                  aria-pressed={object.locked}
                  onClick={() => onToggleLock(object.id)}
                  className="cs-btn"
                  style={{
                    width: 28,
                    height: 28,
                    minWidth: 28,
                    padding: 0,
                    color: object.locked
                      ? EDITOR_COLORS.warning
                      : EDITOR_COLORS.textMuted
                  }}
                >
                  <EditorIcon name={object.locked ? "lock" : "unlock"} size={14} />
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 6,
          padding: `${EDITOR_SPACE.sm}px ${EDITOR_SPACE.md}px`,
          borderTop: `1px solid ${EDITOR_COLORS.divider}`,
          background: EDITOR_COLORS.surfaceMuted
        }}
      >
        <span style={{ fontSize: EDITOR_TYPE.micro, color: EDITOR_COLORS.textMuted }}>
          {entries.length} layer{entries.length === 1 ? "" : "s"}
        </span>
        <div style={{ display: "flex", gap: 4 }}>
          <button
            type="button"
            className="cs-btn"
            data-variant="outline"
            aria-label="Move layer up"
            disabled={!canMoveUp}
            onClick={onMoveUp}
            style={{ width: 34, minWidth: 34, height: 30, padding: 0 }}
          >
            <EditorIcon name="arrow-up-to-line" size={14} />
          </button>
          <button
            type="button"
            className="cs-btn"
            data-variant="outline"
            aria-label="Move layer down"
            disabled={!canMoveDown}
            onClick={onMoveDown}
            style={{ width: 34, minWidth: 34, height: 30, padding: 0 }}
          >
            <EditorIcon name="arrow-down-to-line" size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Inline layer rename field. Commits on Enter or blur, cancels on Escape, and
 * restores the previous label when the rename command is rejected.
 */
function LayerNameEditor({
  object,
  onCommit,
  onCancel
}: {
  readonly object: DesignObject;
  readonly onCommit: (name: string | undefined) => boolean;
  readonly onCancel: () => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [value, setValue] = useState(object.name ?? objectName(object));

  useEffect(() => {
    const input = inputRef.current;
    input?.focus();
    input?.select();
  }, []);

  const commit = (): void => {
    const trimmed = value.trim();
    const next = trimmed.length === 0 ? undefined : trimmed;

    // A no-op rename (same label) simply closes the field.
    if (next === object.name || (next === undefined && object.name === undefined)) {
      onCancel();
      return;
    }

    onCommit(next);
  };

  return (
    <input
      ref={inputRef}
      aria-label="Layer name"
      value={value}
      onChange={(event) => setValue(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          commit();
        } else if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          onCancel();
        }
      }}
      maxLength={80}
      style={{
        flex: "1 1 auto",
        minWidth: 0,
        height: 28,
        margin: "2px 0",
        padding: "0 6px",
        fontSize: EDITOR_TYPE.caption,
        fontFamily: "inherit",
        color: EDITOR_COLORS.text,
        background: EDITOR_COLORS.surface,
        border: `1px solid ${EDITOR_COLORS.accent}`,
        borderRadius: EDITOR_RADIUS.sm,
        outline: "none"
      }}
    />
  );
}
