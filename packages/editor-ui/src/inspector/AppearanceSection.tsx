import { useId } from "react";
import type { DesignObject } from "@clothing-studio/design-types";
import type { ObjectUpdatePatch } from "@clothing-studio/canvas-core";
import {
  EDITOR_COLORS,
  EDITOR_CONTROL,
  EDITOR_RADIUS,
  EDITOR_TYPE
} from "../ui/tokens";
import { InspectorSection } from "../ui/primitives";

export interface AppearanceSectionProps {
  readonly object: DesignObject;
  readonly disabled: boolean;
  readonly onApply: (patch: ObjectUpdatePatch) => void;
}

/**
 * Fill, stroke, and opacity for shapes; opacity for text and image objects.
 * Stroke can be removed entirely (the canonical schema has no nullable stroke,
 * so removal deletes the property through the supported `stroke: null` patch).
 */
export function AppearanceSection({
  object,
  disabled,
  onApply
}: AppearanceSectionProps) {
  const fieldId = useId();
  const opacityPercent = Math.round(object.opacity * 100);

  return (
    <InspectorSection title="Appearance">
      {object.type === "shape" ? (
        <div style={{ display: "grid", gap: 8 }}>
          <ColorRow
            id={`${fieldId}-fill`}
            label="Fill"
            value={object.fill}
            disabled={disabled}
            onChange={(value) => onApply({ fill: value })}
          />
          <ColorRow
            id={`${fieldId}-stroke`}
            label="Stroke"
            value={object.stroke ?? ""}
            disabled={disabled}
            allowNone
            onChange={(value) =>
              onApply(
                value === ""
                  ? { stroke: null, strokeWidthMm: 0 }
                  : {
                      stroke: value.toUpperCase(),
                      strokeWidthMm:
                        object.strokeWidthMm > 0 ? object.strokeWidthMm : 1.5
                    }
              )
            }
          />
          {object.stroke !== undefined ? (
            <label
              htmlFor={`${fieldId}-stroke-width`}
              style={{ display: "grid", gap: 2 }}
            >
              <span
                style={{
                  fontSize: 10,
                  fontWeight: 600,
                  letterSpacing: "0.02em",
                  textTransform: "uppercase",
                  color: EDITOR_COLORS.textMuted
                }}
              >
                Stroke width (mm)
              </span>
              <input
                id={`${fieldId}-stroke-width`}
                type="number"
                min={0}
                step={0.25}
                value={Number(object.strokeWidthMm.toFixed(2))}
                disabled={disabled}
                onChange={(event) => {
                  const value = Number(event.target.value);
                  if (Number.isFinite(value) && value >= 0) {
                    onApply({ strokeWidthMm: value });
                  }
                }}
                style={numberInputStyle(disabled)}
              />
            </label>
          ) : null}
        </div>
      ) : (
        <p
          style={{
            margin: 0,
            fontSize: EDITOR_TYPE.micro,
            lineHeight: 1.5,
            color: EDITOR_COLORS.textMuted
          }}
        >
          {object.type === "text"
            ? "Text colour is controlled in the Typography section."
            : "Image appearance follows the source file."}
        </p>
      )}

      <label htmlFor={`${fieldId}-opacity`} style={{ display: "grid", gap: 2 }}>
        <span
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontSize: 10,
            fontWeight: 600,
            letterSpacing: "0.02em",
            textTransform: "uppercase",
            color: EDITOR_COLORS.textMuted
          }}
        >
          <span>Opacity</span>
          <span style={{ textTransform: "none", letterSpacing: 0 }}>{opacityPercent}%</span>
        </span>
        <input
          id={`${fieldId}-opacity`}
          type="range"
          min={0}
          max={100}
          step={1}
          value={opacityPercent}
          disabled={disabled}
          aria-valuetext={`${opacityPercent} percent`}
          onChange={(event) => {
            const value = Number(event.target.value);
            if (Number.isFinite(value)) {
              onApply({ opacity: value / 100 });
            }
          }}
          style={{ width: "100%", height: 20 }}
        />
      </label>
    </InspectorSection>
  );
}

function numberInputStyle(disabled: boolean) {
  return {
    width: "100%",
    minWidth: 0,
    height: EDITOR_CONTROL.regularHeight,
    padding: "0 8px",
    border: `1px solid ${EDITOR_COLORS.border}`,
    borderRadius: EDITOR_RADIUS.sm,
    background: disabled ? EDITOR_COLORS.surfaceMuted : EDITOR_COLORS.surface,
    color: EDITOR_COLORS.text,
    fontSize: EDITOR_TYPE.caption,
    fontVariantNumeric: "tabular-nums" as const
  };
}

function ColorRow({
  id,
  label,
  value,
  disabled,
  onChange,
  allowNone
}: {
  readonly id: string;
  readonly label: string;
  readonly value: string;
  readonly disabled: boolean;
  readonly onChange: (value: string) => void;
  readonly allowNone?: boolean | undefined;
}) {
  return (
    <div style={{ display: "grid", gap: 2 }}>
      <label
        htmlFor={id}
        style={{
          fontSize: 10,
          fontWeight: 600,
          letterSpacing: "0.02em",
          textTransform: "uppercase",
          color: EDITOR_COLORS.textMuted
        }}
      >
        {label}
      </label>
      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
        {allowNone ? (
          <button
            type="button"
            aria-label="No stroke"
            aria-pressed={value === ""}
            disabled={disabled}
            onClick={() => onChange("")}
            style={{
              width: 26,
              height: 26,
              padding: 0,
              flex: "0 0 auto",
              borderRadius: EDITOR_RADIUS.sm,
              border:
                value === ""
                  ? `2px solid ${EDITOR_COLORS.accent}`
                  : `1px solid ${EDITOR_COLORS.border}`,
              background: "#ffffff",
              cursor: disabled ? "not-allowed" : "pointer",
              position: "relative"
            }}
          >
            <span
              aria-hidden="true"
              style={{
                position: "absolute",
                inset: 3,
                borderTop: `1.5px solid ${EDITOR_COLORS.textMuted}`,
                transform: "rotate(-45deg)",
                transformOrigin: "center"
              }}
            />
          </button>
        ) : null}
        <input
          id={id}
          type="color"
          aria-label={label}
          value={value === "" ? "#ffffff" : value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
          style={{ width: 34, height: 26, flex: "0 0 auto" }}
        />
        <span
          style={{
            fontSize: EDITOR_TYPE.micro,
            color: EDITOR_COLORS.textMuted,
            fontVariantNumeric: "tabular-nums"
          }}
        >
          {value === "" ? "None" : value.toUpperCase()}
        </span>
      </div>
    </div>
  );
}
