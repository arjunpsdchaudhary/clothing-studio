import type { CSSProperties } from "react";
import { EditorIcon } from "../ui/icons";
import {
  EDITOR_COLORS,
  EDITOR_RADIUS,
  EDITOR_SPACE,
  EDITOR_TYPE
} from "../ui/tokens";
import { PanelHeading } from "../ui/primitives";
import { TEXT_PRESETS } from "../workflow/textPresets";

export interface TextPanelProps {
  readonly onAddPreset: (presetId: string) => void;
  readonly onBeginDragPreset:
    | ((presetId: string, event: React.PointerEvent<HTMLElement>) => void)
    | undefined;
  readonly draggingPresetId: string | undefined;
  readonly canInsert: boolean;
  readonly unavailableReason: string | undefined;
  readonly hasSingleTextSelection: boolean;
}

const presetButtonStyle: CSSProperties = {
  display: "grid",
  gap: 2,
  width: "100%",
  padding: "10px 12px",
  border: `1px solid ${EDITOR_COLORS.border}`,
  borderRadius: EDITOR_RADIUS.lg,
  background: EDITOR_COLORS.surface,
  textAlign: "left",
  cursor: "grab",
  touchAction: "none"
};

export function TextPanel({
  onAddPreset,
  onBeginDragPreset,
  draggingPresetId,
  canInsert,
  unavailableReason,
  hasSingleTextSelection
}: TextPanelProps) {
  return (
    <div style={{ display: "grid", alignContent: "start" }}>
      <PanelHeading
        title="Text"
        description="Add text, then style it in the inspector."
      />

      <div style={{ display: "grid", gap: EDITOR_SPACE.md, padding: EDITOR_SPACE.lg }}>
        {unavailableReason ? (
          <p
            style={{
              margin: 0,
              padding: "8px 10px",
              borderRadius: EDITOR_RADIUS.md,
              background: EDITOR_COLORS.warningSoft,
              border: `1px solid ${EDITOR_COLORS.warningBorder}`,
              color: "#92400e",
              fontSize: EDITOR_TYPE.micro,
              lineHeight: 1.5
            }}
          >
            {unavailableReason}
          </p>
        ) : null}

        <div style={{ display: "grid", gap: 6 }}>
          {TEXT_PRESETS.map((preset) => {
            const dragging = draggingPresetId === preset.id;

            return (
              <button
                key={preset.id}
                type="button"
                disabled={!canInsert}
                className="cs-row"
                aria-label={`Add ${preset.label.toLowerCase()}`}
                onPointerDown={
                  onBeginDragPreset && canInsert
                    ? (event) => onBeginDragPreset(preset.id, event)
                    : undefined
                }
                onClick={() => {
                  if (!dragging) {
                    onAddPreset(preset.id);
                  }
                }}
                style={{
                  ...presetButtonStyle,
                  borderColor: dragging
                    ? EDITOR_COLORS.accent
                    : EDITOR_COLORS.border,
                  background: dragging
                    ? EDITOR_COLORS.accentSoft
                    : EDITOR_COLORS.surface,
                  opacity: canInsert ? 1 : 0.6,
                  cursor: canInsert ? "grab" : "not-allowed"
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    fontSize:
                      preset.id === "heading"
                        ? 19
                        : preset.id === "subheading"
                          ? 15
                          : preset.id === "quote"
                            ? 16
                            : preset.id === "caption"
                              ? 11
                              : 13,
                    lineHeight: 1.35,
                    fontWeight: preset.bold ? 700 : 500,
                    fontStyle: preset.italic ? "italic" : "normal",
                    color:
                      preset.id === "caption"
                        ? EDITOR_COLORS.textMuted
                        : EDITOR_COLORS.text,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap"
                  }}
                >
                  {preset.sample}
                </span>
                <span
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 8
                  }}
                >
                  <span
                    style={{
                      fontSize: EDITOR_TYPE.micro,
                      color: EDITOR_COLORS.textMuted,
                      fontWeight: 500
                    }}
                  >
                    {preset.label}
                  </span>
                  <EditorIcon
                    name="plus"
                    size={13}
                    color={EDITOR_COLORS.textMuted}
                  />
                </span>
              </button>
            );
          })}
        </div>

        <div
          style={{
            display: "flex",
            gap: 8,
            padding: "10px 12px",
            borderRadius: EDITOR_RADIUS.md,
            border: `1px solid ${EDITOR_COLORS.divider}`,
            background: EDITOR_COLORS.surfaceMuted
          }}
        >
          <EditorIcon
            name="info"
            size={15}
            color={EDITOR_COLORS.textMuted}
            style={{ marginTop: 1 }}
          />
          <p
            style={{
              margin: 0,
              fontSize: EDITOR_TYPE.micro,
              lineHeight: 1.5,
              color: EDITOR_COLORS.textSecondary
            }}
          >
            {hasSingleTextSelection
              ? "Style the selected text with the Typography section in the inspector."
              : "Select a text object to edit its content, font, size, colour, and alignment in the inspector."}
          </p>
        </div>

        <p
          style={{
            margin: 0,
            fontSize: EDITOR_TYPE.micro,
            lineHeight: 1.5,
            color: EDITOR_COLORS.textMuted
          }}
        >
          Fonts use families already available on this device. Custom font
          upload is not implemented.
        </p>
      </div>
    </div>
  );
}

export const TEXT_PANEL_DRAG_PREFIX = "text-preset:";

/** Small helper so ids stay stable for DOM/tests without leaking strings. */
export function textPresetButtonId(presetId: string): string {
  return `${TEXT_PANEL_DRAG_PREFIX}${presetId}`;
}
