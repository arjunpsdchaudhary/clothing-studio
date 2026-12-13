import { useCallback, useId, useMemo } from "react";
import type { CommandError, EditorEngine } from "@clothing-studio/canvas-core";
import { useEditorSnapshot } from "../engine/useEditorSnapshot";
import { switchEditorView, zoomEditorBy, getViewportCenterAnchor } from "../interaction/viewportActions";
import { EditorIcon } from "../ui/icons";
import {
  EDITOR_COLORS,
  EDITOR_CONTROL,
  EDITOR_RADIUS,
  EDITOR_SPACE,
  EDITOR_TYPE
} from "../ui/tokens";
import {
  EditorButton,
  EditorPopover,
  MenuItem,
  handleMenuKeyDown
} from "../ui/primitives";

export interface EditorTopBarProps {
  readonly engine: EditorEngine;
  readonly onFitView: () => void;
  readonly onZoomTo: (zoom: number) => void;
  readonly onDuplicate: () => void;
  readonly onDelete: () => void;
  /**
   * Desktop toggles the docked inspector; tablet and phone open the inspector
   * sheet (there is no docked inspector at those widths).
   */
  readonly onToggleInspector: () => void;
  readonly onOpenInspectorSheet?: (() => void) | undefined;
  readonly inspectorVisible: boolean;
  readonly onCommandError?: ((error: CommandError) => void) | undefined;
  readonly layout: "desktop" | "tablet" | "phone";
  /**
   * Very narrow phones drop the zoom stepper and keep only the percentage, so
   * the toolbar never overflows horizontally at 320px.
   */
  readonly narrow?: boolean | undefined;
}

const ZOOM_PRESETS = [0.25, 0.5, 0.75, 1, 1.5, 2, 4] as const;

export function EditorTopBar({
  engine,
  onFitView,
  onZoomTo,
  onDuplicate,
  onDelete,
  onToggleInspector,
  onOpenInspectorSheet,
  inspectorVisible,
  onCommandError,
  layout,
  narrow = false
}: EditorTopBarProps) {
  const snapshot = useEditorSnapshot(engine);
  const template = useMemo(() => engine.getGarmentTemplate(), [engine]);
  const documentNameId = useId();

  const disposed = engine.isDisposed();
  const selectedIds = snapshot.state.selectedObjectIds;
  const selectionCount = selectedIds.length;
  const activeView = snapshot.document.views.find(
    (view) => view.id === snapshot.state.activeViewId
  );
  const selectedObjects = (activeView?.objects ?? []).filter((object) =>
    selectedIds.includes(object.id)
  );
  const canDuplicate = !disposed && selectedObjects.some((object) => !object.locked);
  const canDelete = !disposed && selectedObjects.some((object) => !object.locked);
  const zoomPercent = Math.round(snapshot.viewport.zoom * 100);

  const handleZoom = useCallback(
    (factor: number): void => {
      const result = zoomEditorBy(
        engine,
        factor,
        getViewportCenterAnchor(engine.getViewport())
      );
      if (result === undefined) {
        return;
      }
    },
    [engine]
  );

  const handleUndo = useCallback((): void => {
    const result = engine.undo();
    if (!result.ok) {
      onCommandError?.(result.error);
    }
  }, [engine, onCommandError]);

  const handleRedo = useCallback((): void => {
    const result = engine.redo();
    if (!result.ok) {
      onCommandError?.(result.error);
    }
  }, [engine, onCommandError]);

  const handleViewChange = useCallback(
    (viewId: string): void => {
      const result = switchEditorView(engine, viewId);
      if (!result.ok) {
        onCommandError?.(result.error);
      }
    },
    [engine, onCommandError]
  );

  const views = snapshot.document.views;
  const isCompact = layout !== "desktop";

  return (
    <header
      role="toolbar"
      aria-label="Design editor controls"
      style={{
        display: "flex",
        alignItems: "center",
        gap: EDITOR_SPACE.sm,
        minHeight: 52,
        padding: `0 ${isCompact ? EDITOR_SPACE.sm : EDITOR_SPACE.md}px`,
        background: EDITOR_COLORS.surface,
        borderBottom: `1px solid ${EDITOR_COLORS.border}`,
        flexShrink: 0,
        minWidth: 0
      }}
    >
      {/* Document identity */}
      {layout === "desktop" ? (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            minWidth: 0,
            paddingRight: EDITOR_SPACE.sm
          }}
        >
          <span
            aria-hidden="true"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: 30,
              height: 30,
              borderRadius: EDITOR_RADIUS.md,
              background: EDITOR_COLORS.accentSoft,
              color: EDITOR_COLORS.accent,
              flexShrink: 0
            }}
          >
            <EditorIcon name="shirt" size={16} />
          </span>
          <div style={{ display: "grid", gap: 0, minWidth: 0 }}>
            <span
              id={documentNameId}
              style={{
                fontSize: EDITOR_TYPE.documentTitle,
                fontWeight: 650,
                letterSpacing: "-0.01em",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
                maxWidth: 190
              }}
            >
              {snapshot.document.metadata.name}
            </span>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                fontSize: EDITOR_TYPE.micro,
                color: EDITOR_COLORS.textMuted,
                whiteSpace: "nowrap"
              }}
            >
              <EditorIcon name="info" size={10} />
              Not saved — no storage connected
            </span>
          </div>
        </div>
      ) : null}

      <Divider hidden={layout === "desktop"} />

      {/* History */}
      <div style={{ display: "flex", alignItems: "center", gap: 2 }}>
        <EditorButton
          icon="undo"
          iconOnly
          iconSize={17}
          aria-label="Undo"
          title="Undo"
          disabled={disposed || !snapshot.state.history.canUndo}
          onClick={handleUndo}
          compact={isCompact}
        />
        <EditorButton
          icon="redo"
          iconOnly
          iconSize={17}
          aria-label="Redo"
          title="Redo"
          disabled={disposed || !snapshot.state.history.canRedo}
          onClick={handleRedo}
          compact={isCompact}
        />
      </div>

      <Divider />

      {/* Contextual selection actions */}
      <div style={{ display: "flex", alignItems: "center", gap: 2 }}>
        <EditorButton
          icon="duplicate"
          iconOnly
          iconSize={17}
          aria-label="Duplicate selection"
          title="Duplicate selection"
          disabled={!canDuplicate}
          onClick={onDuplicate}
          compact={isCompact}
        />
        <EditorButton
          icon="trash"
          iconOnly
          iconSize={17}
          aria-label="Delete selection"
          title="Delete selection"
          disabled={!canDelete}
          onClick={onDelete}
          compact={isCompact}
        />
      </div>

      <Divider hidden={layout === "phone"} />

      {/* View switcher */}
      {layout !== "phone" && views.length > 1 ? (
        <div
          role="group"
          aria-label="Garment views"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 2,
            padding: 2,
            borderRadius: EDITOR_RADIUS.md,
            background: EDITOR_COLORS.surfaceMuted,
            border: `1px solid ${EDITOR_COLORS.border}`
          }}
        >
          {views.map((view) => {
            const label =
              template?.views.find((candidate) => candidate.id === view.id)?.name ??
              view.id;
            const active = view.id === snapshot.state.activeViewId;

            return (
              <button
                key={view.id}
                type="button"
                className="cs-seg-btn"
                aria-pressed={active}
                disabled={disposed}
                onClick={() => handleViewChange(view.id)}
                style={{
                  height: 28,
                  padding: "0 10px",
                  fontSize: EDITOR_TYPE.caption,
                  fontWeight: active ? 600 : 500
                }}
              >
                {label}
              </button>
            );
          })}
        </div>
      ) : null}

      <div style={{ flex: "1 1 auto", minWidth: 0 }} />

      {/* Zoom cluster */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 2,
          padding: 2,
          borderRadius: EDITOR_RADIUS.md,
          background: EDITOR_COLORS.surfaceMuted,
          border: `1px solid ${EDITOR_COLORS.border}`,
          flexShrink: 0
        }}
      >
        {narrow ? null : (
          <EditorButton
            icon="zoom-out"
            iconOnly
            iconSize={16}
            aria-label="Zoom out"
            title="Zoom out"
            disabled={disposed}
            onClick={() => handleZoom(1 / 1.25)}
            compact
            style={{ minWidth: 30, height: 28 }}
          />
        )}
        {narrow ? null : layout !== "phone" ? (
          <EditorPopover
            ariaLabel="Zoom level"
            widthPx={180}
            trigger={(props) => (
              <button
                type="button"
                {...props}
                aria-label={`Zoom level, ${zoomPercent}%`}
                style={{
                  appearance: "none",
                  border: 0,
                  background: "transparent",
                  minWidth: 52,
                  height: 28,
                  padding: "0 4px",
                  borderRadius: EDITOR_RADIUS.sm,
                  fontSize: EDITOR_TYPE.caption,
                  fontWeight: 600,
                  fontVariantNumeric: "tabular-nums",
                  color: EDITOR_COLORS.text,
                  cursor: "pointer"
                }}
              >
                {zoomPercent}%
              </button>
            )}
          >
            <div role="presentation" onKeyDown={handleMenuKeyDown}>
              {ZOOM_PRESETS.map((preset) => (
                <MenuItem
                  key={preset}
                  shortcut={`${Math.round(preset * 100)}%`}
                  onSelect={() => onZoomTo(preset)}
                  icon={Math.abs(preset - snapshot.viewport.zoom) < 0.001 ? "check" : undefined}
                >
                  {preset === 1 ? "Actual size" : `Zoom ${Math.round(preset * 100)}%`}
                </MenuItem>
              ))}
              <MenuItem icon="fit" onSelect={onFitView}>
                Fit artboard to screen
              </MenuItem>
            </div>
          </EditorPopover>
        ) : (
          <span
            aria-live="polite"
            style={{
              minWidth: 44,
              textAlign: "center",
              fontSize: EDITOR_TYPE.caption,
              fontWeight: 600,
              fontVariantNumeric: "tabular-nums",
              color: EDITOR_COLORS.text
            }}
          >
            {zoomPercent}%
          </span>
        )}
        {narrow ? null : (
          <EditorButton
            icon="zoom-in"
            iconOnly
            iconSize={16}
            aria-label="Zoom in"
            title="Zoom in"
            disabled={disposed}
            onClick={() => handleZoom(1.25)}
            compact
            style={{ minWidth: 30, height: 28 }}
          />
        )}
        <EditorButton
          icon="fit"
          iconOnly
          iconSize={16}
          aria-label="Fit view"
          title="Fit artboard to screen"
          disabled={disposed}
          onClick={onFitView}
          compact
          style={{ minWidth: 30, height: 28 }}
        />
      </div>

      {/* Inspector toggle: docked on desktop, a sheet below that */}
      {layout === "desktop" ? (
        <InspectorToggle
          visible={inspectorVisible}
          onClick={onToggleInspector}
          compact={isCompact}
        />
      ) : layout === "tablet" ? (
        <InspectorToggle
          visible={false}
          onClick={onOpenInspectorSheet ?? onToggleInspector}
          compact
        />
      ) : null}

      <span
        className="cs-visually-hidden"
        aria-live="polite"
      >
        {selectionCount === 0
          ? "Nothing selected"
          : `${selectionCount} object${selectionCount === 1 ? "" : "s"} selected`}
      </span>
    </header>
  );
}

function InspectorToggle({
  visible,
  onClick,
  compact
}: {
  readonly visible: boolean;
  readonly onClick: () => void;
  readonly compact: boolean;
}) {
  return (
    <EditorButton
      icon="sliders"
      iconOnly
      iconSize={17}
      aria-label={visible ? "Hide inspector" : "Show inspector"}
      title={visible ? "Hide inspector" : "Show inspector"}
      aria-pressed={visible}
      active={visible}
      onClick={onClick}
      compact={compact}
      style={{
        border: `1px solid ${EDITOR_COLORS.border}`,
        flexShrink: 0
      }}
    />
  );
}

function Divider({ hidden }: { readonly hidden?: boolean | undefined }) {
  if (hidden) {
    return null;
  }

  return (
    <span
      aria-hidden="true"
      style={{
        width: 1,
        height: 24,
        background: EDITOR_COLORS.divider,
        flexShrink: 0
      }}
    />
  );
}

/** Shared height constant so the toolbar and rail align on desktop. */
export const EDITOR_TOPBAR_HEIGHT_PX = EDITOR_CONTROL.touchHeight + EDITOR_SPACE.sm;
