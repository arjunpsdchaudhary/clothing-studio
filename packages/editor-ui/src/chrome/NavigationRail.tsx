import { EDITOR_SECTIONS, type EditorSectionId } from "../panels/sections";
import { EditorIcon } from "../ui/icons";
import { EDITOR_COLORS, EDITOR_RADIUS, EDITOR_SPACE, EDITOR_TYPE } from "../ui/tokens";
import { useTooltip } from "../ui/primitives";

export interface NavigationRailProps {
  readonly activeSection: EditorSectionId | undefined;
  readonly onSelectSection: (section: EditorSectionId) => void;
  readonly compact?: boolean | undefined;
}

/**
 * Compact vertical tool rail. Each section is a 44×44 target with an icon, an
 * accessible name, a hover/focus tooltip, and a clear active state. Sections
 * that are not implemented are marked with a small dot and land on an honest
 * "planned" panel instead of pretending to work.
 */
export function NavigationRail({
  activeSection,
  onSelectSection,
  compact = false
}: NavigationRailProps) {
  const { tooltipProps, tooltipNode } = useTooltip();

  return (
    <nav
      aria-label="Editor tools"
      style={{
        width: compact ? 60 : 68,
        flex: "0 0 auto",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 2,
        padding: `${EDITOR_SPACE.sm}px 0`,
        background: EDITOR_COLORS.surface,
        borderRight: `1px solid ${EDITOR_COLORS.border}`,
        overflowY: "auto",
        overflowX: "hidden"
      }}
    >
      {EDITOR_SECTIONS.map((section) => {
        const active = section.id === activeSection;
        const label = section.label;

        return (
          <button
            key={section.id}
            type="button"
            aria-label={label}
            aria-pressed={active}
            aria-current={active ? "true" : undefined}
            {...tooltipProps(label)}
            onClick={() => onSelectSection(section.id)}
            className="cs-btn"
            style={{
              position: "relative",
              display: "grid",
              justifyItems: "center",
              alignContent: "center",
              gap: 3,
              width: compact ? 52 : 60,
              height: compact ? 52 : 56,
              padding: 0,
              borderRadius: EDITOR_RADIUS.md,
              color: active ? EDITOR_COLORS.accent : EDITOR_COLORS.textSecondary,
              background: active ? EDITOR_COLORS.accentSoft : "transparent",
              border: "1px solid transparent",
              borderColor: active ? EDITOR_COLORS.accentBorder : "transparent"
            }}
          >
            <EditorIcon
              name={section.icon}
              size={19}
              strokeWidth={active ? 2 : 1.75}
            />
            <span
              style={{
                fontSize: 10.5,
                fontWeight: active ? 650 : 500,
                letterSpacing: "0.01em",
                lineHeight: 1
              }}
            >
              {section.shortLabel}
            </span>
            {section.status === "planned" ? (
              <span
                aria-hidden="true"
                title="Not implemented yet"
                style={{
                  position: "absolute",
                  top: 7,
                  right: 9,
                  width: 5,
                  height: 5,
                  borderRadius: "50%",
                  background: EDITOR_COLORS.borderStrong
                }}
              />
            ) : null}
          </button>
        );
      })}
      {tooltipNode}
    </nav>
  );
}
