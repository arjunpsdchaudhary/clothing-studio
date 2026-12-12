import { Rect } from "react-konva";
import { screenPxToStageMm } from "./transform";

export interface SelectionOutlineProps {
  readonly widthMm: number;
  readonly heightMm: number;
  readonly scalePxPerMm: number;
  readonly locked: boolean;
}

/**
 * Selection visualization in the object's own rotated coordinate space. The
 * stroke and dash lengths are converted from screen pixels so the outline keeps
 * a constant visual weight at every zoom level.
 */
export function SelectionOutline({
  widthMm,
  heightMm,
  scalePxPerMm,
  locked
}: SelectionOutlineProps) {
  const strokeWidth = screenPxToStageMm(1.5, scalePxPerMm);
  const dash: number[] = locked
    ? []
    : [
        screenPxToStageMm(6, scalePxPerMm),
        screenPxToStageMm(4, scalePxPerMm)
      ];

  return (
    <Rect
      x={0}
      y={0}
      width={widthMm}
      height={heightMm}
      fillEnabled={false}
      stroke={locked ? "#d97706" : "#2563eb"}
      strokeWidth={strokeWidth}
      dash={dash}
      listening={false}
      perfectDrawEnabled={false}
    />
  );
}
