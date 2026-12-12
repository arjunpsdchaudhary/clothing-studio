import { useCallback, useEffect, useId, useState } from "react";
import type { CSSProperties, FormEvent } from "react";
import type {
  CommandError,
  EditorEngine,
  ObjectUpdatePatch
} from "@clothing-studio/canvas-core";
import type { TextObject } from "@clothing-studio/design-types";

const FONT_FAMILIES = [
  "system-ui",
  "Arial",
  "Verdana",
  "Georgia",
  "Times New Roman",
  "Courier New"
] as const;

interface TextDraft {
  readonly content: string;
  readonly fontFamily: string;
  readonly fontSizeMm: string;
  readonly color: string;
  readonly textAlign: TextObject["textAlign"];
  readonly bold: boolean;
  readonly italic: boolean;
}

type PanelStatus =
  | { readonly kind: "error" | "info"; readonly message: string }
  | undefined;

type PatchBuildResult =
  | { readonly ok: true; readonly patch: ObjectUpdatePatch | undefined }
  | { readonly ok: false; readonly message: string };

function toDraft(object: TextObject): TextDraft {
  return {
    content: object.content,
    fontFamily: object.fontFamily,
    fontSizeMm: String(object.fontSizeMm),
    color: object.color,
    textAlign: object.textAlign,
    bold: object.bold,
    italic: object.italic
  };
}

function findTextObject(
  engine: EditorEngine,
  objectId: string
): TextObject | undefined {
  const object = engine
    .getDocument()
    .views.flatMap((view) => view.objects)
    .find((candidate) => candidate.id === objectId);

  return object?.type === "text" ? object : undefined;
}

function buildPatch(
  current: TextObject,
  draft: TextDraft
): PatchBuildResult {
  if (draft.content.length > 10000) {
    return { ok: false, message: "Text is limited to 10,000 characters." };
  }

  const fontFamily = draft.fontFamily.trim();
  if (fontFamily.length === 0) {
    return { ok: false, message: "Font family is required." };
  }

  const fontSizeMm = Number(draft.fontSizeMm);
  if (!Number.isFinite(fontSizeMm) || fontSizeMm <= 0) {
    return {
      ok: false,
      message: "Font size must be a positive number of millimetres."
    };
  }

  if (!/^#[0-9a-fA-F]{6}$/.test(draft.color)) {
    return { ok: false, message: "Color must be a six-digit hex value." };
  }

  const patch: ObjectUpdatePatch = {};

  if (draft.content !== current.content) {
    patch.content = draft.content;
  }
  if (fontFamily !== current.fontFamily) {
    patch.fontFamily = fontFamily;
  }
  if (fontSizeMm !== current.fontSizeMm) {
    patch.fontSizeMm = fontSizeMm;
  }
  if (draft.color.toLowerCase() !== current.color.toLowerCase()) {
    patch.color = draft.color;
  }
  if (draft.textAlign !== current.textAlign) {
    patch.textAlign = draft.textAlign;
  }
  if (draft.bold !== current.bold) {
    patch.bold = draft.bold;
  }
  if (draft.italic !== current.italic) {
    patch.italic = draft.italic;
  }

  return {
    ok: true,
    patch: Object.keys(patch).length > 0 ? patch : undefined
  };
}

const panelStyle: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 12,
  width: "100%",
  minWidth: 0,
  boxSizing: "border-box",
  padding: 12,
  background: "#ffffff",
  color: "#0f172a",
  fontFamily: "system-ui, sans-serif"
};

const headerStyle: CSSProperties = {
  display: "flex",
  alignItems: "baseline",
  justifyContent: "space-between",
  gap: 8
};

const headingStyle: CSSProperties = {
  margin: 0,
  fontSize: 16,
  lineHeight: 1.2
};

const objectIdStyle: CSSProperties = {
  minWidth: 0,
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
  color: "#64748b",
  fontSize: 11
};

const formStyle: CSSProperties = {
  display: "grid",
  gap: 12,
  minWidth: 0
};

const labelStyle: CSSProperties = {
  display: "grid",
  gap: 4,
  minWidth: 0,
  fontSize: 12,
  fontWeight: 600,
  color: "#334155"
};

const controlStyle: CSSProperties = {
  width: "100%",
  minHeight: 44,
  boxSizing: "border-box",
  padding: "8px 10px",
  border: "1px solid #cbd5e1",
  borderRadius: 8,
  background: "#ffffff",
  color: "#0f172a",
  fontFamily: "inherit",
  fontSize: 14
};

const textareaStyle: CSSProperties = {
  ...controlStyle,
  minHeight: 88,
  resize: "vertical"
};

const checkboxRowStyle: CSSProperties = {
  display: "flex",
  flexWrap: "wrap",
  gap: 8
};

const checkboxLabelStyle: CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 8,
  minHeight: 44,
  padding: "0 4px",
  fontSize: 14,
  fontWeight: 500
};

const buttonRowStyle: CSSProperties = {
  display: "flex",
  flexWrap: "wrap",
  gap: 8
};

const baseButtonStyle: CSSProperties = {
  minWidth: 44,
  minHeight: 44,
  padding: "0 12px",
  borderWidth: 1,
  borderStyle: "solid",
  borderColor: "#cbd5e1",
  borderRadius: 8,
  background: "#f8fafc",
  color: "#0f172a",
  fontFamily: "inherit",
  fontSize: 14,
  cursor: "pointer",
  touchAction: "manipulation"
};

const primaryButtonStyle: CSSProperties = {
  ...baseButtonStyle,
  background: "#1d4ed8",
  borderColor: "#1d4ed8",
  color: "#ffffff"
};

const dangerButtonStyle: CSSProperties = {
  ...baseButtonStyle,
  background: "#fff1f2",
  borderColor: "#fecdd3",
  color: "#9f1239"
};

const disabledStyle: CSSProperties = {
  opacity: 0.45,
  cursor: "not-allowed"
};

const lockedNoteStyle: CSSProperties = {
  margin: 0,
  padding: 8,
  border: "1px solid #fde68a",
  borderRadius: 8,
  background: "#fffbeb",
  color: "#92400e",
  fontSize: 13,
  lineHeight: 1.4
};

const hintStyle: CSSProperties = {
  margin: 0,
  color: "#64748b",
  fontSize: 12,
  lineHeight: 1.5
};

const errorStyle: CSSProperties = {
  margin: 0,
  color: "#b91c1c",
  fontSize: 13,
  lineHeight: 1.4
};

const infoStyle: CSSProperties = {
  margin: 0,
  color: "#475569",
  fontSize: 13,
  lineHeight: 1.4
};

export interface TextPropertiesPanelProps {
  readonly engine: EditorEngine;
  readonly object: TextObject;
  readonly onCommandError?: ((error: CommandError) => void) | undefined;
  readonly className?: string | undefined;
  readonly style?: CSSProperties | undefined;
}

/**
 * Edits one selected text object through validated engine commands.
 *
 * Changes stay in local draft state until Apply; Cancel discards them. The
 * panel refuses to apply when the engine selection no longer matches the object
 * it was opened for. It never mutates the canonical document directly.
 */
export function TextPropertiesPanel({
  engine,
  object,
  onCommandError,
  className,
  style
}: TextPropertiesPanelProps) {
  const fieldId = useId();
  const [draft, setDraft] = useState<TextDraft>(() => toDraft(object));
  const [status, setStatus] = useState<PanelStatus>(undefined);

  useEffect(() => {
    setDraft(toDraft(object));
    setStatus(undefined);
  }, [object]);

  const locked = object.locked;

  const reportError = useCallback(
    (error: CommandError): void => {
      setStatus({ kind: "error", message: `${error.code}: ${error.message}` });
      onCommandError?.(error);
    },
    [onCommandError]
  );

  const handleApply = useCallback(
    (event: FormEvent<HTMLFormElement>): void => {
      event.preventDefault();

      const selection = engine.getSelection();
      if (selection.length !== 1 || selection[0] !== object.id) {
        setStatus({
          kind: "error",
          message: "Selection changed. The draft was not applied."
        });
        return;
      }

      const current = findTextObject(engine, object.id);
      if (!current) {
        setStatus({
          kind: "error",
          message: "The text object no longer exists."
        });
        return;
      }

      if (current.locked) {
        setStatus({
          kind: "error",
          message: "Unlock the text object before applying changes."
        });
        return;
      }

      const result = buildPatch(current, draft);
      if (!result.ok) {
        setStatus({ kind: "error", message: result.message });
        return;
      }

      if (!result.patch) {
        setStatus({ kind: "info", message: "No changes to apply." });
        return;
      }

      const dispatched = engine.dispatch({
        type: "update_object",
        objectId: object.id,
        patch: result.patch
      });

      if (!dispatched.ok) {
        reportError(dispatched.error);
        return;
      }

      setStatus(undefined);
    },
    [draft, engine, object.id, reportError]
  );

  const handleCancel = useCallback((): void => {
    setDraft(toDraft(object));
    setStatus(undefined);
  }, [object]);

  const handleDelete = useCallback((): void => {
    if (object.locked) {
      return;
    }

    const result = engine.dispatch({
      type: "remove_object",
      objectId: object.id
    });

    if (!result.ok) {
      reportError(result.error);
    }
  }, [engine, object.id, object.locked, reportError]);

  const handleUnlock = useCallback((): void => {
    const result = engine.dispatch({
      type: "update_object",
      objectId: object.id,
      patch: { locked: false }
    });

    if (!result.ok) {
      reportError(result.error);
    }
  }, [engine, object.id, reportError]);

  const fontOptions = [
    draft.fontFamily,
    ...FONT_FAMILIES.filter((font) => font !== draft.fontFamily)
  ];

  return (
    <section
      className={className}
      aria-label="Text properties"
      style={{ ...panelStyle, ...style }}
    >
      <div style={headerStyle}>
        <h2 style={headingStyle}>Text</h2>
        <span style={objectIdStyle} title={object.id}>
          {object.id}
        </span>
      </div>

      {locked ? (
        <p style={lockedNoteStyle}>
          This text is locked. Unlock it to edit its content or style.
        </p>
      ) : null}

      <form style={formStyle} onSubmit={handleApply} noValidate>
        <label htmlFor={`${fieldId}-content`} style={labelStyle}>
          Content
          <textarea
            id={`${fieldId}-content`}
            value={draft.content}
            disabled={locked}
            maxLength={10000}
            rows={3}
            style={textareaStyle}
            onChange={(event) =>
              setDraft((previous) => ({
                ...previous,
                content: event.target.value
              }))
            }
          />
        </label>

        <label htmlFor={`${fieldId}-font`} style={labelStyle}>
          Font family
          <select
            id={`${fieldId}-font`}
            value={draft.fontFamily}
            disabled={locked}
            style={controlStyle}
            onChange={(event) =>
              setDraft((previous) => ({
                ...previous,
                fontFamily: event.target.value
              }))
            }
          >
            {fontOptions.map((font) => (
              <option key={font} value={font}>
                {font}
              </option>
            ))}
          </select>
        </label>

        <label htmlFor={`${fieldId}-size`} style={labelStyle}>
          Font size (mm)
          <input
            id={`${fieldId}-size`}
            type="number"
            min="0.1"
            step="0.5"
            value={draft.fontSizeMm}
            disabled={locked}
            style={controlStyle}
            onChange={(event) =>
              setDraft((previous) => ({
                ...previous,
                fontSizeMm: event.target.value
              }))
            }
          />
        </label>

        <label htmlFor={`${fieldId}-color`} style={labelStyle}>
          Color
          <input
            id={`${fieldId}-color`}
            type="color"
            value={draft.color}
            disabled={locked}
            style={controlStyle}
            onChange={(event) =>
              setDraft((previous) => ({
                ...previous,
                color: event.target.value
              }))
            }
          />
        </label>

        <label htmlFor={`${fieldId}-align`} style={labelStyle}>
          Alignment
          <select
            id={`${fieldId}-align`}
            value={draft.textAlign}
            disabled={locked}
            style={controlStyle}
            onChange={(event) =>
              setDraft((previous) => ({
                ...previous,
                textAlign: event.target.value as TextObject["textAlign"]
              }))
            }
          >
            <option value="left">Left</option>
            <option value="center">Center</option>
            <option value="right">Right</option>
          </select>
        </label>

        <div style={checkboxRowStyle} role="group" aria-label="Text style">
          <label style={checkboxLabelStyle}>
            <input
              type="checkbox"
              checked={draft.bold}
              disabled={locked}
              onChange={(event) =>
                setDraft((previous) => ({
                  ...previous,
                  bold: event.target.checked
                }))
              }
            />
            Bold
          </label>
          <label style={checkboxLabelStyle}>
            <input
              type="checkbox"
              checked={draft.italic}
              disabled={locked}
              onChange={(event) =>
                setDraft((previous) => ({
                  ...previous,
                  italic: event.target.checked
                }))
              }
            />
            Italic
          </label>
        </div>

        <div style={buttonRowStyle}>
          <button
            type="submit"
            disabled={locked}
            style={{
              ...primaryButtonStyle,
              ...(locked ? disabledStyle : {})
            }}
          >
            Apply
          </button>
          <button
            type="button"
            style={baseButtonStyle}
            onClick={handleCancel}
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={locked}
            style={{
              ...dangerButtonStyle,
              ...(locked ? disabledStyle : {})
            }}
            onClick={handleDelete}
          >
            Delete
          </button>
          {locked ? (
            <button
              type="button"
              style={baseButtonStyle}
              onClick={handleUnlock}
            >
              Unlock
            </button>
          ) : null}
        </div>
      </form>

      {status ? (
        <p
          role={status.kind === "error" ? "alert" : "status"}
          style={status.kind === "error" ? errorStyle : infoStyle}
        >
          {status.message}
        </p>
      ) : null}

      <p style={hintStyle}>
        Text is clipped to the object box. Resize the box on the canvas to fit
        more text; the box is not resized automatically.
      </p>
    </section>
  );
}
