import type { ImageObject } from "@clothing-studio/design-types";
import type { ObjectUpdatePatch } from "@clothing-studio/canvas-core";
import { EDITOR_COLORS, EDITOR_TYPE } from "../ui/tokens";
import { InspectorSection, SegmentedControl } from "../ui/primitives";

export interface ImageSectionProps {
  readonly object: ImageObject;
  readonly disabled: boolean;
  readonly fileName: string | undefined;
  readonly onApply: (patch: ObjectUpdatePatch) => void;
}

const FIT_OPTIONS = [
  { value: "contain" as const, label: "Contain" },
  { value: "cover" as const, label: "Cover" },
  { value: "stretch" as const, label: "Stretch" }
];

export function ImageSection({
  object,
  disabled,
  fileName,
  onApply
}: ImageSectionProps) {
  return (
    <InspectorSection title="Image">
      <div style={{ display: "grid", gap: 1 }}>
        <span
          style={{
            fontSize: EDITOR_TYPE.caption,
            fontWeight: 550,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap"
          }}
        >
          {fileName ?? "Design asset"}
        </span>
        <code
          style={{
            fontSize: 10,
            color: EDITOR_COLORS.textMuted,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap"
          }}
        >
          {object.assetId}
        </code>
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
          Fit
        </span>
        <SegmentedControl
          ariaLabel="Image fit"
          value={object.fit}
          disabled={disabled}
          options={FIT_OPTIONS}
          onChange={(value) => onApply({ fit: value })}
        />
      </div>

      <p
        style={{
          margin: 0,
          fontSize: EDITOR_TYPE.micro,
          lineHeight: 1.5,
          color: EDITOR_COLORS.textMuted
        }}
      >
        Image files are resolved by the host application. If a placeholder is
        shown on the canvas, the asset URL could not be resolved.
      </p>
    </InspectorSection>
  );
}
