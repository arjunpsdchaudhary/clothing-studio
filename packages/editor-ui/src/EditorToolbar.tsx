import { useCallback, useMemo } from "react";
import type { CSSProperties } from "react";
import type {
  CommandError,
  EditorEngine,
  EditorHistoryTransitionResult
} from "@clothing-studio/canvas-core";
import { useEditorSnapshot } from "./engine/useEditorSnapshot";
import {
  getViewportCenterAnchor,
  switchEditorView,
  zoomEditorBy
} from "./interaction/viewportActions";
import { addTextObject } from "./text/addTextObject";

const toolbarStyle: CSSProperties = {
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: 8,
  padding: "8px 10px",
  background: "#ffffff",
  borderBottom: "1px solid #cbd5e1",
  flexShrink: 0,
  overflowX: "auto",
  fontFamily: "system-ui, sans-serif",
  color: "#0f172a"
};

const groupStyle: CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 4,
  flexShrink: 0
};

const buttonStyle: CSSProperties = {
  minWidth: 44,
  minHeight: 44,
  padding: "0 10px",
  borderWidth: 1,
  borderStyle: "solid",
  borderColor: "#cbd5e1",
  borderRadius: 8,
  background: "#f8fafc",
  color: "#0f172a",
  fontSize: 14,
  lineHeight: 1,
  cursor: "pointer",
  touchAction: "manipulation"
};

const activeButtonStyle: CSSProperties = {
  ...buttonStyle,
  background: "#1d4ed8",
  borderColor: "#1d4ed8",
  color: "#ffffff"
};

const disabledButtonStyle: CSSProperties = {
  ...buttonStyle,
  opacity: 0.45,
  cursor: "not-allowed"
};

const statusStyle: CSSProperties = {
  marginLeft: "auto",
  display: "flex",
  alignItems: "center",
  gap: 10,
  color: "#475569",
  fontSize: 12,
  whiteSpace: "nowrap"
};

export interface EditorToolbarProps {
  readonly engine: EditorEngine;
  readonly onFitView?: (() => void) | undefined;
  readonly onCommandError?: ((error: CommandError) => void) | undefined;
  readonly showViewSwitcher?: boolean | undefined;
  readonly className?: string | undefined;
  readonly style?: CSSProperties | undefined;
  /** Injectable ID factory for newly created objects (tests, hosts). */
  readonly createObjectId?: (() => string) | undefined;
}

/**
 * Minimal responsive toolbar. It only issues engine commands and never mutates
 * the canonical document or viewport state directly.
 */
export function EditorToolbar({
  engine,
  onFitView,
  onCommandError,
  showViewSwitcher = true,
  className,
  style,
  createObjectId
}: EditorToolbarProps) {
  const snapshot = useEditorSnapshot(engine);
  const template = useMemo(() => engine.getGarmentTemplate(), [engine]);
  const disposed = engine.isDisposed();
  const activeGarmentView = template?.views.find(
    (view) => view.id === snapshot.state.activeViewId
  );
  const canAddText =
    !disposed && (activeGarmentView?.printAreas.length ?? 0) > 0;

  const handleHistoryResult = useCallback(
    (result: EditorHistoryTransitionResult): void => {
      if (!result.ok && onCommandError) {
        onCommandError(result.error);
      }
    },
    [onCommandError]
  );

  const handleUndo = useCallback((): void => {
    handleHistoryResult(engine.undo());
  }, [engine, handleHistoryResult]);

  const handleRedo = useCallback((): void => {
    handleHistoryResult(engine.redo());
  }, [engine, handleHistoryResult]);

  const handleZoom = useCallback(
    (factor: number): void => {
      const anchor = getViewportCenterAnchor(engine.getViewport());
      zoomEditorBy(engine, factor, anchor);
    },
    [engine]
  );

  const handleViewChange = useCallback(
    (viewId: string): void => {
      const result = switchEditorView(engine, viewId);
      if (!result.ok && onCommandError) {
        onCommandError(result.error);
      }
    },
    [engine, onCommandError]
  );

  const handleAddText = useCallback((): void => {
    const result = addTextObject(engine, template, {
      createId: createObjectId
    });

    if (!result.ok) {
      onCommandError?.(result.error);
    }
  }, [createObjectId, engine, onCommandError, template]);

  const activeView = snapshot.document.views.find(
    (view) => view.id === snapshot.state.activeViewId
  );
  const objectCount = activeView?.objects.length ?? 0;
  const selectedCount = snapshot.state.selectedObjectIds.length;
  const zoomPercent = Math.round(snapshot.viewport.zoom * 100);

  return (
    <div
      className={className}
      role="toolbar"
      aria-label="Design editor controls"
      style={{ ...toolbarStyle, ...style }}
    >
      <div style={groupStyle}>
        <button
          type="button"
          aria-label="Undo"
          title="Undo"
          disabled={disposed || !snapshot.state.history.canUndo}
          style={
            disposed || !snapshot.state.history.canUndo
              ? disabledButtonStyle
              : buttonStyle
          }
          onClick={handleUndo}
        >
          ↶
        </button>
        <button
          type="button"
          aria-label="Redo"
          title="Redo"
          disabled={disposed || !snapshot.state.history.canRedo}
          style={
            disposed || !snapshot.state.history.canRedo
              ? disabledButtonStyle
              : buttonStyle
          }
          onClick={handleRedo}
        >
          ↷
        </button>
      </div>

      <div style={groupStyle}>
        <button
          type="button"
          aria-label="Add text"
          title={
            canAddText
              ? "Add text"
              : "No print area is available for the active view"
          }
          disabled={!canAddText}
          style={canAddText ? buttonStyle : disabledButtonStyle}
          onClick={handleAddText}
        >
          Add text
        </button>
      </div>

      <div style={groupStyle}>
        <button
          type="button"
          aria-label="Zoom out"
          title="Zoom out"
          disabled={disposed}
          style={disposed ? disabledButtonStyle : buttonStyle}
          onClick={() => handleZoom(1 / 1.25)}
        >
          −
        </button>
        <span
          aria-live="polite"
          style={{
            minWidth: 52,
            textAlign: "center",
            fontSize: 13,
            color: "#334155"
          }}
        >
          {zoomPercent}%
        </span>
        <button
          type="button"
          aria-label="Zoom in"
          title="Zoom in"
          disabled={disposed}
          style={disposed ? disabledButtonStyle : buttonStyle}
          onClick={() => handleZoom(1.25)}
        >
          +
        </button>
        {onFitView ? (
          <button
            type="button"
            aria-label="Fit view"
            title="Fit view"
            disabled={disposed}
            style={disposed ? disabledButtonStyle : buttonStyle}
            onClick={onFitView}
          >
            Fit
          </button>
        ) : null}
      </div>

      {showViewSwitcher && snapshot.document.views.length > 1 ? (
        <div style={groupStyle} role="group" aria-label="Garment views">
          {snapshot.document.views.map((view) => {
            const label =
              template?.views.find((candidate) => candidate.id === view.id)
                ?.name ?? view.id;
            const active = view.id === snapshot.state.activeViewId;

            return (
              <button
                key={view.id}
                type="button"
                aria-pressed={active}
                disabled={disposed}
                style={
                  disposed
                    ? disabledButtonStyle
                    : active
                      ? activeButtonStyle
                      : buttonStyle
                }
                onClick={() => handleViewChange(view.id)}
              >
                {label}
              </button>
            );
          })}
        </div>
      ) : null}

      <div style={statusStyle} aria-live="polite">
        <span>{objectCount} objects</span>
        <span>{selectedCount} selected</span>
      </div>
    </div>
  );
}
