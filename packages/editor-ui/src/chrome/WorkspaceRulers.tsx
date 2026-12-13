import type { CanvasLayoutInfo } from "../renderer/EditorCanvas";
import { EDITOR_COLORS } from "../ui/tokens";

export const RULER_SIZE_PX = 18;

export interface WorkspaceRulersProps {
  readonly info: CanvasLayoutInfo | undefined;
  /** Ruler origin offset inside the canvas container. */
  readonly paddingPx: number;
}

function chooseStepMm(scale: number): number {
  const candidates = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500];
  for (const candidate of candidates) {
    if (candidate * scale >= 56) {
      return candidate;
    }
  }
  return 500;
}

function tickValues(lengthMm: number, stepMm: number): number[] {
  const ticks: number[] = [];
  const count = Math.ceil(Math.max(0, lengthMm) / stepMm);

  for (let index = 0; index <= count; index += 1) {
    ticks.push(index * stepMm);
  }

  return ticks;
}

/**
 * Millimetre rulers along the top and left of the artwork viewport.
 *
 * Ticks are derived from the live viewport, so they stay aligned while the user
 * pans and zooms. The rulers are decorative (`aria-hidden`): exact object
 * coordinates are exposed numerically in the inspector.
 *
 * Renders nothing for containers too small to host a readable ruler (phones),
 * which is decided by the caller.
 */
export function WorkspaceRulers({ info, paddingPx }: WorkspaceRulersProps) {
  if (!info) {
    return null;
  }

  const scale = info.pxPerMm * info.zoom;

  if (!Number.isFinite(scale) || scale <= 0) {
    return null;
  }

  const stepMm = chooseStepMm(scale);
  const minorStepMm = stepMm / 2;

  // Rulers are anchored to the primary print area, which is the visible sheet.
  // Using the garment frame here would show coordinates that no longer line up
  // with anything on screen now that the frame is not drawn.
  const anchor = info.printAreas[0];
  const originX = info.panX + (anchor?.xMm ?? 0) * scale;
  const originY = info.panY + (anchor?.yMm ?? 0) * scale;
  const spanWidthMm = anchor?.widthMm ?? info.frameMm.widthMm;
  const spanHeightMm = anchor?.heightMm ?? info.frameMm.heightMm;

  const horizontalTicks = tickValues(spanWidthMm, minorStepMm);
  const verticalTicks = tickValues(spanHeightMm, minorStepMm);

  return (
    <>
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          left: paddingPx + RULER_SIZE_PX,
          right: paddingPx,
          top: paddingPx,
          height: RULER_SIZE_PX,
          background: EDITOR_COLORS.rulerBackground,
          borderBottom: `1px solid ${EDITOR_COLORS.rulerBorder}`,
          overflow: "hidden",
          zIndex: 3,
          pointerEvents: "none"
        }}
      >
        {horizontalTicks.map((valueMm) => {
          const left = originX + valueMm * scale;
          const isMajor = Math.abs(valueMm % stepMm) < 1e-6;

          return (
            <span
              key={`h-${valueMm}`}
              style={{
                position: "absolute",
                left,
                bottom: 0,
                width: 1,
                height: isMajor ? 7 : 3,
                background: isMajor
                  ? EDITOR_COLORS.rulerTick
                  : EDITOR_COLORS.rulerBorder
              }}
            >
              {isMajor ? (
                <span
                  style={{
                    position: "absolute",
                    left: 3,
                    bottom: 7,
                    fontSize: 9,
                    lineHeight: 1,
                    color: EDITOR_COLORS.rulerText,
                    fontVariantNumeric: "tabular-nums",
                    whiteSpace: "nowrap"
                  }}
                >
                  {Math.round(valueMm)}
                </span>
              ) : null}
            </span>
          );
        })}
      </div>

      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          left: paddingPx,
          top: paddingPx + RULER_SIZE_PX,
          bottom: paddingPx,
          width: RULER_SIZE_PX,
          background: EDITOR_COLORS.rulerBackground,
          borderRight: `1px solid ${EDITOR_COLORS.rulerBorder}`,
          overflow: "hidden",
          zIndex: 3,
          pointerEvents: "none"
        }}
      >
        {verticalTicks.map((valueMm) => {
          const top = originY + valueMm * scale;
          const isMajor = Math.abs(valueMm % stepMm) < 1e-6;

          return (
            <span
              key={`v-${valueMm}`}
              style={{
                position: "absolute",
                top,
                right: 0,
                height: 1,
                width: isMajor ? 7 : 3,
                background: isMajor
                  ? EDITOR_COLORS.rulerTick
                  : EDITOR_COLORS.rulerBorder
              }}
            >
              {isMajor ? (
                <span
                  style={{
                    position: "absolute",
                    right: 9,
                    top: 1,
                    fontSize: 9,
                    lineHeight: 1,
                    color: EDITOR_COLORS.rulerText,
                    fontVariantNumeric: "tabular-nums",
                    writingMode: "vertical-rl",
                    transform: "rotate(180deg)"
                  }}
                >
                  {Math.round(valueMm)}
                </span>
              ) : null}
            </span>
          );
        })}
      </div>

      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          left: paddingPx,
          top: paddingPx,
          width: RULER_SIZE_PX,
          height: RULER_SIZE_PX,
          background: EDITOR_COLORS.rulerBackground,
          borderRight: `1px solid ${EDITOR_COLORS.rulerBorder}`,
          borderBottom: `1px solid ${EDITOR_COLORS.rulerBorder}`,
          zIndex: 4,
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "center",
          paddingBottom: 2,
          fontSize: 8,
          fontWeight: 600,
          letterSpacing: "0.02em",
          color: EDITOR_COLORS.rulerText,
          textTransform: "uppercase"
        }}
      >
        mm
      </div>
    </>
  );
}
