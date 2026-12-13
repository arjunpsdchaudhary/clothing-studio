import { useEffect, useRef, useState } from "react";
import type { EditorEngine } from "@clothing-studio/canvas-core";
import { EDITOR_COLORS, EDITOR_RADIUS, EDITOR_TYPE } from "../ui/tokens";

/**
 * Document name editor backed by the engine's `rename_document` command, so a
 * rename is a normal undoable document mutation rather than local UI state.
 * Persistence is still not implemented: the editor reports that honestly in the
 * top bar rather than implying the name is stored anywhere.
 */
export interface DocumentNameFieldProps {
  readonly engine: EditorEngine;
  readonly className?: string | undefined;
  readonly onCommandError?:
    | ((error: import("@clothing-studio/canvas-core").CommandError) => void)
    | undefined;
}

export function DocumentNameField({
  engine,
  className,
  onCommandError
}: DocumentNameFieldProps) {
  const canonicalName = engine.getDocument().metadata.name;
  const [label, setLabel] = useState(canonicalName);
  const [editing, setEditing] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setLabel(canonicalName);
  }, [canonicalName]);

  useEffect(() => {
    if (editing) {
      inputRef.current?.select();
    }
  }, [editing]);

  const commit = (): void => {
    setEditing(false);

    const trimmed = label.trim();
    if (engine.isDisposed() || trimmed.length === 0) {
      setLabel(canonicalName);
      return;
    }
    if (trimmed === canonicalName) {
      return;
    }

    const result = engine.dispatch({ type: "rename_document", name: trimmed });
    if (!result.ok) {
      setLabel(canonicalName);
      onCommandError?.(result.error);
    }
  };

  return (
    <div
      className={className}
      style={{ display: "grid", gap: 6, minWidth: 0 }}
    >
      <span
        style={{
          fontSize: EDITOR_TYPE.micro,
          fontWeight: 600,
          letterSpacing: "0.02em",
          textTransform: "uppercase",
          color: EDITOR_COLORS.textMuted
        }}
      >
        Design name
      </span>

      {editing ? (
        <input
          ref={inputRef}
          value={label}
          maxLength={256}
          aria-label="Design name"
          onChange={(event) => setLabel(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              commit();
            } else if (event.key === "Escape") {
              event.preventDefault();
              setLabel(canonicalName);
              setEditing(false);
            }
          }}
          style={{
            width: "100%",
            height: 34,
            padding: "0 10px",
            border: `1px solid ${EDITOR_COLORS.accentBorder}`,
            borderRadius: EDITOR_RADIUS.md,
            fontSize: EDITOR_TYPE.control,
            color: EDITOR_COLORS.text,
            background: EDITOR_COLORS.surface
          }}
        />
      ) : (
        <button
          type="button"
          onClick={() => setEditing(true)}
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
            width: "100%",
            minHeight: 34,
            padding: "0 10px",
            border: `1px solid ${EDITOR_COLORS.border}`,
            borderRadius: EDITOR_RADIUS.md,
            background: EDITOR_COLORS.surface,
            color: EDITOR_COLORS.text,
            fontSize: EDITOR_TYPE.control,
            cursor: "text",
            textAlign: "left"
          }}
        >
          <span
            style={{
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap"
            }}
          >
            {label}
          </span>
          <span style={{ fontSize: EDITOR_TYPE.micro, color: EDITOR_COLORS.textMuted }}>
            Edit
          </span>
        </button>
      )}

      <p
        style={{
          margin: 0,
          fontSize: EDITOR_TYPE.micro,
          lineHeight: 1.5,
          color: EDITOR_COLORS.textMuted
        }}
      >
        Renaming is an undoable document change. Nothing is persisted yet — the
        editor has no storage connection, so the name is lost on reload.
      </p>
    </div>
  );
}
