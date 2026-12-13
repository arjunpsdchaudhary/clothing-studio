import { useMemo } from "react";
import { EditorIcon } from "../ui/icons";
import {
  EDITOR_COLORS,
  EDITOR_RADIUS,
  EDITOR_SPACE,
  EDITOR_TYPE
} from "../ui/tokens";
import { Callout, EmptyState, PanelHeading } from "../ui/primitives";
import type { DesignDocument } from "@clothing-studio/design-types";

export interface UploadsPanelProps {
  readonly document: DesignDocument;
}

const FORMAT_LIST = "PNG, JPEG, WebP or SVG · up to 10 MB";
const RECOMMENDED_RESOLUTION = "Recommended: at least 1500 px on the long edge at 300 DPI";

export function UploadsPanel({ document }: UploadsPanelProps) {
  const assets = useMemo(
    () => document.assets.filter((asset) => asset.type === "image"),
    [document.assets]
  );

  return (
    <div style={{ display: "grid", alignContent: "start" }}>
      <PanelHeading
        title="Uploads"
        description="Artwork files referenced by this design."
      />

      <div style={{ display: "grid", gap: EDITOR_SPACE.md, padding: EDITOR_SPACE.lg }}>
        <div
          role="group"
          aria-label="Image upload (not connected)"
          style={{
            display: "grid",
            justifyItems: "center",
            gap: 8,
            padding: `${EDITOR_SPACE.lg}px ${EDITOR_SPACE.md}px`,
            borderRadius: EDITOR_RADIUS.lg,
            border: `1px dashed ${EDITOR_COLORS.borderStrong}`,
            background: EDITOR_COLORS.surfaceMuted,
            textAlign: "center"
          }}
        >
          <span
            aria-hidden="true"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: 38,
              height: 38,
              borderRadius: EDITOR_RADIUS.md,
              background: EDITOR_COLORS.surface,
              border: `1px solid ${EDITOR_COLORS.border}`,
              color: EDITOR_COLORS.textMuted
            }}
          >
            <EditorIcon name="upload" size={17} />
          </span>
          <p
            style={{
              margin: 0,
              fontSize: EDITOR_TYPE.caption,
              fontWeight: 600,
              color: EDITOR_COLORS.textSecondary
            }}
          >
            File upload is not connected yet
          </p>
          <p
            style={{
              margin: 0,
              maxWidth: 250,
              fontSize: EDITOR_TYPE.micro,
              lineHeight: 1.5,
              color: EDITOR_COLORS.textMuted
            }}
          >
            {FORMAT_LIST}. Storage and upload infrastructure are not part of
            this editor build, so files cannot be added from here.
          </p>
          <button
            type="button"
            disabled
            className="cs-btn"
            style={{
              height: 34,
              padding: "0 14px",
              border: `1px solid ${EDITOR_COLORS.border}`,
              background: EDITOR_COLORS.surface,
              color: EDITOR_COLORS.textSecondary,
              fontSize: EDITOR_TYPE.caption,
              fontWeight: 550
            }}
          >
            Choose files
          </button>
          <span
            style={{
              fontSize: EDITOR_TYPE.micro,
              color: EDITOR_COLORS.textMuted
            }}
          >
            {RECOMMENDED_RESOLUTION}
          </span>
        </div>

        <Callout tone="neutral" title="Already in this design">
          Images supplied by the host application appear below. The editor
          renders them through a consumer-provided asset URL resolver.
        </Callout>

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
            Design assets ({assets.length})
          </h3>

          {assets.length === 0 ? (
            <EmptyState
              icon="image"
              title="No image assets"
              description="This design does not reference any images yet."
              compact
            />
          ) : (
            <ul
              style={{
                margin: 0,
                padding: 0,
                listStyle: "none",
                display: "grid",
                gap: 4
              }}
            >
              {assets.map((asset) => (
                <li
                  key={asset.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    padding: "8px 10px",
                    border: `1px solid ${EDITOR_COLORS.border}`,
                    borderRadius: EDITOR_RADIUS.md,
                    background: EDITOR_COLORS.surface
                  }}
                >
                  <span
                    aria-hidden="true"
                    style={{
                      display: "inline-flex",
                      width: 32,
                      height: 32,
                      alignItems: "center",
                      justifyContent: "center",
                      borderRadius: EDITOR_RADIUS.sm,
                      background: EDITOR_COLORS.surfaceMuted,
                      border: `1px solid ${EDITOR_COLORS.divider}`,
                      color: EDITOR_COLORS.textMuted
                    }}
                  >
                    <EditorIcon name="image" size={15} />
                  </span>
                  <div style={{ display: "grid", gap: 1, minWidth: 0 }}>
                    <span
                      style={{
                        fontSize: EDITOR_TYPE.caption,
                        fontWeight: 550,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap"
                      }}
                    >
                      {asset.source.kind === "url"
                        ? fileNameFromUrl(asset.source.url)
                        : asset.source.key}
                    </span>
                    <span
                      style={{
                        fontSize: EDITOR_TYPE.micro,
                        color: EDITOR_COLORS.textMuted
                      }}
                    >
                      {asset.mimeType.replace("image/", "").toUpperCase()} ·{" "}
                      {asset.widthPx} × {asset.heightPx} px
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function fileNameFromUrl(url: string): string {
  const trimmed = url.split("?")[0] ?? url;
  const segments = trimmed.split("/");
  const last = segments[segments.length - 1];
  return last && last.length > 0 ? last : url;
}
