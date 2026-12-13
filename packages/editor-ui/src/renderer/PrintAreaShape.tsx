import { Group, Rect, Text } from "react-konva";
import type { PrintArea } from "@clothing-studio/design-types";
import type { RectMm } from "@clothing-studio/canvas-core";
import { screenPxToStageMm } from "./transform";

export interface PrintAreaShapeProps {
  readonly printArea: PrintArea;
  readonly safeZoneRectMm: RectMm;
  readonly scalePxPerMm: number;
  readonly showBoundary: boolean;
  readonly showSafeZone: boolean;
  /** Draws this print area as a printable sheet (white + shadow). */
  readonly asArtboard?: boolean | undefined;
}

/**
 * Visualises one print area.
 *
 * The print area is drawn first as a physical sheet: this is the white surface
 * the user prints on. The print boundary and safe zone are guides layered on
 * top, and they are never part of the artwork.
 *
 * Geometry stays in print-area-local millimetres; only stroke weights, radii
 * and label sizes are derived from the current screen scale so the guides keep
 * a constant visual weight at every zoom level.
 */
export function PrintAreaShape({
  printArea,
  safeZoneRectMm,
  scalePxPerMm,
  showBoundary,
  showSafeZone,
  asArtboard = true
}: PrintAreaShapeProps) {
  const onePx = screenPxToStageMm(1, scalePxPerMm);
  const labelSize = screenPxToStageMm(11, scalePxPerMm);
  const labelGap = screenPxToStageMm(6, scalePxPerMm);
  const radius = screenPxToStageMm(3, scalePxPerMm);

  return (
    <Group x={printArea.xMm} y={printArea.yMm} listening={false}>
      {/* Printable sheet */}
      <Rect
        width={printArea.widthMm}
        height={printArea.heightMm}
        fill="#ffffff"
        cornerRadius={asArtboard ? radius : 0}
        shadowColor="#1a2230"
        shadowOpacity={asArtboard ? 0.16 : 0}
        shadowBlur={screenPxToStageMm(26, scalePxPerMm)}
        shadowOffsetY={screenPxToStageMm(6, scalePxPerMm)}
        listening={false}
      />

      {/* Print boundary: the exact edge of the printable area */}
      {showBoundary ? (
        <Rect
          width={printArea.widthMm}
          height={printArea.heightMm}
          stroke="#c2c9d4"
          strokeWidth={onePx}
          cornerRadius={asArtboard ? radius : 0}
          listening={false}
          perfectDrawEnabled={false}
        />
      ) : null}

      {/* Safe zone: keep important detail inside this line */}
      {showSafeZone ? (
        <Rect
          x={safeZoneRectMm.xMm}
          y={safeZoneRectMm.yMm}
          width={safeZoneRectMm.widthMm}
          height={safeZoneRectMm.heightMm}
          stroke="#0f9d58"
          strokeWidth={onePx}
          dash={[
            screenPxToStageMm(4, scalePxPerMm),
            screenPxToStageMm(4, scalePxPerMm)
          ]}
          opacity={0.55}
          listening={false}
          perfectDrawEnabled={false}
        />
      ) : null}

      {showBoundary ? (
        <Text
          x={0}
          y={printArea.heightMm + labelGap}
          text={`${printArea.name} · ${Math.round(printArea.widthMm)} × ${Math.round(
            printArea.heightMm
          )} mm`}
          fontFamily="system-ui, sans-serif"
          fontSize={labelSize}
          fill="#8a94a6"
          listening={false}
        />
      ) : null}
    </Group>
  );
}
