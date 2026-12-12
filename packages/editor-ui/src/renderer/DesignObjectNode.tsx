import { useCallback } from "react";
import { Ellipse, Group, Rect, Text } from "react-konva";
import type { KonvaEventObject } from "konva/lib/Node";
import type { EditorEngine } from "@clothing-studio/canvas-core";
import type {
  DesignObject,
  ImageAsset
} from "@clothing-studio/design-types";
import type { ObjectTransformMm } from "../interaction/objectTransforms";
import { ImageObjectShape } from "./ImageObjectShape";
import type { AssetUrlResolver } from "./image";
import {
  getShapeRenderGeometry,
  getTextRenderProps
} from "./objectMapping";
import {
  getObjectNodeTransformMm,
  type ObjectNodeTransformMm
} from "./renderPlan";
import { SelectionOutline } from "./SelectionOutline";

export type ObjectPointerEvent = KonvaEventObject<MouseEvent | TouchEvent>;

export interface DesignObjectNodeProps {
  readonly engine: EditorEngine;
  readonly object: DesignObject;
  readonly node: ObjectNodeTransformMm;
  readonly selected: boolean;
  readonly scalePxPerMm: number;
  readonly assetsById: ReadonlyMap<string, ImageAsset>;
  readonly previewTransform?: ObjectTransformMm | undefined;
  readonly resolveAssetUrl?: AssetUrlResolver | undefined;
  readonly onObjectPointerDown?:
    | ((event: ObjectPointerEvent, objectId: string) => void)
    | undefined;
}

/**
 * Renders one canonical design object as a temporary Konva node.
 *
 * The group is positioned at the object centre and offset by half its size so
 * the design contract's centre-based rotation matches Konva's origin-based
 * rotation. Pointer-down events are forwarded to the editor interaction layer;
 * temporary preview geometry (during a gesture) is applied only to this render
 * output and never to the canonical document.
 */
export function DesignObjectNode({
  engine,
  object,
  node,
  selected,
  scalePxPerMm,
  assetsById,
  previewTransform,
  resolveAssetUrl,
  onObjectPointerDown
}: DesignObjectNodeProps) {
  const displayObject: DesignObject = previewTransform
    ? {
        ...object,
        xMm: previewTransform.xMm,
        yMm: previewTransform.yMm,
        widthMm: previewTransform.widthMm,
        heightMm: previewTransform.heightMm,
        rotationDegrees: previewTransform.rotationDegrees
      }
    : object;
  const displayNode = previewTransform
    ? getObjectNodeTransformMm(displayObject)
    : node;

  const handlePointerDown = useCallback(
    (event: ObjectPointerEvent): void => {
      // The middle mouse button belongs to canvas panning; never start an
      // object interaction from it (R-013).
      if ("button" in event.evt && event.evt.button === 1) {
        return;
      }

      if (engine.isDisposed()) {
        return;
      }

      // Suppress compatibility mouse events after a touch so one tap cannot
      // start two interactions.
      if ("touches" in event.evt) {
        event.evt.preventDefault();
      }

      onObjectPointerDown?.(event, object.id);
    },
    [engine, object.id, onObjectPointerDown]
  );

  const content = (() => {
    if (displayObject.type === "text") {
      const textProps = getTextRenderProps(displayObject);

      // The canonical box is authoritative: overflowing text is clipped rather
      // than allowed to paint outside the saved object geometry.
      return (
        <Group
          clipX={0}
          clipY={0}
          clipWidth={displayNode.widthMm}
          clipHeight={displayNode.heightMm}
        >
          <Text
            x={0}
            y={0}
            width={displayNode.widthMm}
            height={displayNode.heightMm}
            {...textProps}
            verticalAlign="top"
            wrap="word"
            perfectDrawEnabled={false}
          />
        </Group>
      );
    }

    if (displayObject.type === "image") {
      return (
        <ImageObjectShape
          object={displayObject}
          asset={assetsById.get(displayObject.assetId)}
          scalePxPerMm={scalePxPerMm}
          resolveAssetUrl={resolveAssetUrl}
        />
      );
    }

    const geometry = getShapeRenderGeometry(displayObject);
    const strokeProps: { stroke?: string; strokeWidth?: number } =
      geometry.stroke !== undefined && geometry.strokeWidthMm > 0
        ? { stroke: geometry.stroke, strokeWidth: geometry.strokeWidthMm }
        : {};

    if (geometry.kind === "ellipse") {
      return (
        <Ellipse
          x={geometry.centerXMm}
          y={geometry.centerYMm}
          radiusX={geometry.radiusXMm}
          radiusY={geometry.radiusYMm}
          fill={geometry.fill}
          {...strokeProps}
          perfectDrawEnabled={false}
        />
      );
    }

    return (
      <Rect
        x={0}
        y={0}
        width={geometry.widthMm}
        height={geometry.heightMm}
        fill={geometry.fill}
        {...strokeProps}
        perfectDrawEnabled={false}
      />
    );
  })();

  return (
    <Group
      x={displayNode.centerXMm}
      y={displayNode.centerYMm}
      offsetX={displayNode.offsetXMm}
      offsetY={displayNode.offsetYMm}
      rotation={displayNode.rotationDegrees}
      onMouseDown={handlePointerDown}
      onTouchStart={handlePointerDown}
    >
      <Group opacity={displayObject.opacity} visible={displayObject.visible}>
        {content}
      </Group>

      {selected && displayObject.visible ? (
        <SelectionOutline
          widthMm={displayNode.widthMm}
          heightMm={displayNode.heightMm}
          scalePxPerMm={scalePxPerMm}
          locked={displayObject.locked}
        />
      ) : null}
    </Group>
  );
}
