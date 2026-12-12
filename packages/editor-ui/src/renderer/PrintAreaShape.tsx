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
}

/**
 * Visualizes a print area and its recommended safe zone. All geometry stays in
 * print-area-local millimetres; only stroke weights and label sizes are derived
 * from the current screen scale.
 */
export function PrintAreaShape({
  printArea,
  safeZoneRectMm,
  scalePxPerMm,
  showBoundary,
  showSafeZone
}: PrintAreaShapeProps) {
  const onePx = screenPxToStageMm(1, scalePxPerMm);
  const labelSize = screenPxToStageMm(11, scalePxPerMm);

  return (
    <Group x={printArea.xMm} y={printArea.yMm} listening={false}>
      <Rect
        width={printArea.widthMm}
        height={printArea.heightMm}
        fill="#ffffff"
        opacity={0.55}
        cornerRadius={screenPxToStageMm(2, scalePxPerMm)}
        listening={false}
      />

      {showBoundary ? (
        <>
          <Rect
            width={printArea.widthMm}
            height={printArea.heightMm}
            stroke="#94a3b8"
            strokeWidth={onePx}
            dash={[
              screenPxToStageMm(7, scalePxPerMm),
              screenPxToStageMm(5, scalePxPerMm)
            ]}
            listening={false}
            perfectDrawEnabled={false}
          />
          <Text
            x={0}
            y={-labelSize * 1.35}
            text={printArea.name}
            fontFamily="system-ui, sans-serif"
            fontSize={labelSize}
            fill="#64748b"
            listening={false}
          />
        </>
      ) : null}

      {showSafeZone ? (
        <Rect
          x={safeZoneRectMm.xMm}
          y={safeZoneRectMm.yMm}
          width={safeZoneRectMm.widthMm}
          height={safeZoneRectMm.heightMm}
          fill="#22c55e"
          opacity={0.05}
          stroke="#16a34a"
          strokeWidth={onePx}
          dash={[
            screenPxToStageMm(4, scalePxPerMm),
            screenPxToStageMm(3, scalePxPerMm)
          ]}
          listening={false}
          perfectDrawEnabled={false}
        />
      ) : null}
    </Group>
  );
}
