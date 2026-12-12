import { Circle, Group, Rect } from "react-konva";
import type { KonvaEventObject } from "konva/lib/Node";
import {
  getRotationHandlePointMm,
  getSelectionHandlePointMm,
  RESIZE_HANDLES,
  type ResizeHandle,
  type SelectionBoxMm
} from "../interaction/objectTransforms";
import { screenPxToStageMm } from "./transform";

export type OverlayPointerEvent = KonvaEventObject<MouseEvent | TouchEvent>;

export interface TransformOverlayProps {
  readonly box: SelectionBoxMm;
  readonly scalePxPerMm: number;
  readonly showHandles: boolean;
  readonly locked: boolean;
  readonly rotationHandleDistancePx?: number;
  readonly onResizeHandlePointerDown?:
    | ((handle: ResizeHandle, event: OverlayPointerEvent) => void)
    | undefined;
  readonly onRotateHandlePointerDown?:
    | ((event: OverlayPointerEvent) => void)
    | undefined;
}

const HANDLE_VISUAL_PX = 9;
const HANDLE_HIT_PX = 44;
const ROTATION_HANDLE_VISUAL_PX = 6;
const ROTATION_HANDLE_HIT_PX = 44;
const DEFAULT_ROTATION_DISTANCE_PX = 52;

/**
 * Temporary Konva overlay for the current selection. Geometry is expressed in
 * view-space millimetres; stroke widths and handle sizes are converted from
 * screen pixels so they stay usable at every zoom level.
 */
export function TransformOverlay({
  box,
  scalePxPerMm,
  showHandles,
  locked,
  rotationHandleDistancePx = DEFAULT_ROTATION_DISTANCE_PX,
  onResizeHandlePointerDown,
  onRotateHandlePointerDown
}: TransformOverlayProps) {
  const strokeWidthMm = screenPxToStageMm(1.5, scalePxPerMm);
  const handleVisualMm = screenPxToStageMm(HANDLE_VISUAL_PX, scalePxPerMm);
  const handleHitMm = screenPxToStageMm(HANDLE_HIT_PX, scalePxPerMm);
  const rotationVisualMm = screenPxToStageMm(
    ROTATION_HANDLE_VISUAL_PX,
    scalePxPerMm
  );
  const rotationHitMm = screenPxToStageMm(
    ROTATION_HANDLE_HIT_PX,
    scalePxPerMm
  );
  const rotationDistanceMm = screenPxToStageMm(
    rotationHandleDistancePx,
    scalePxPerMm
  );
  const color = locked ? "#d97706" : "#2563eb";
  const interactive = showHandles && !locked;

  return (
    <Group listening={interactive}>
      <Rect
        x={box.centerXMm}
        y={box.centerYMm}
        offsetX={box.widthMm / 2}
        offsetY={box.heightMm / 2}
        width={box.widthMm}
        height={box.heightMm}
        rotation={box.rotationDegrees}
        fillEnabled={false}
        stroke={color}
        strokeWidth={strokeWidthMm}
        dash={
          locked
            ? []
            : [
                screenPxToStageMm(5, scalePxPerMm),
                screenPxToStageMm(3, scalePxPerMm)
              ]
        }
        listening={false}
        perfectDrawEnabled={false}
      />

      {interactive
        ? RESIZE_HANDLES.map((handle) => {
            const point = getSelectionHandlePointMm(box, handle);

            return (
              <Group key={handle} x={point.xMm} y={point.yMm}>
                <Rect
                  x={-handleHitMm / 2}
                  y={-handleHitMm / 2}
                  width={handleHitMm}
                  height={handleHitMm}
                  fill="rgba(255,255,255,0.001)"
                  onMouseDown={(event) =>
                    onResizeHandlePointerDown?.(handle, event)
                  }
                  onTouchStart={(event) => {
                    event.evt.preventDefault();
                    onResizeHandlePointerDown?.(handle, event);
                  }}
                />
                <Rect
                  x={-handleVisualMm / 2}
                  y={-handleVisualMm / 2}
                  width={handleVisualMm}
                  height={handleVisualMm}
                  fill="#ffffff"
                  stroke={color}
                  strokeWidth={strokeWidthMm}
                  listening={false}
                  perfectDrawEnabled={false}
                />
              </Group>
            );
          })
        : null}

      {interactive ? (
        <RotationHandle
          box={box}
          distanceMm={rotationDistanceMm}
          visualMm={rotationVisualMm}
          hitMm={rotationHitMm}
          strokeWidthMm={strokeWidthMm}
          onPointerDown={onRotateHandlePointerDown}
        />
      ) : null}
    </Group>
  );
}

interface RotationHandleProps {
  readonly box: SelectionBoxMm;
  readonly distanceMm: number;
  readonly visualMm: number;
  readonly hitMm: number;
  readonly strokeWidthMm: number;
  readonly onPointerDown:
    | ((event: OverlayPointerEvent) => void)
    | undefined;
}

function RotationHandle({
  box,
  distanceMm,
  visualMm,
  hitMm,
  strokeWidthMm,
  onPointerDown
}: RotationHandleProps) {
  const point = getRotationHandlePointMm(box, distanceMm);

  return (
    <Group x={point.xMm} y={point.yMm}>
      <Circle
        x={0}
        y={0}
        radius={hitMm / 2}
        fill="rgba(255,255,255,0.001)"
        onMouseDown={(event) => onPointerDown?.(event)}
        onTouchStart={(event) => {
          event.evt.preventDefault();
          onPointerDown?.(event);
        }}
      />
      <Circle
        x={0}
        y={0}
        radius={visualMm}
        fill="#ffffff"
        stroke="#2563eb"
        strokeWidth={strokeWidthMm}
        listening={false}
        perfectDrawEnabled={false}
      />
    </Group>
  );
}
