import {
  GEOMETRY_EPSILON_MM,
  getObjectBoundingBoxMm,
  type ObjectBoundingBoxInput,
  type ObjectBoundingBoxMm,
  type PrintArea
} from "@clothing-studio/design-types";

export interface PointMm {
  readonly xMm: number;
  readonly yMm: number;
}

export interface SizeMm {
  readonly widthMm: number;
  readonly heightMm: number;
}

export interface RectMm {
  readonly xMm: number;
  readonly yMm: number;
  readonly widthMm: number;
  readonly heightMm: number;
}

export interface OrientedBoxMm {
  readonly center: PointMm;
  readonly widthMm: number;
  readonly heightMm: number;
  readonly rotationDegrees: number;
  readonly corners: readonly [PointMm, PointMm, PointMm, PointMm];
}

export interface ObjectGeometryQuery extends ObjectBoundingBoxInput {
  readonly shape?: "rectangle" | "ellipse";
}

function getEffectiveDimensionsMm(object: ObjectBoundingBoxInput): SizeMm {
  const hasVisibleStroke =
    (object.type === undefined || object.type === "shape") &&
    object.strokeWidthMm !== undefined &&
    Number.isFinite(object.strokeWidthMm) &&
    object.strokeWidthMm > 0 &&
    (object.type === "shape" || "stroke" in object
      ? object.stroke !== undefined
      : true);

  const expansion = hasVisibleStroke ? (object.strokeWidthMm ?? 0) : 0;

  return {
    widthMm: object.widthMm + expansion,
    heightMm: object.heightMm + expansion
  };
}

function getCosSinDegrees(degrees: number): { cos: number; sin: number } {
  const normalized = normalizeRotationDegrees(degrees);

  if (normalized === 0) {
    return { cos: 1, sin: 0 };
  }

  if (normalized === 90) {
    return { cos: 0, sin: 1 };
  }

  if (normalized === 180) {
    return { cos: -1, sin: 0 };
  }

  if (normalized === 270) {
    return { cos: 0, sin: -1 };
  }

  const radians = (normalized * Math.PI) / 180;
  return {
    cos: Math.cos(radians),
    sin: Math.sin(radians)
  };
}

/**
 * Normalizes a finite rotation angle in degrees into `[0, 360)`.
 */
export function normalizeRotationDegrees(degrees: number): number {
  if (!Number.isFinite(degrees)) {
    throw new Error("Rotation degrees must be finite");
  }

  const mod = ((degrees % 360) + 360) % 360;
  return mod === 0 ? 0 : mod;
}

export function getObjectCenterMm(object: {
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
}): PointMm {
  return {
    xMm: object.xMm + object.widthMm / 2,
    yMm: object.yMm + object.heightMm / 2
  };
}

/**
 * Delegates to `@clothing-studio/design-types` so bounding-box rules stay unified.
 */
export function getObjectBoundsMm(
  object: ObjectBoundingBoxInput
): ObjectBoundingBoxMm {
  return getObjectBoundingBoxMm(object);
}

/**
 * Computes the oriented rectangle (with visible centered stroke) and its four
 * clockwise corners in print-area-local millimetres.
 */
export function getObjectOrientedBoxMm(
  object: ObjectBoundingBoxInput
): OrientedBoxMm {
  const center = getObjectCenterMm(object);
  const { widthMm, heightMm } = getEffectiveDimensionsMm(object);
  const rotationDegrees = normalizeRotationDegrees(object.rotationDegrees);
  const { cos, sin } = getCosSinDegrees(rotationDegrees);

  const halfW = widthMm / 2;
  const halfH = heightMm / 2;

  const rotateOffset = (dx: number, dy: number): PointMm => ({
    xMm: center.xMm + dx * cos - dy * sin,
    yMm: center.yMm + dx * sin + dy * cos
  });

  return {
    center,
    widthMm,
    heightMm,
    rotationDegrees,
    corners: [
      rotateOffset(-halfW, -halfH),
      rotateOffset(halfW, -halfH),
      rotateOffset(halfW, halfH),
      rotateOffset(-halfW, halfH)
    ]
  };
}

export function doBoundingBoxesIntersectMm(
  a: ObjectBoundingBoxMm,
  b: ObjectBoundingBoxMm,
  epsilon = GEOMETRY_EPSILON_MM
): boolean {
  if (
    !Number.isFinite(a.left) ||
    !Number.isFinite(a.top) ||
    !Number.isFinite(a.right) ||
    !Number.isFinite(a.bottom) ||
    !Number.isFinite(b.left) ||
    !Number.isFinite(b.top) ||
    !Number.isFinite(b.right) ||
    !Number.isFinite(b.bottom) ||
    !Number.isFinite(epsilon)
  ) {
    return false;
  }

  return (
    a.left <= b.right + epsilon &&
    a.right >= b.left - epsilon &&
    a.top <= b.bottom + epsilon &&
    a.bottom >= b.top - epsilon
  );
}

function projectCornersOntoAxis(
  corners: readonly [PointMm, PointMm, PointMm, PointMm],
  axisX: number,
  axisY: number
): { min: number; max: number } {
  const first = corners[0].xMm * axisX + corners[0].yMm * axisY;
  let min = first;
  let max = first;

  for (let i = 1; i < corners.length; i += 1) {
    const corner = corners[i];
    if (!corner) {
      continue;
    }

    const projection = corner.xMm * axisX + corner.yMm * axisY;
    if (projection < min) {
      min = projection;
    }
    if (projection > max) {
      max = projection;
    }
  }

  return { min, max };
}

function getEdgeAxes(
  corners: readonly [PointMm, PointMm, PointMm, PointMm]
): readonly [PointMm, PointMm] {
  const e1x = corners[1].xMm - corners[0].xMm;
  const e1y = corners[1].yMm - corners[0].yMm;
  const len1 = Math.hypot(e1x, e1y);

  const e2x = corners[3].xMm - corners[0].xMm;
  const e2y = corners[3].yMm - corners[0].yMm;
  const len2 = Math.hypot(e2x, e2y);

  return [
    len1 > 0 ? { xMm: e1x / len1, yMm: e1y / len1 } : { xMm: 1, yMm: 0 },
    len2 > 0 ? { xMm: e2x / len2, yMm: e2y / len2 } : { xMm: 0, yMm: 1 }
  ];
}

function isFinitePositiveBox(object: ObjectBoundingBoxInput): boolean {
  return (
    Number.isFinite(object.xMm) &&
    Number.isFinite(object.yMm) &&
    Number.isFinite(object.widthMm) &&
    Number.isFinite(object.heightMm) &&
    Number.isFinite(object.rotationDegrees) &&
    object.widthMm > 0 &&
    object.heightMm > 0
  );
}

function isFinitePositiveRect(rect: RectMm): boolean {
  return (
    Number.isFinite(rect.xMm) &&
    Number.isFinite(rect.yMm) &&
    Number.isFinite(rect.widthMm) &&
    Number.isFinite(rect.heightMm) &&
    rect.widthMm > 0 &&
    rect.heightMm > 0
  );
}

/**
 * Checks whether two objects intersect in the same print-area coordinate space
 * using AABB quick-rejection followed by Separating Axis Theorem (SAT) on
 * their oriented bounding boxes.
 */
export function doObjectsIntersectMm(
  a: ObjectBoundingBoxInput,
  b: ObjectBoundingBoxInput,
  epsilon = GEOMETRY_EPSILON_MM
): boolean {
  if (!isFinitePositiveBox(a) || !isFinitePositiveBox(b) || !Number.isFinite(epsilon)) {
    return false;
  }

  const boundsA = getObjectBoundingBoxMm(a);
  const boundsB = getObjectBoundingBoxMm(b);

  if (!doBoundingBoxesIntersectMm(boundsA, boundsB, epsilon)) {
    return false;
  }

  const orientedA = getObjectOrientedBoxMm(a);
  const orientedB = getObjectOrientedBoxMm(b);

  const axes = [...getEdgeAxes(orientedA.corners), ...getEdgeAxes(orientedB.corners)];

  for (const axis of axes) {
    const projA = projectCornersOntoAxis(orientedA.corners, axis.xMm, axis.yMm);
    const projB = projectCornersOntoAxis(orientedB.corners, axis.xMm, axis.yMm);

    if (projA.max < projB.min - epsilon || projB.max < projA.min - epsilon) {
      return false;
    }
  }

  return true;
}

export function isPointInRectMm(
  point: PointMm,
  rect: RectMm,
  epsilon = GEOMETRY_EPSILON_MM
): boolean {
  if (
    !Number.isFinite(point.xMm) ||
    !Number.isFinite(point.yMm) ||
    !isFinitePositiveRect(rect) ||
    !Number.isFinite(epsilon)
  ) {
    return false;
  }

  return (
    point.xMm >= rect.xMm - epsilon &&
    point.xMm <= rect.xMm + rect.widthMm + epsilon &&
    point.yMm >= rect.yMm - epsilon &&
    point.yMm <= rect.yMm + rect.heightMm + epsilon
  );
}

/**
 * Checks whether a print-area-local point lies inside an object's rotated
 * geometry (respecting ellipse geometry when `type === "shape"` and
 * `shape === "ellipse"`, plus visible centered stroke).
 */
export function isPointInObjectMm(
  point: PointMm,
  object: ObjectGeometryQuery,
  epsilon = GEOMETRY_EPSILON_MM
): boolean {
  if (
    !Number.isFinite(point.xMm) ||
    !Number.isFinite(point.yMm) ||
    !isFinitePositiveBox(object) ||
    !Number.isFinite(epsilon)
  ) {
    return false;
  }

  const center = getObjectCenterMm(object);
  const { widthMm, heightMm } = getEffectiveDimensionsMm(object);
  const { cos, sin } = getCosSinDegrees(object.rotationDegrees);

  const dx = point.xMm - center.xMm;
  const dy = point.yMm - center.yMm;

  // Inverse rotate world delta into object-local unrotated coordinates.
  const localX = dx * cos + dy * sin;
  const localY = -dx * sin + dy * cos;

  const halfW = widthMm / 2;
  const halfH = heightMm / 2;

  if (halfW <= 0 || halfH <= 0) {
    return false;
  }

  if (object.type === "shape" && object.shape === "ellipse") {
    const radiusX = halfW + epsilon;
    const radiusY = halfH + epsilon;
    if (radiusX <= 0 || radiusY <= 0) {
      return false;
    }

    const normX = localX / radiusX;
    const normY = localY / radiusY;
    return normX * normX + normY * normY <= 1;
  }

  return (
    Math.abs(localX) <= halfW + epsilon &&
    Math.abs(localY) <= halfH + epsilon
  );
}

export function getPrintAreaRectMm(printArea: PrintArea): RectMm {
  return {
    xMm: 0,
    yMm: 0,
    widthMm: printArea.widthMm,
    heightMm: printArea.heightMm
  };
}

export function getPrintAreaViewRectMm(printArea: PrintArea): RectMm {
  return {
    xMm: printArea.xMm,
    yMm: printArea.yMm,
    widthMm: printArea.widthMm,
    heightMm: printArea.heightMm
  };
}

export function getSafeZoneRectMm(printArea: PrintArea): RectMm {
  return {
    xMm: printArea.safeZoneMm.left,
    yMm: printArea.safeZoneMm.top,
    widthMm:
      printArea.widthMm - printArea.safeZoneMm.left - printArea.safeZoneMm.right,
    heightMm:
      printArea.heightMm - printArea.safeZoneMm.top - printArea.safeZoneMm.bottom
  };
}

export function printAreaPointToViewPointMm(
  point: PointMm,
  printArea: PrintArea
): PointMm {
  return {
    xMm: printArea.xMm + point.xMm,
    yMm: printArea.yMm + point.yMm
  };
}

export function viewPointToPrintAreaPointMm(
  point: PointMm,
  printArea: PrintArea
): PointMm {
  return {
    xMm: point.xMm - printArea.xMm,
    yMm: point.yMm - printArea.yMm
  };
}

export function isObjectWithinRectMm(
  object: ObjectBoundingBoxInput,
  rect: RectMm,
  epsilon = GEOMETRY_EPSILON_MM
): boolean {
  if (
    !isFinitePositiveBox(object) ||
    !isFinitePositiveRect(rect) ||
    !Number.isFinite(epsilon)
  ) {
    return false;
  }

  const bounds = getObjectBoundingBoxMm(object);

  if (
    !Number.isFinite(bounds.left) ||
    !Number.isFinite(bounds.top) ||
    !Number.isFinite(bounds.right) ||
    !Number.isFinite(bounds.bottom)
  ) {
    return false;
  }

  return (
    bounds.left >= rect.xMm - epsilon &&
    bounds.top >= rect.yMm - epsilon &&
    bounds.right <= rect.xMm + rect.widthMm + epsilon &&
    bounds.bottom <= rect.yMm + rect.heightMm + epsilon
  );
}

export function isObjectWithinPrintAreaMm(
  object: ObjectBoundingBoxInput,
  printArea: PrintArea,
  epsilon = GEOMETRY_EPSILON_MM
): boolean {
  return isObjectWithinRectMm(object, getPrintAreaRectMm(printArea), epsilon);
}

export function isObjectWithinSafeZoneMm(
  object: ObjectBoundingBoxInput,
  printArea: PrintArea,
  epsilon = GEOMETRY_EPSILON_MM
): boolean {
  return isObjectWithinRectMm(object, getSafeZoneRectMm(printArea), epsilon);
}
