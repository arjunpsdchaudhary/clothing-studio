import { useMemo } from "react";
import { Group, Image as KonvaImage, Rect, Text } from "react-konva";
import type { ImageAsset, ImageObject } from "@clothing-studio/design-types";
import type { AssetUrlResolver } from "./image";
import { resolveImageAssetUrl } from "./image";
import { computeImageFitLayout } from "./objectMapping";
import { screenPxToStageMm } from "./transform";
import { useLoadedImage } from "./useLoadedImage";

export interface ImageObjectShapeProps {
  readonly object: ImageObject;
  readonly asset: ImageAsset | undefined;
  readonly scalePxPerMm: number;
  readonly resolveAssetUrl?: AssetUrlResolver | undefined;
}

/**
 * Renders image objects when an asset URL can be resolved. Storage-backed
 * assets without a consumer resolver fall back to a neutral placeholder so the
 * object remains selectable and its geometry stays visible.
 */
export function ImageObjectShape({
  object,
  asset,
  scalePxPerMm,
  resolveAssetUrl
}: ImageObjectShapeProps) {
  const url = useMemo(
    () => resolveImageAssetUrl(asset, resolveAssetUrl),
    [asset, resolveAssetUrl]
  );
  const { image, status } = useLoadedImage(url);
  const onePx = screenPxToStageMm(1, scalePxPerMm);

  if (!image) {
    const labelSize = screenPxToStageMm(11, scalePxPerMm);
    const label =
      status === "loading"
        ? "Loading image…"
        : url
          ? "Image unavailable"
          : "Image";

    return (
      <Group>
        <Rect
          width={object.widthMm}
          height={object.heightMm}
          fill="#f1f5f9"
          stroke="#94a3b8"
          strokeWidth={onePx}
          dash={[
            screenPxToStageMm(5, scalePxPerMm),
            screenPxToStageMm(4, scalePxPerMm)
          ]}
          perfectDrawEnabled={false}
        />
        <Text
          x={0}
          y={object.heightMm / 2 - labelSize / 2}
          width={object.widthMm}
          text={label}
          fontFamily="system-ui, sans-serif"
          fontSize={labelSize}
          fill="#64748b"
          align="center"
          listening={false}
        />
      </Group>
    );
  }

  const naturalWidth = image.naturalWidth > 0 ? image.naturalWidth : image.width;
  const naturalHeight =
    image.naturalHeight > 0 ? image.naturalHeight : image.height;
  const layout = computeImageFitLayout(
    { widthPx: naturalWidth, heightPx: naturalHeight },
    object.widthMm,
    object.heightMm,
    object.fit
  );

  const imageNode = (
    <KonvaImage
      image={image}
      x={layout.xMm}
      y={layout.yMm}
      width={layout.widthMm}
      height={layout.heightMm}
      perfectDrawEnabled={false}
    />
  );

  if (!layout.clipped) {
    return imageNode;
  }

  return (
    <Group
      clipX={0}
      clipY={0}
      clipWidth={object.widthMm}
      clipHeight={object.heightMm}
    >
      {imageNode}
    </Group>
  );
}
