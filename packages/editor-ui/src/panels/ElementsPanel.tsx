import { useMemo, useState } from "react";
import { EditorIcon, type EditorIconName } from "../ui/icons";
import {
  EDITOR_COLORS,
  EDITOR_RADIUS,
  EDITOR_SPACE,
  EDITOR_TYPE
} from "../ui/tokens";
import { EmptyState, PanelHeading } from "../ui/primitives";
import { SHAPE_PRESETS, type ShapePreset } from "../workflow/createShapeObject";

export interface ElementsPanelProps {
  readonly onInsertPreset: (presetIndex: number) => void;
  readonly onBeginDragPreset:
    | ((presetIndex: number, event: React.PointerEvent<HTMLElement>) => void)
    | undefined;
  readonly draggingPresetIndex: number | undefined;
  readonly canInsert: boolean;
  readonly unavailableReason: string | undefined;
}

interface ElementEntry {
  readonly presetIndex: number;
  readonly preset: ShapePreset;
  readonly group: "Basic shapes" | "Frames";
  readonly icon: EditorIconName;
  readonly keywords: string;
}

const ELEMENT_ENTRIES: readonly ElementEntry[] = SHAPE_PRESETS.map(
  (preset, presetIndex) => {
    const entry: Omit<ElementEntry, "group" | "icon" | "keywords"> & {
      group: ElementEntry["group"];
      icon: EditorIconName;
      keywords: string;
    } =
      preset.kind === "ellipse"
        ? {
            presetIndex,
            preset,
            group: "Basic shapes",
            icon: preset.aspectRatio === 1 ? "circle" : "circle",
            keywords: "circle oval round ellipse dot badge"
          }
        : {
            presetIndex,
            preset,
            group: preset.strokeWidthMm > 0 ? "Frames" : "Basic shapes",
            icon: "rectangle",
            keywords:
              preset.strokeWidthMm > 0
                ? "frame box outline border stroke"
                : "square rectangle block panel banner"
          };

    return entry;
  }
);

export function ElementsPanel({
  onInsertPreset,
  onBeginDragPreset,
  draggingPresetIndex,
  canInsert,
  unavailableReason
}: ElementsPanelProps) {
  const [query, setQuery] = useState("");

  const results = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (normalized.length === 0) {
      return ELEMENT_ENTRIES;
    }

    return ELEMENT_ENTRIES.filter((entry) =>
      `${entry.preset.label} ${entry.keywords}`.toLowerCase().includes(normalized)
    );
  }, [query]);

  const groups = useMemo(() => {
    const grouped = new Map<string, ElementEntry[]>();
    for (const entry of results) {
      const list = grouped.get(entry.group);
      if (list) {
        list.push(entry);
      } else {
        grouped.set(entry.group, [entry]);
      }
    }
    return [...grouped.entries()];
  }, [results]);

  return (
    <div style={{ display: "grid", alignContent: "start" }}>
      <PanelHeading
        title="Elements"
        description="Add shapes to the active print area."
      />

      <div style={{ display: "grid", gap: EDITOR_SPACE.md, padding: EDITOR_SPACE.lg }}>
        <label style={{ display: "grid", gap: 4 }}>
          <span className="cs-visually-hidden">Search elements</span>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              height: 34,
              padding: "0 10px",
              border: `1px solid ${EDITOR_COLORS.border}`,
              borderRadius: EDITOR_RADIUS.md,
              background: EDITOR_COLORS.surface
            }}
          >
            <EditorIcon name="search" size={15} color={EDITOR_COLORS.textMuted} />
            <input
              value={query}
              placeholder="Search elements"
              aria-label="Search elements"
              onChange={(event) => setQuery(event.target.value)}
              style={{
                flex: "1 1 auto",
                minWidth: 0,
                border: 0,
                outline: 0,
                background: "transparent",
                fontSize: EDITOR_TYPE.control,
                color: EDITOR_COLORS.text
              }}
            />
            {query.length > 0 ? (
              <button
                type="button"
                aria-label="Clear search"
                className="cs-btn"
                onClick={() => setQuery("")}
                style={{ width: 22, height: 22, padding: 0, color: EDITOR_COLORS.textMuted }}
              >
                <EditorIcon name="close" size={13} />
              </button>
            ) : null}
          </div>
        </label>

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

        {groups.length === 0 ? (
          <EmptyState
            icon="search"
            title="No elements match"
            description={`Nothing matches “${query.trim()}”. Try “circle”, “frame”, or clear the search.`}
            compact
          />
        ) : (
          groups.map(([groupName, entries]) => (
            <section key={groupName} style={{ display: "grid", gap: 6 }}>
              <h3
                style={{
                  margin: 0,
                  fontSize: EDITOR_TYPE.micro,
                  fontWeight: 650,
                  letterSpacing: "0.04em",
                  textTransform: "uppercase",
                  color: EDITOR_COLORS.textMuted
                }}
              >
                {groupName}
              </h3>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                  gap: 6
                }}
              >
                {entries.map((entry) => {
                  const dragging = draggingPresetIndex === entry.presetIndex;

                  return (
                    <button
                      key={`${entry.presetIndex}-${entry.preset.label}`}
                      type="button"
                      disabled={!canInsert}
                      className="cs-row"
                      data-dragging={dragging ? "true" : undefined}
                      aria-label={`Add ${entry.preset.label.toLowerCase()}`}
                      title={entry.preset.description}
                      onPointerDown={
                        onBeginDragPreset && canInsert
                          ? (event) => onBeginDragPreset(entry.presetIndex, event)
                          : undefined
                      }
                      onClick={() => {
                        if (!dragging) {
                          onInsertPreset(entry.presetIndex);
                        }
                      }}
                      style={{
                        display: "grid",
                        gap: 6,
                        padding: 8,
                        border: `1px solid ${dragging ? EDITOR_COLORS.accent : EDITOR_COLORS.border}`,
                        borderRadius: EDITOR_RADIUS.lg,
                        background: dragging
                          ? EDITOR_COLORS.accentSoft
                          : EDITOR_COLORS.surface,
                        cursor: canInsert ? "grab" : "not-allowed",
                        opacity: canInsert ? 1 : 0.6,
                        touchAction: "none"
                      }}
                    >
                      <span
                        aria-hidden="true"
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          height: 56,
                          borderRadius: EDITOR_RADIUS.md,
                          background: EDITOR_COLORS.surfaceMuted,
                          border: `1px solid ${EDITOR_COLORS.divider}`
                        }}
                      >
                        <ShapePreview preset={entry.preset} />
                      </span>
                      <span
                        style={{
                          fontSize: EDITOR_TYPE.caption,
                          fontWeight: 550,
                          color: EDITOR_COLORS.text,
                          lineHeight: 1.2
                        }}
                      >
                        {entry.preset.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          ))
        )}

        <p
          style={{
            margin: 0,
            fontSize: EDITOR_TYPE.micro,
            lineHeight: 1.5,
            color: EDITOR_COLORS.textMuted
          }}
        >
          Click to place in the centre of the print area, or drag onto the
          artboard to position it.
        </p>
      </div>
    </div>
  );
}

/** Small proportional preview of a shape preset, drawn with CSS only. */
function ShapePreview({ preset }: { readonly preset: ShapePreset }) {
  const isEllipse = preset.kind === "ellipse";
  const width = preset.aspectRatio >= 1 ? 34 : 34 * preset.aspectRatio;
  const height = preset.aspectRatio >= 1 ? 34 / preset.aspectRatio : 34;

  return (
    <span
      aria-hidden="true"
      style={{
        width,
        height,
        background: preset.fill,
        border:
          preset.stroke !== undefined && preset.strokeWidthMm > 0
            ? `2px solid ${preset.stroke}`
            : "none",
        borderRadius: isEllipse ? "50%" : 3
      }}
    />
  );
}
