import { useCallback, useEffect, useId, useState } from "react";
import type { DesignObject } from "@clothing-studio/design-types";
import type { ObjectUpdatePatch } from "@clothing-studio/canvas-core";
import {
  EDITOR_COLORS,
  EDITOR_RADIUS,
  EDITOR_SPACE,
  EDITOR_TYPE
} from "../ui/tokens";
import { InspectorSection } from "../ui/primitives";

export interface PositionSectionProps {
  readonly object: DesignObject;
  readonly disabled: boolean;
  readonly onApply: (patch: ObjectUpdatePatch) => void;
  readonly showSize: boolean;
}

interface DraftState {
  readonly x: string;
  readonly y: string;
  readonly width: string;
  readonly height: string;
  readonly rotation: string;
}

function toDraft(object: DesignObject): DraftState {
  return {
    x: round(object.xMm),
    y: round(object.yMm),
    width: round(object.widthMm),
    height: round(object.heightMm),
    rotation: round(object.rotationDegrees)
  };
}

function round(value: number): string {
  return String(Math.round(value * 10) / 10);
}

function parse(value: string): number | undefined {
  if (value.trim().length === 0) {
    return undefined;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

/**
 * Position, size, and rotation editor for one selected object.
 *
 * Values are local drafts committed on Enter or blur, so typing never floods
 * the undo history with one entry per keystroke. Geometry is expressed in the
 * saved document's millimetres.
 */
export function PositionSection({
  object,
  disabled,
  onApply,
  showSize
}: PositionSectionProps) {
  const fieldId = useId();
  const [draft, setDraft] = useState<DraftState>(() => toDraft(object));

  useEffect(() => {
    setDraft(toDraft(object));
  }, [object]);

  const commit = useCallback(
    (field: keyof DraftState): void => {
      const value = parse(draft[field]);
      if (value === undefined) {
        setDraft(toDraft(object));
        return;
      }

      const patch: ObjectUpdatePatch = {};

      if (field === "x" && value !== object.xMm) {
        patch.xMm = value;
      } else if (field === "y" && value !== object.yMm) {
        patch.yMm = value;
      } else if (field === "width" && value > 0 && value !== object.widthMm) {
        patch.widthMm = value;
      } else if (field === "height" && value > 0 && value !== object.heightMm) {
        patch.heightMm = value;
      } else if (field === "rotation" && value !== object.rotationDegrees) {
        patch.rotationDegrees = value;
      }

      if (Object.keys(patch).length === 0) {
        setDraft(toDraft(object));
        return;
      }

      onApply(patch);
    },
    [draft, object, onApply]
  );

  const renderField = (field: keyof DraftState, label: string) => {
    const id = `${fieldId}-${field}`;

    return (
      <label
        key={field}
        htmlFor={id}
        style={{ display: "grid", gap: 2, minWidth: 0 }}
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
          {label}
        </span>
        <input
          id={id}
          inputMode="decimal"
          aria-label={`${label} in millimetres`}
          value={draft[field]}
          disabled={disabled}
          onChange={(event) =>
            setDraft((previous) => ({
              ...previous,
              [field]: event.target.value
            }))
          }
          onBlur={() => commit(field)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              event.currentTarget.blur();
            }
          }}
          style={{
            width: "100%",
            minWidth: 0,
            height: 32,
            padding: "0 8px",
            border: `1px solid ${EDITOR_COLORS.border}`,
            borderRadius: EDITOR_RADIUS.sm,
            background: disabled ? EDITOR_COLORS.surfaceMuted : EDITOR_COLORS.surface,
            color: EDITOR_COLORS.text,
            fontSize: EDITOR_TYPE.caption,
            fontVariantNumeric: "tabular-nums"
          }}
        />
      </label>
    );
  };

  return (
    <InspectorSection
      title="Position & size"
      action={
        <span
          style={{
            fontSize: 10,
            fontWeight: 600,
            letterSpacing: "0.04em",
            textTransform: "uppercase",
            color: EDITOR_COLORS.textMuted
          }}
        >
          mm
        </span>
      }
    >
      <div style={{ display: "grid", gap: 6 }}>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: showSize
              ? "repeat(2, minmax(0, 1fr))"
              : "repeat(2, minmax(0, 1fr))",
            gap: 6
          }}
        >
          {renderField("x", "X")}
          {renderField("y", "Y")}
        </div>
        {showSize ? (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
              gap: 6
            }}
          >
            {renderField("width", "W")}
            {renderField("height", "H")}
          </div>
        ) : null}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
            gap: 6
          }}
        >
          {renderField("rotation", "Rotation")}
        </div>
      </div>
      <p
        style={{
          margin: 0,
          fontSize: 10,
          lineHeight: 1.45,
          color: EDITOR_COLORS.textMuted
        }}
      >
        Measured from the print area's top-left corner.
      </p>
    </InspectorSection>
  );
}

export const POSITION_SECTION_SPACING = EDITOR_SPACE.sm;
