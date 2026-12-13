import { useCallback, useId, useMemo, useState } from "react";
import type {
  CommandError,
  EditorEngine,
  EditorSnapshot,
  ObjectUpdatePatch
} from "@clothing-studio/canvas-core";
import { getLayerEntries, findObjectsById } from "../workflow/objectActions";
import type { EditorWorkflow } from "../workflow/useEditorWorkflow";
import type { DropTarget } from "../workflow/useEditorWorkflow";
import { EditorIcon } from "../ui/icons";
import {
  EDITOR_COLORS,
  EDITOR_RADIUS,
  EDITOR_SPACE,
  EDITOR_TYPE
} from "../ui/tokens";
import {
  Callout,
  EmptyState,
  InspectorSection
} from "../ui/primitives";
import { PositionSection } from "./PositionSection";
import {
  TextContentField,
  TypographySection
} from "./TypographySection";
import { AppearanceSection } from "./AppearanceSection";
import { ImageSection } from "./ImageSection";
import { LayersPanel } from "./LayersPanel";

export type InspectorTab = "properties" | "layers";

export interface EditorInspectorProps {
  readonly engine: EditorEngine;
  readonly snapshot: EditorSnapshot;
  readonly workflow: EditorWorkflow;
  readonly initialTab?: InspectorTab | undefined;
  readonly onCommandError?: ((error: CommandError) => void) | undefined;
  readonly onInsertFromLibrary: (object: import("@clothing-studio/design-types").DesignObject) => void;
}

function formatMm(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}` : rounded.toFixed(1);
}

/**
 * Right-hand inspector. Shows document/print guidance when nothing is selected
 * and object properties when there is a selection, plus a layers tab that
 * mirrors the canvas stacking order.
 *
 * Every mutation is dispatched through `workflow`, which itself uses validated
 * engine commands — the inspector never writes to the canonical document.
 */
export function EditorInspector({
  engine,
  snapshot,
  workflow,
  initialTab = "properties",
  onCommandError
}: EditorInspectorProps) {
  const [tab, setTab] = useState<InspectorTab>(initialTab);
  const tabId = useId();

  const selectedIds = snapshot.state.selectedObjectIds;
  const selectedObjects = useMemo(
    () => findObjectsById(snapshot.document, snapshot.state.activeViewId, selectedIds),
    [selectedIds, snapshot.document, snapshot.state.activeViewId]
  );

  const single = selectedObjects.length === 1 ? selectedObjects[0] : undefined;
  const layers = useMemo(
    () => getLayerEntries(snapshot.document, snapshot.state.activeViewId),
    [snapshot.document, snapshot.state.activeViewId]
  );

  const applyPatch = useCallback(
    (objectId: string, patch: ObjectUpdatePatch): void => {
      const result = engine.dispatch({
        type: "update_object",
        objectId,
        patch
      });

      if (!result.ok) {
        onCommandError?.(result.error);
      }
    },
    [engine, onCommandError]
  );

  const handleMoveLayer = useCallback(
    (direction: "up" | "down"): void => {
      const target = single ?? selectedObjects[0];
      if (!target || target.locked) {
        return;
      }

      const displayIndex = layers.findIndex(
        (entry) => entry.object.id === target.id
      );
      if (displayIndex === -1) {
        return;
      }

      const targetDisplayIndex =
        direction === "up" ? displayIndex - 1 : displayIndex + 1;
      if (targetDisplayIndex < 0 || targetDisplayIndex >= layers.length) {
        return;
      }

      // Layers display top-most first; z-index is a value, not supported on
      // `reorder_object` for locked objects, so use validated update commands.
      const bottomUp = [...layers].reverse();
      const fromIndex = bottomUp.findIndex((entry) => entry.object.id === target.id);
      const targetIndex = bottomUp.length - 1 - targetDisplayIndex;

      if (fromIndex === -1) {
        return;
      }

      const ordered = [...bottomUp];
      const [moved] = ordered.splice(fromIndex, 1);
      if (!moved) {
        return;
      }
      ordered.splice(targetIndex, 0, moved);

      const updates = ordered
        .map((entry, index) => ({ entry, index }))
        .filter(({ entry, index }) => entry.object.zIndex !== index);

      if (updates.length === 0) {
        return;
      }

      const result =
        updates.length === 1 && updates[0]
          ? engine.dispatch({
              type: "update_object",
              objectId: updates[0].entry.object.id,
              patch: { zIndex: updates[0].index }
            })
          : engine.dispatch({
              type: "batch_update_objects",
              operations: updates.map(({ entry, index }) => ({
                type: "update_object" as const,
                objectId: entry.object.id,
                patch: { zIndex: index }
              }))
            });

      if (!result.ok) {
        onCommandError?.(result.error);
      }
    },
    [engine, layers, onCommandError, selectedObjects, single]
  );

  const displayIndex = single
    ? layers.findIndex((entry) => entry.object.id === single.id)
    : -1;
  const canMoveUp = single !== undefined && displayIndex > 0;
  const canMoveDown =
    single !== undefined && displayIndex >= 0 && displayIndex < layers.length - 1;

  const handleLayerSelect = useCallback(
    (objectId: string, additive: boolean): void => {
      const current = engine.getSelection();
      const next = additive
        ? current.includes(objectId)
          ? current.filter((id) => id !== objectId)
          : [...current, objectId]
        : [objectId];

      const result = engine.selectObjects(next);
      if (!result.ok) {
        onCommandError?.(result.error);
      }
    },
    [engine, onCommandError]
  );

  const activeView = snapshot.document.views.find(
    (view) => view.id === snapshot.state.activeViewId
  );
  const printAreaCount = workflow.printAreas.length;

  return (
    <aside
      aria-label="Inspector"
      style={{
        display: "grid",
        gridTemplateRows: "auto 1fr",
        minHeight: 0,
        height: "100%",
        background: EDITOR_COLORS.surface
      }}
    >
      <div
        role="tablist"
        aria-label="Inspector sections"
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 2,
          padding: 6,
          borderBottom: `1px solid ${EDITOR_COLORS.border}`
        }}
      >
        {(
          [
            { id: "properties", label: "Properties" },
            { id: "layers", label: "Layers" }
          ] as const
        ).map((entry) => (
          <button
            key={entry.id}
            id={`${tabId}-${entry.id}`}
            type="button"
            role="tab"
            aria-selected={tab === entry.id}
            aria-controls={`${tabId}-panel`}
            onClick={() => setTab(entry.id)}
            className="cs-seg-btn"
            style={{
              height: 30,
              fontSize: EDITOR_TYPE.caption,
              fontWeight: tab === entry.id ? 600 : 500
            }}
          >
            {entry.label}
          </button>
        ))}
      </div>

      <div
        id={`${tabId}-panel`}
        role="tabpanel"
        aria-labelledby={`${tabId}-${tab}`}
        className="cs-scroll"
        style={{ minHeight: 0, overflowY: "auto" }}
      >
        {tab === "layers" ? (
          <LayersPanel
            snapshot={snapshot}
            selectedIds={selectedIds}
            onSelect={handleLayerSelect}
            onToggleVisibility={(objectId) => workflow.toggleObjectVisibility(objectId)}
            onToggleLock={(objectId) => workflow.toggleObjectLock(objectId)}
            onRename={(objectId, name) => workflow.renameObject(objectId, name)}
            onMoveUp={() => handleMoveLayer("up")}
            onMoveDown={() => handleMoveLayer("down")}
            canMoveUp={canMoveUp}
            canMoveDown={canMoveDown}
          />
        ) : selectedObjects.length === 0 ? (
          <div style={{ display: "grid", gap: EDITOR_SPACE.md, padding: EDITOR_SPACE.lg }}>
            <Callout tone="info" title="Nothing selected">
              Click artwork on the artboard to edit it. Drag on empty canvas to
              pan, and use Shift + drag to marquee-select.
            </Callout>

            <InspectorSection title="Artboard" collapsible={false}>
              <InfoPair
                label="View"
                value={
                  workflow.template?.views.find(
                    (view) => view.id === snapshot.state.activeViewId
                  )?.name ?? snapshot.state.activeViewId
                }
              />
              <InfoPair label="Print areas" value={String(printAreaCount)} />
              <InfoPair
                label="Objects"
                value={String(activeView?.objects.length ?? 0)}
              />
            </InspectorSection>

            {printAreaCount > 0 ? (
              <InspectorSection title="Largest print area" collapsible={false}>
                {(() => {
                  const largest = [...workflow.printAreas].sort(
                    (a, b) => b.widthMm * b.heightMm - a.widthMm * a.heightMm
                  )[0];
                  if (!largest) {
                    return null;
                  }
                  return (
                    <>
                      <InfoPair label="Name" value={largest.name} />
                      <InfoPair
                        label="Size"
                        value={`${formatMm(largest.widthMm)} × ${formatMm(largest.heightMm)} mm`}
                      />
                      <InfoPair
                        label="Safe margin"
                        value={`${formatMm(largest.safeZoneMm.top)} mm`}
                      />
                    </>
                  );
                })()}
              </InspectorSection>
            ) : null}

            <EmptyState
              icon="layers"
              title="No artwork selected"
              description="Every object you add appears in the Layers tab, where you can reorder, hide, or lock it."
            />
          </div>
        ) : (
          <div>
            <SelectionHeader
              objects={selectedObjects}
              onDuplicate={workflow.duplicateSelection}
              onDelete={workflow.deleteSelection}
              onCommandError={onCommandError}
            />

            {single ? (
              <>
                <PositionSection
                  object={single}
                  disabled={single.locked}
                  onApply={(patch) => applyPatch(single.id, patch)}
                  showSize
                />

                {single.type === "text" ? (
                  <InspectorSection title="Text content">
                    <TextContentField
                      object={single}
                      disabled={single.locked}
                      onApply={(content) => {
                        if (content !== single.content) {
                          applyPatch(single.id, { content });
                        }
                      }}
                    />
                  </InspectorSection>
                ) : null}

                {single.type === "text" ? (
                  <TypographySection
                    object={single}
                    disabled={single.locked}
                    onApply={(patch) => applyPatch(single.id, patch)}
                  />
                ) : null}

                {single.type === "shape" || single.type === "text" ? (
                  <AppearanceSection
                    object={single}
                    disabled={single.locked}
                    onApply={(patch) => applyPatch(single.id, patch)}
                  />
                ) : null}

                {single.type === "image" ? (
                  <ImageSection
                    object={single}
                    disabled={single.locked}
                    onApply={(patch) => applyPatch(single.id, patch)}
                    fileName={resolveAssetFileName(snapshot, single.assetId)}
                  />
                ) : null}

                <ObjectStateSection
                  object={single}
                  onToggleVisibility={() =>
                    workflow.toggleObjectVisibility(single.id)
                  }
                  onToggleLock={() => workflow.toggleObjectLock(single.id)}
                />
              </>
            ) : (
              <div style={{ padding: EDITOR_SPACE.lg }}>
                <Callout tone="info">
                  {selectedObjects.length} objects selected. Use the actions above
                  to duplicate or delete them together, or select one object to
                  edit its properties.
                </Callout>
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}

/** One-line geometry summary used as the selection subtitle. */
function describeObjectSummary(
  object: import("@clothing-studio/design-types").DesignObject
): string {
  const round = (value: number): string => String(Math.round(value * 10) / 10);

  if (object.rotationDegrees !== 0) {
    return `${round(object.widthMm)} × ${round(object.heightMm)} mm · ${round(
      object.rotationDegrees
    )}°`;
  }

  return `${round(object.widthMm)} × ${round(object.heightMm)} mm`;
}

function resolveAssetFileName(
  snapshot: EditorSnapshot,
  assetId: string
): string | undefined {
  const asset = snapshot.document.assets.find((candidate) => candidate.id === assetId);
  if (!asset) {
    return undefined;
  }
  if (asset.source.kind === "storage") {
    return asset.source.key;
  }
  const segment = asset.source.url.split("/").pop();
  return segment && segment.length > 0 ? segment : asset.source.url;
}

function InfoPair({ label, value }: { readonly label: string; readonly value: string }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "baseline",
        justifyContent: "space-between",
        gap: 8
      }}
    >
      <span style={{ fontSize: EDITOR_TYPE.micro, color: EDITOR_COLORS.textMuted }}>
        {label}
      </span>
      <span
        style={{
          fontSize: EDITOR_TYPE.caption,
          fontWeight: 550,
          color: EDITOR_COLORS.text,
          textAlign: "right"
        }}
      >
        {value}
      </span>
    </div>
  );
}

function SelectionHeader({
  objects,
  onDuplicate,
  onDelete,
  onCommandError
}: {
  readonly objects: readonly import("@clothing-studio/design-types").DesignObject[];
  readonly onDuplicate: () => boolean;
  readonly onDelete: () => boolean;
  readonly onCommandError?: ((error: CommandError) => void) | undefined;
}) {
  const primary = objects[0];
  const locked = objects.every((object) => object.locked);

  const run = (action: () => boolean): void => {
    if (!action() && onCommandError) {
      // Actions already report their own command errors; nothing else to do.
      return;
    }
  };

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 8,
        padding: `${EDITOR_SPACE.md}px ${EDITOR_SPACE.lg}px`,
        borderBottom: `1px solid ${EDITOR_COLORS.divider}`
      }}
    >
      <div style={{ display: "grid", gap: 1, minWidth: 0 }}>
        <span
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            fontSize: EDITOR_TYPE.caption,
            fontWeight: 650,
            color: EDITOR_COLORS.text
          }}
        >
          {objects.length === 1
            ? primary?.type === "text"
              ? "Text"
              : primary?.type === "image"
                ? "Image"
                : "Shape"
            : `${objects.length} objects`}
          {locked ? (
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 3,
                padding: "1px 6px",
                borderRadius: EDITOR_RADIUS.pill,
                background: EDITOR_COLORS.warningSoft,
                border: `1px solid ${EDITOR_COLORS.warningBorder}`,
                color: "#92400e",
                fontSize: 10,
                fontWeight: 600
              }}
            >
              <EditorIcon name="lock" size={10} />
              Locked
            </span>
          ) : null}
        </span>
        <span
          style={{
            fontSize: 10,
            color: EDITOR_COLORS.textMuted,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap"
          }}
          title={objects.length === 1 ? primary?.id : undefined}
        >
          {objects.length === 1
            ? primary
              ? describeObjectSummary(primary)
              : ""
            : "Multiple selection"}
        </span>
      </div>

      <div style={{ display: "flex", gap: 4, flexShrink: 0 }}>
        <button
          type="button"
          className="cs-btn"
          data-variant="outline"
          aria-label="Duplicate selection"
          disabled={locked}
          onClick={() => run(onDuplicate)}
          style={{ width: 34, minWidth: 34, height: 30, padding: 0 }}
        >
          <EditorIcon name="duplicate" size={14} />
        </button>
        <button
          type="button"
          className="cs-btn"
          data-variant="outline"
          aria-label="Delete selection"
          disabled={locked}
          onClick={() => run(onDelete)}
          style={{
            width: 34,
            minWidth: 34,
            height: 30,
            padding: 0,
            color: EDITOR_COLORS.danger
          }}
        >
          <EditorIcon name="trash" size={14} />
        </button>
      </div>
    </div>
  );
}

function ObjectStateSection({
  object,
  onToggleVisibility,
  onToggleLock
}: {
  readonly object: import("@clothing-studio/design-types").DesignObject;
  readonly onToggleVisibility: () => void;
  readonly onToggleLock: () => void;
}) {
  return (
    <InspectorSection title="State">
      <div style={{ display: "grid", gap: 4 }}>
        <StateToggle
          label="Visible"
          description="Hidden objects stay in the design and in the layer list."
          active={object.visible}
          icon={object.visible ? "eye" : "eye-off"}
          onClick={onToggleVisibility}
        />
        <StateToggle
          label="Locked"
          description="Locked objects cannot be moved or edited until unlocked."
          active={object.locked}
          icon={object.locked ? "lock" : "unlock"}
          onClick={onToggleLock}
        />
      </div>
    </InspectorSection>
  );
}

function StateToggle({
  label,
  description,
  active,
  icon,
  onClick
}: {
  readonly label: string;
  readonly description: string;
  readonly active: boolean;
  readonly icon: "eye" | "eye-off" | "lock" | "unlock";
  readonly onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={active}
      aria-label={label}
      onClick={onClick}
      className="cs-row"
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        padding: "8px 10px",
        border: `1px solid ${EDITOR_COLORS.border}`,
        borderRadius: EDITOR_RADIUS.md
      }}
    >
      <EditorIcon
        name={icon}
        size={15}
        color={active ? EDITOR_COLORS.accent : EDITOR_COLORS.textMuted}
      />
      <span style={{ display: "grid", gap: 1, minWidth: 0, textAlign: "left" }}>
        <span style={{ fontSize: EDITOR_TYPE.caption, fontWeight: 550 }}>{label}</span>
        <span style={{ fontSize: 10, lineHeight: 1.4, color: EDITOR_COLORS.textMuted }}>
          {description}
        </span>
      </span>
      <span
        aria-hidden="true"
        style={{
          marginLeft: "auto",
          width: 26,
          height: 15,
          borderRadius: EDITOR_RADIUS.pill,
          background: active ? EDITOR_COLORS.accent : EDITOR_COLORS.borderStrong,
          position: "relative",
          transition: "background-color 120ms ease",
          flexShrink: 0
        }}
      >
        <span
          style={{
            position: "absolute",
            top: 2,
            left: active ? 13 : 2,
            width: 11,
            height: 11,
            borderRadius: "50%",
            background: "#ffffff",
            transition: "left 120ms ease"
          }}
        />
      </span>
    </button>
  );
}

export type { DropTarget };
