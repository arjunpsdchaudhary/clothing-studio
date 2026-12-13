import type { EditorIconName } from "../ui/icons";
import { EditorIcon } from "../ui/icons";
import {
  EDITOR_COLORS,
  EDITOR_RADIUS,
  EDITOR_SPACE,
  EDITOR_TYPE
} from "../ui/tokens";
import { PanelHeading } from "../ui/primitives";

export interface PlannedFeature {
  readonly label: string;
  readonly description: string;
}

export interface UnavailablePanelProps {
  readonly title: string;
  readonly description: string;
  readonly icon: EditorIconName;
  readonly summary: string;
  readonly planned: readonly PlannedFeature[];
  readonly alternatives?: readonly string[] | undefined;
  readonly requirement?: string | undefined;
}

/**
 * Honest panel for sections whose tools are not implemented yet. It lists what
 * is planned and what to use instead; it never shows inert fake controls.
 */
export function UnavailablePanel({
  title,
  description,
  icon,
  summary,
  planned,
  alternatives,
  requirement
}: UnavailablePanelProps) {
  return (
    <div style={{ display: "grid", alignContent: "start" }}>
      <PanelHeading title={title} description={description} />

      <div style={{ display: "grid", gap: EDITOR_SPACE.md, padding: EDITOR_SPACE.lg }}>
        <div
          style={{
            display: "flex",
            gap: 10,
            alignItems: "flex-start",
            padding: "12px",
            borderRadius: EDITOR_RADIUS.lg,
            border: `1px solid ${EDITOR_COLORS.border}`,
            background: EDITOR_COLORS.surfaceMuted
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
              flexShrink: 0,
              borderRadius: EDITOR_RADIUS.md,
              border: `1px solid ${EDITOR_COLORS.border}`,
              background: EDITOR_COLORS.surface,
              color: EDITOR_COLORS.textMuted
            }}
          >
            <EditorIcon name={icon} size={15} />
          </span>
          <p
            style={{
              margin: 0,
              fontSize: EDITOR_TYPE.caption,
              lineHeight: 1.55,
              color: EDITOR_COLORS.textSecondary
            }}
          >
            {summary}
          </p>
        </div>

        <section style={{ display: "grid", gap: 6 }}>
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
            Planned, not built yet
          </h3>
          <ul
            style={{
              margin: 0,
              padding: 0,
              listStyle: "none",
              display: "grid",
              gap: 6
            }}
          >
            {planned.map((feature) => (
              <li
                key={feature.label}
                style={{
                  display: "flex",
                  gap: 8,
                  alignItems: "flex-start",
                  padding: "8px 10px",
                  borderRadius: EDITOR_RADIUS.md,
                  border: `1px solid ${EDITOR_COLORS.divider}`,
                  background: EDITOR_COLORS.surface
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    marginTop: 5,
                    width: 5,
                    height: 5,
                    borderRadius: "50%",
                    background: EDITOR_COLORS.borderStrong,
                    flexShrink: 0
                  }}
                />
                <div style={{ display: "grid", gap: 1 }}>
                  <span
                    style={{
                      fontSize: EDITOR_TYPE.caption,
                      fontWeight: 600,
                      color: EDITOR_COLORS.textSecondary
                    }}
                  >
                    {feature.label}
                  </span>
                  <span
                    style={{
                      fontSize: EDITOR_TYPE.micro,
                      lineHeight: 1.45,
                      color: EDITOR_COLORS.textMuted
                    }}
                  >
                    {feature.description}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {alternatives && alternatives.length > 0 ? (
          <section style={{ display: "grid", gap: 4 }}>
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
              Use instead
            </h3>
            <ul
              style={{
                margin: 0,
                paddingLeft: 16,
                display: "grid",
                gap: 3,
                fontSize: EDITOR_TYPE.micro,
                lineHeight: 1.5,
                color: EDITOR_COLORS.textSecondary
              }}
            >
              {alternatives.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        ) : null}

        {requirement ? (
          <p
            style={{
              margin: 0,
              fontSize: EDITOR_TYPE.micro,
              lineHeight: 1.5,
              color: EDITOR_COLORS.textMuted
            }}
          >
            {requirement}
          </p>
        ) : null}
      </div>
    </div>
  );
}
