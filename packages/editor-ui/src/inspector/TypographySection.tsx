import { useId } from "react";
import type { TextObject } from "@clothing-studio/design-types";
import type { ObjectUpdatePatch } from "@clothing-studio/canvas-core";
import {
  EDITOR_COLORS,
  EDITOR_CONTROL,
  EDITOR_RADIUS,
  EDITOR_TYPE
} from "../ui/tokens";
import {
  EditorIcon,
  type EditorIconName
} from "../ui/icons";
import { InspectorSection, SegmentedControl } from "../ui/primitives";
import { FONT_FAMILIES } from "../workflow/textPresets";

export interface TypographySectionProps {
  readonly object: TextObject;
  readonly disabled: boolean;
  readonly onApply: (patch: ObjectUpdatePatch) => void;
}

const ALIGN_OPTIONS: readonly {
  readonly value: TextObject["textAlign"];
  readonly icon: EditorIconName;
  readonly label: string;
}[] = [
  { value: "left", icon: "align-left", label: "Align left" },
  { value: "center", icon: "align-center", label: "Align centre" },
  { value: "right", icon: "align-right", label: "Align right" }
];

const COLOR_SWATCHES = [
  "#0f172a",
  "#ffffff",
  "#556074",
  "#dc2626",
  "#ea580c",
  "#ca8a04",
  "#16a34a",
  "#0d9488",
  "#2563eb",
  "#7c3aed",
  "#db2777",
  "#1a2230"
] as const;

/**
 * Typography controls for one text object. Each control dispatches one
 * `update_object` command, so every change is individually undoable and the
 * canvas updates immediately. Text content itself is edited in the dedicated
 * text editor field below so typing stays a local draft.
 */
export function TypographySection({
  object,
  disabled,
  onApply
}: TypographySectionProps) {
  const fieldId = useId();

  const fontOptions = fontFamiliesWith(object.fontFamily);
  const alignValue = object.textAlign;

  return (
    <InspectorSection
      title="Typography"
      action={
        <div style={{ display: "flex", gap: 2 }}>
          <ToggleIconButton
            label="Bold"
            icon="type"
            pressed={object.bold}
            disabled={disabled}
            onClick={() => onApply({ bold: !object.bold })}
            glyphWeight={800}
          />
          <ToggleIconButton
            label="Italic"
            icon="type"
            pressed={object.italic}
            disabled={disabled}
            onClick={() => onApply({ italic: !object.italic })}
            italic
          />
        </div>
      }
    >
      <label htmlFor={`${fieldId}-font`} style={{ display: "grid", gap: 2 }}>
        <span
          style={{
            fontSize: 10,
            fontWeight: 600,
            letterSpacing: "0.02em",
            textTransform: "uppercase",
            color: EDITOR_COLORS.textMuted
          }}
        >
          Font
        </span>
        <select
          id={`${fieldId}-font`}
          value={object.fontFamily}
          disabled={disabled}
          onChange={(event) => onApply({ fontFamily: event.target.value })}
          style={{
            width: "100%",
            minWidth: 0,
            height: EDITOR_CONTROL.regularHeight,
            padding: "0 8px",
            border: `1px solid ${EDITOR_COLORS.border}`,
            borderRadius: EDITOR_RADIUS.sm,
            background: disabled ? EDITOR_COLORS.surfaceMuted : EDITOR_COLORS.surface,
            color: EDITOR_COLORS.text,
            fontSize: EDITOR_TYPE.caption
          }}
        >
          {fontOptions.map((font) => (
            <option key={font} value={font} style={{ fontFamily: font }}>
              {font}
            </option>
          ))}
        </select>
      </label>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
        <label htmlFor={`${fieldId}-size`} style={{ display: "grid", gap: 2 }}>
          <span
            style={{
              fontSize: 10,
              fontWeight: 600,
              letterSpacing: "0.02em",
              textTransform: "uppercase",
              color: EDITOR_COLORS.textMuted
            }}
          >
            Size (mm)
          </span>
          <input
            id={`${fieldId}-size`}
            type="number"
            min={0.1}
            step={0.5}
            value={Number(object.fontSizeMm.toFixed(1))}
            disabled={disabled}
            onChange={(event) => {
              const value = Number(event.target.value);
              if (Number.isFinite(value) && value > 0) {
                onApply({ fontSizeMm: value });
              }
            }}
            style={{
              width: "100%",
              minWidth: 0,
              height: EDITOR_CONTROL.regularHeight,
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

        <div style={{ display: "grid", gap: 2 }}>
          <span
            style={{
              fontSize: 10,
              fontWeight: 600,
              letterSpacing: "0.02em",
              textTransform: "uppercase",
              color: EDITOR_COLORS.textMuted
            }}
          >
            Colour
          </span>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <input
              type="color"
              aria-label="Text colour"
              value={object.color}
              disabled={disabled}
              onChange={(event) => onApply({ color: event.target.value })}
              style={{
                width: 34,
                height: EDITOR_CONTROL.regularHeight,
                flex: "0 0 auto"
              }}
            />
            <span
              style={{
                fontSize: EDITOR_TYPE.micro,
                color: EDITOR_COLORS.textMuted,
                textTransform: "uppercase",
                fontVariantNumeric: "tabular-nums"
              }}
            >
              {object.color}
            </span>
          </div>
        </div>
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
        {COLOR_SWATCHES.map((color) => (
          <button
            key={color}
            type="button"
            aria-label={`Set colour ${color}`}
            aria-pressed={object.color.toLowerCase() === color}
            disabled={disabled}
            onClick={() => onApply({ color })}
            style={{
              width: 22,
              height: 22,
              padding: 0,
              borderRadius: EDITOR_RADIUS.sm,
              border:
                object.color.toLowerCase() === color
                  ? `2px solid ${EDITOR_COLORS.accent}`
                  : `1px solid ${EDITOR_COLORS.border}`,
              background: color,
              cursor: disabled ? "not-allowed" : "pointer"
            }}
          />
        ))}
      </div>

      <div style={{ display: "grid", gap: 2 }}>
        <span
          style={{
            fontSize: 10,
            fontWeight: 600,
            letterSpacing: "0.02em",
            textTransform: "uppercase",
            color: EDITOR_COLORS.textMuted
          }}
        >
          Alignment
        </span>
        <SegmentedControl
          ariaLabel="Text alignment"
          value={alignValue}
          disabled={disabled}
          options={ALIGN_OPTIONS.map((option) => ({
            value: option.value,
            label: option.label.replace("Align ", ""),
            icon: option.icon
          }))}
          onChange={(value) => onApply({ textAlign: value })}
        />
      </div>
    </InspectorSection>
  );
}

function fontFamiliesWith(current: string): string[] {
  if (FONT_FAMILIES.includes(current)) {
    return [...FONT_FAMILIES];
  }
  return [current, ...FONT_FAMILIES];
}

interface ToggleIconButtonProps {
  readonly label: string;
  readonly icon: EditorIconName;
  readonly pressed: boolean;
  readonly disabled: boolean;
  readonly onClick: () => void;
  readonly glyphWeight?: number | undefined;
  readonly italic?: boolean | undefined;
}

function ToggleIconButton({
  label,
  pressed,
  disabled,
  onClick,
  glyphWeight,
  italic
}: ToggleIconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        width: 30,
        height: 26,
        padding: 0,
        borderRadius: EDITOR_RADIUS.sm,
        border: `1px solid ${pressed ? EDITOR_COLORS.accentBorder : "transparent"}`,
        background: pressed ? EDITOR_COLORS.accentSoft : "transparent",
        color: pressed ? EDITOR_COLORS.accent : EDITOR_COLORS.textSecondary,
        fontFamily: "Georgia, serif",
        fontSize: 15,
        fontWeight: glyphWeight ?? 500,
        fontStyle: italic ? "italic" : "normal",
        cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.5 : 1
      }}
    >
      {label === "Bold" ? "B" : "I"}
    </button>
  );
}

/** Text content field with local draft commit (Enter inserts a line break). */
export function TextContentField({
  object,
  disabled,
  onApply
}: {
  readonly object: TextObject;
  readonly disabled: boolean;
  readonly onApply: (content: string) => void;
}) {
  const id = useId();

  return (
    <div style={{ display: "grid", gap: 4 }}>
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
        Content
      </label>
      <textarea
        id={id}
        aria-label="Text content"
        value={object.content}
        disabled={disabled}
        maxLength={10000}
        rows={3}
        onChange={(event) => onApply(event.target.value)}
        style={{
          width: "100%",
          minWidth: 0,
          minHeight: 64,
          padding: "8px 10px",
          border: `1px solid ${EDITOR_COLORS.border}`,
          borderRadius: EDITOR_RADIUS.md,
          background: disabled ? EDITOR_COLORS.surfaceMuted : EDITOR_COLORS.surface,
          color: EDITOR_COLORS.text,
          fontSize: EDITOR_TYPE.caption,
          lineHeight: 1.5,
          resize: "vertical"
        }}
      />
      <p
        style={{
          display: "flex",
          alignItems: "center",
          gap: 4,
          margin: 0,
          fontSize: 10,
          color: EDITOR_COLORS.textMuted
        }}
      >
        <EditorIcon name="info" size={11} />
        Text is clipped to its box. Resize the box on the canvas to fit more.
      </p>
    </div>
  );
}
