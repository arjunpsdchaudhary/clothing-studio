import { useMemo } from "react";
import type { EditorEngine } from "@clothing-studio/canvas-core";
import { useEditorSnapshot } from "../engine/useEditorSnapshot";
import {
  EDITOR_COLORS,
  EDITOR_RADIUS,
  EDITOR_SPACE,
  EDITOR_TYPE
} from "../ui/tokens";
import { PanelHeading, InspectorSection } from "../ui/primitives";
import { DocumentNameField } from "./DocumentNameField";
import type { EditorIconName } from "../ui/icons";

export interface DesignPanelProps {
  readonly engine: EditorEngine;
  readonly onFitView?: (() => void) | undefined;
  readonly onCommandError?:
    | ((error: import("@clothing-studio/canvas-core").CommandError) => void)
    | undefined;
}

function formatMm(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded} mm` : `${rounded.toFixed(1)} mm`;
}

function InfoRow({
  label,
  value
}: {
  readonly label: string;
  readonly value: string;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "baseline",
        justifyContent: "space-between",
        gap: EDITOR_SPACE.sm,
        minHeight: 24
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

export function DesignPanel({ engine, onCommandError }: DesignPanelProps) {
  const snapshot = useEditorSnapshot(engine);
  const template = useMemo(() => engine.getGarmentTemplate(), [engine]);

  const activeView = template?.views.find(
    (view) => view.id === snapshot.state.activeViewId
  );
  const activeObjects =
    snapshot.document.views.find(
      (view) => view.id === snapshot.state.activeViewId
    )?.objects ?? [];

  const printAreas = activeView?.printAreas ?? [];

  return (
    <div style={{ display: "grid", alignContent: "start" }}>
      <PanelHeading
        title="Design"
        description="Artwork area and print settings for this garment."
      />

      <div style={{ display: "grid", gap: EDITOR_SPACE.sm, padding: EDITOR_SPACE.lg }}>
        <DocumentNameField engine={engine} onCommandError={onCommandError} />
      </div>

      <InspectorSection title="Garment" collapsible={false}>
        <InfoRow label="Template" value={template?.name ?? "No template"} />
        <InfoRow label="Active view" value={activeView?.name ?? snapshot.state.activeViewId} />
        <InfoRow
          label="Garment size"
          value={
            activeView
              ? `${formatMm(activeView.widthMm)} × ${formatMm(activeView.heightMm)}`
              : "Not available"
          }
        />
        <InfoRow label="Objects in view" value={String(activeObjects.length)} />
      </InspectorSection>

      <InspectorSection
        title="Print areas"
        description="Artwork is placed inside these boundaries. Safe zones keep details away from edges."
        collapsible={false}
      >
        {printAreas.length === 0 ? (
          <p
            style={{
              margin: 0,
              fontSize: EDITOR_TYPE.caption,
              color: EDITOR_COLORS.textMuted
            }}
          >
            The active view has no print areas.
          </p>
        ) : (
          <div style={{ display: "grid", gap: EDITOR_SPACE.sm }}>
            {printAreas.map((area) => {
              const used = activeObjects.filter(
                (object) => object.printAreaId === area.id
              ).length;

              return (
                <div
                  key={area.id}
                  style={{
                    display: "grid",
                    gap: 4,
                    padding: "10px 12px",
                    border: `1px solid ${EDITOR_COLORS.border}`,
                    borderRadius: EDITOR_RADIUS.lg,
                    background: EDITOR_COLORS.surfaceMuted
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 8
                    }}
                  >
                    <span
                      style={{
                        fontSize: EDITOR_TYPE.caption,
                        fontWeight: 650,
                        color: EDITOR_COLORS.text
                      }}
                    >
                      {area.name}
                    </span>
                    <span
                      style={{
                        fontSize: EDITOR_TYPE.micro,
                        color: EDITOR_COLORS.textMuted
                      }}
                    >
                      {used} {used === 1 ? "object" : "objects"}
                    </span>
                  </div>
                  <span
                    style={{
                      fontSize: EDITOR_TYPE.micro,
                      color: EDITOR_COLORS.textSecondary
                    }}
                  >
                    {formatMm(area.widthMm)} × {formatMm(area.heightMm)} · safe zone{" "}
                    {formatMm(area.safeZoneMm.top)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </InspectorSection>

      <InspectorSection
        title="Guides"
        collapsible={false}
        description="Boundaries are canvas guides only and are never printed."
      >
        <GuideLegend
          color={EDITOR_COLORS.printBoundary}
          dash
          label="Print boundary"
          description="Outer edge of the printable area"
        />
        <GuideLegend
          color={EDITOR_COLORS.safeZoneStroke}
          dash
          label="Safe zone"
          description="Keep important details inside this line"
        />
      </InspectorSection>
    </div>
  );
}

function GuideLegend({
  color,
  dash,
  label,
  description
}: {
  readonly color: string;
  readonly dash?: boolean;
  readonly label: string;
  readonly description: string;
}) {
  const icon: EditorIconName = "rectangle";

  return (
    <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
      <span
        aria-hidden="true"
        style={{
          marginTop: 3,
          width: 18,
          height: 12,
          border: `1.5px ${dash ? "dashed" : "solid"} ${color}`,
          borderRadius: 2,
          flexShrink: 0
        }}
      />
      <div style={{ display: "grid", gap: 1, minWidth: 0 }} data-legend-icon={icon}>
        <span style={{ fontSize: EDITOR_TYPE.caption, fontWeight: 550 }}>{label}</span>
        <span style={{ fontSize: EDITOR_TYPE.micro, color: EDITOR_COLORS.textMuted }}>
          {description}
        </span>
      </div>
    </div>
  );
}
