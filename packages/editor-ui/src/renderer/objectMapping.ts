import type {
  ImageObject,
  ShapeObject,
  TextObject
} from "@clothing-studio/design-types";

export interface TextRenderProps {
  readonly text: string;
  readonly fontFamily: string;
  readonly fontSize: number;
  readonly fill: string;
  readonly align: "left" | "center" | "right";
  readonly fontStyle: string;
}

export interface RectShapeRenderGeometry {
  readonly kind: "rectangle";
  readonly widthMm: number;
  readonly heightMm: number;
  readonly fill: string;
  readonly stroke: string | undefined;
  readonly strokeWidthMm: number;
}

export interface EllipseShapeRenderGeometry {
  readonly kind: "ellipse";
  readonly centerXMm: number;
  readonly centerYMm: number;
  readonly radiusXMm: number;
  readonly radiusYMm: number;
  readonly fill: string;
  readonly stroke: string | undefined;
  readonly strokeWidthMm: number;
}

export type ShapeRenderGeometry =
  | RectShapeRenderGeometry
  | EllipseShapeRenderGeometry;

export interface ImageFitLayout {
  readonly xMm: number;
  readonly yMm: number;
  readonly widthMm: number;
  readonly heightMm: number;
  readonly clipped: boolean;
}

export interface ImageSizePx {
  readonly widthPx: number;
  readonly heightPx: number;
}

/**
 * Maps canonical text properties onto Konva text properties. Font sizes stay
 * in millimetres because the renderer scales the whole layer uniformly.
 */
export function getTextRenderProps(object: TextObject): TextRenderProps {
  const fontStyle = [object.bold ? "bold" : "", object.italic ? "italic" : ""]
    .filter(Boolean)
    .join(" ");

  return {
    text: object.content,
    fontFamily: object.fontFamily,
    fontSize: object.fontSizeMm,
    fill: object.color,
    align: object.textAlign,
    fontStyle: fontStyle.length > 0 ? fontStyle : "normal"
  };
}

/**
 * Maps canonical shape geometry onto either a Konva rectangle or ellipse.
 * Stroke widths remain in millimetres so printed preview proportions stay
 * faithful to the document.
 */
export function getShapeRenderGeometry(
  object: ShapeObject
): ShapeRenderGeometry {
  if (object.shape === "ellipse") {
    return {
      kind: "ellipse",
      centerXMm: object.widthMm / 2,
      centerYMm: object.heightMm / 2,
      radiusXMm: object.widthMm / 2,
      radiusYMm: object.heightMm / 2,
      fill: object.fill,
      stroke: object.stroke,
      strokeWidthMm: object.strokeWidthMm
    };
  }

  return {
    kind: "rectangle",
    widthMm: object.widthMm,
    heightMm: object.heightMm,
    fill: object.fill,
    stroke: object.stroke,
    strokeWidthMm: object.strokeWidthMm
  };
}

/**
 * Calculates how an image should be positioned inside an object's box for the
 * canonical `contain`, `cover` and `stretch` fit modes.
 */
export function computeImageFitLayout(
  imageSize: ImageSizePx,
  boxWidthMm: number,
  boxHeightMm: number,
  fit: ImageObject["fit"]
): ImageFitLayout {
  const safeBoxWidth = Number.isFinite(boxWidthMm)
    ? Math.max(0, boxWidthMm)
    : 0;
  const safeBoxHeight = Number.isFinite(boxHeightMm)
    ? Math.max(0, boxHeightMm)
    : 0;

  if (
    !Number.isFinite(imageSize.widthPx) ||
    !Number.isFinite(imageSize.heightPx) ||
    imageSize.widthPx <= 0 ||
    imageSize.heightPx <= 0 ||
    safeBoxWidth <= 0 ||
    safeBoxHeight <= 0
  ) {
    return {
      xMm: 0,
      yMm: 0,
      widthMm: safeBoxWidth,
      heightMm: safeBoxHeight,
      clipped: false
    };
  }

  if (fit === "stretch") {
    return {
      xMm: 0,
      yMm: 0,
      widthMm: safeBoxWidth,
      heightMm: safeBoxHeight,
      clipped: false
    };
  }

  const scaleX = safeBoxWidth / imageSize.widthPx;
  const scaleY = safeBoxHeight / imageSize.heightPx;
  const scale = fit === "cover" ? Math.max(scaleX, scaleY) : Math.min(scaleX, scaleY);

  const widthMm = imageSize.widthPx * scale;
  const heightMm = imageSize.heightPx * scale;

  if (
    !Number.isFinite(widthMm) ||
    !Number.isFinite(heightMm) ||
    widthMm <= 0 ||
    heightMm <= 0
  ) {
    return {
      xMm: 0,
      yMm: 0,
      widthMm: safeBoxWidth,
      heightMm: safeBoxHeight,
      clipped: false
    };
  }

  return {
    xMm: (safeBoxWidth - widthMm) / 2,
    yMm: (safeBoxHeight - heightMm) / 2,
    widthMm,
    heightMm,
    clipped: fit === "cover"
  };
}
