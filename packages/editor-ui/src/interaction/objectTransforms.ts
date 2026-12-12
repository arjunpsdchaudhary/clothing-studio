import type { DesignObject } from "@clothing-studio/design-types";
import type {
  BatchUpdateObjectsCommand,
  PointMm
} from "@clothing-studio/canvas-core";

export type ResizeHandle = "n" | "s" | "e" | "w" | "nw" | "ne" | "se" | "sw";

export const RESIZE_HANDLES: readonly ResizeHandle[] = [
  "nw",
  "n",
  "ne",
  "e",
  "se",
  "s",
  "sw",
  "w"
];

export const MIN_TRANSFORM_SIZE_MM = 1;

/**
 * Serializable geometry for one object during a transformation. This is editor
 * state only: it is converted into a validated engine command on commit and is
 * never stored in the canonical document.
 */
export interface ObjectTransformMm {
  readonly objectId: string;
  readonly printAreaId: string;
  readonly xMm: number;
  readonly yMm: number;
  readonly widthMm: number;
  readonly heightMm: number;
  readonly rotationDegrees: number;
}

export interface SelectionBoxMm {
  readonly centerXMm: number;
  readonly centerYMm: number;
  readonly widthMm: number;
  readonly heightMm: number;
  readonly rotationDegrees: number;
}

export interface PrintAreaOffsetMm {
  readonly xMm: number;
  readonly yMm: number;
}

type BatchOperation = BatchUpdateObjectsCommand["operations"][number];

function isFiniteNumber(value: number): boolean {
  return Number.isFinite(value);
}

function isValidTransform(transform: ObjectTransformMm): boolean {
  return (
    isFiniteNumber(transform.xMm) &&
    isFiniteNumber(transform.yMm) &&
    isFiniteNumber(transform.widthMm) &&
    isFiniteNumber(transform.heightMm) &&
    isFiniteNumber(transform.rotationDegrees) &&
    transform.widthMm > 0 &&
    transform.heightMm > 0
  );
}

export function getObjectTransform(object: DesignObject): ObjectTransformMm {
  return {
    objectId: object.id,
    printAreaId: object.printAreaId,
    xMm: object.xMm,
    yMm: object.yMm,
    widthMm: object.widthMm,
    heightMm: object.heightMm,
    rotationDegrees: object.rotationDegrees
  };
}

export function getObjectTransforms(
  objects: readonly DesignObject[]
): ObjectTransformMm[] {
  return objects.map(getObjectTransform);
}

export function translateTransform(
  transform: ObjectTransformMm,
  deltaXMm: number,
  deltaYMm: number
): ObjectTransformMm {
  if (!isFiniteNumber(deltaXMm) || !isFiniteNumber(deltaYMm)) {
    return transform;
  }

  return {
    ...transform,
    xMm: transform.xMm + deltaXMm,
    yMm: transform.yMm + deltaYMm
  };
}

export function translateTransforms(
  transforms: readonly ObjectTransformMm[],
  deltaXMm: number,
  deltaYMm: number
): ObjectTransformMm[] {
  return transforms.map((transform) =>
    translateTransform(transform, deltaXMm, deltaYMm)
  );
}

/**
 * Converts a view-space millimetre point into the object's unrotated local
 * coordinate space (the same frame as `xMm`/`yMm`).
 */
export function viewPointToObjectLocalMm(
  pointMm: PointMm,
  transform: ObjectTransformMm,
  printAreaOffset: PrintAreaOffsetMm
): PointMm {
  const localXMm = pointMm.xMm - printAreaOffset.xMm;
  const localYMm = pointMm.yMm - printAreaOffset.yMm;
  const centerXMm = transform.xMm + transform.widthMm / 2;
  const centerYMm = transform.yMm + transform.heightMm / 2;
  const radians = (-transform.rotationDegrees * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const dx = localXMm - centerXMm;
  const dy = localYMm - centerYMm;

  return {
    xMm: centerXMm + dx * cos - dy * sin,
    yMm: centerYMm + dx * sin + dy * cos
  };
}

/**
 * Resizes one object from a handle. `pointerLocalMm` must already be in the
 * object's unrotated local frame.
 *
 * The opposite corner/edge is anchored in view space, not merely in the
 * object's local frame: rotation happens around the object centre, so a local
 * resize would otherwise shift the anchor in view space by
 * `(I - R) * (oldCenter - newCenter)`. Compensating that shift keeps rotated
 * objects visually stable while resizing.
 */
export function resizeTransform(
  transform: ObjectTransformMm,
  handle: ResizeHandle,
  pointerLocalMm: PointMm,
  minSizeMm = MIN_TRANSFORM_SIZE_MM
): ObjectTransformMm {
  if (
    !isValidTransform(transform) ||
    !isFiniteNumber(pointerLocalMm.xMm) ||
    !isFiniteNumber(pointerLocalMm.yMm) ||
    !isFiniteNumber(minSizeMm) ||
    minSizeMm <= 0
  ) {
    return transform;
  }

  const originalRight = transform.xMm + transform.widthMm;
  const originalBottom = transform.yMm + transform.heightMm;
  // Existing objects smaller than the policy minimum stay transformable:
  // they may not shrink further, but they may grow.
  const minWidthMm = Math.min(minSizeMm, transform.widthMm);
  const minHeightMm = Math.min(minSizeMm, transform.heightMm);

  let left = transform.xMm;
  let top = transform.yMm;
  let right = originalRight;
  let bottom = originalBottom;

  if (handle.includes("w")) {
    left = Math.min(pointerLocalMm.xMm, originalRight - minWidthMm);
  }
  if (handle.includes("e")) {
    right = Math.max(pointerLocalMm.xMm, transform.xMm + minWidthMm);
  }
  if (handle.includes("n")) {
    top = Math.min(pointerLocalMm.yMm, originalBottom - minHeightMm);
  }
  if (handle.includes("s")) {
    bottom = Math.max(pointerLocalMm.yMm, transform.yMm + minHeightMm);
  }

  const next: ObjectTransformMm = {
    ...transform,
    xMm: left,
    yMm: top,
    widthMm: right - left,
    heightMm: bottom - top
  };

  if (!isValidTransform(next)) {
    return transform;
  }

  if (transform.rotationDegrees === 0) {
    return next;
  }

  const radians = (transform.rotationDegrees * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const oldCenterXMm = transform.xMm + transform.widthMm / 2;
  const oldCenterYMm = transform.yMm + transform.heightMm / 2;
  const newCenterXMm = next.xMm + next.widthMm / 2;
  const newCenterYMm = next.yMm + next.heightMm / 2;
  const centerDxMm = oldCenterXMm - newCenterXMm;
  const centerDyMm = oldCenterYMm - newCenterYMm;

  // (I - R) * (oldCenter - newCenter) in view-space millimetres.
  const shiftXMm = centerDxMm - cos * centerDxMm + sin * centerDyMm;
  const shiftYMm = centerDyMm - sin * centerDxMm - cos * centerDyMm;

  const shifted: ObjectTransformMm = {
    ...next,
    xMm: next.xMm + shiftXMm,
    yMm: next.yMm + shiftYMm
  };

  return isValidTransform(shifted) ? shifted : next;
}

/** Rotates one object around its own centre. */
export function rotateTransform(
  transform: ObjectTransformMm,
  deltaDegrees: number
): ObjectTransformMm {
  if (!isValidTransform(transform) || !isFiniteNumber(deltaDegrees)) {
    return transform;
  }

  return { ...transform, rotationDegrees: transform.rotationDegrees + deltaDegrees };
}

/** Converts an object-local point back into view-space millimetres. */
export function objectLocalToViewPointMm(
  pointMm: PointMm,
  transform: ObjectTransformMm,
  printAreaOffset: PrintAreaOffsetMm
): PointMm {
  const centerXMm = transform.xMm + transform.widthMm / 2;
  const centerYMm = transform.yMm + transform.heightMm / 2;
  const radians = (transform.rotationDegrees * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const dx = pointMm.xMm - centerXMm;
  const dy = pointMm.yMm - centerYMm;

  return {
    xMm: printAreaOffset.xMm + centerXMm + dx * cos - dy * sin,
    yMm: printAreaOffset.yMm + centerYMm + dx * sin + dy * cos
  };
}

/**
 * AABB of all selected objects in view-space millimetres. Used for the
 * multi-selection bounding box and shared transform pivot.
 */
export function getSelectionBoxMm(
  transforms: readonly ObjectTransformMm[],
  offsets: ReadonlyMap<string, PrintAreaOffsetMm>
): SelectionBoxMm {
  if (transforms.length === 0) {
    return { centerXMm: 0, centerYMm: 0, widthMm: 0, heightMm: 0, rotationDegrees: 0 };
  }

  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const transform of transforms) {
    if (!isValidTransform(transform)) {
      continue;
    }

    const offset = offsets.get(transform.printAreaId) ?? { xMm: 0, yMm: 0 };
    const radians = (transform.rotationDegrees * Math.PI) / 180;
    const cos = Math.cos(radians);
    const sin = Math.sin(radians);
    const centerXMm = transform.xMm + transform.widthMm / 2;
    const centerYMm = transform.yMm + transform.heightMm / 2;
    const halfW = transform.widthMm / 2;
    const halfH = transform.heightMm / 2;

    for (const [dx, dy] of [
      [-halfW, -halfH],
      [halfW, -halfH],
      [halfW, halfH],
      [-halfW, halfH]
    ] as const) {
      const xMm = offset.xMm + centerXMm + dx * cos - dy * sin;
      const yMm = offset.yMm + centerYMm + dx * sin + dy * cos;
      minX = Math.min(minX, xMm);
      minY = Math.min(minY, yMm);
      maxX = Math.max(maxX, xMm);
      maxY = Math.max(maxY, yMm);
    }
  }

  if (!isFiniteNumber(minX) || !isFiniteNumber(minY)) {
    return { centerXMm: 0, centerYMm: 0, widthMm: 0, heightMm: 0, rotationDegrees: 0 };
  }

  return {
    centerXMm: (minX + maxX) / 2,
    centerYMm: (minY + maxY) / 2,
    widthMm: maxX - minX,
    heightMm: maxY - minY,
    rotationDegrees: 0
  };
}

export function getSelectionOffsets(
  transforms: readonly ObjectTransformMm[],
  printAreas: readonly { readonly id: string; readonly xMm: number; readonly yMm: number }[]
): Map<string, PrintAreaOffsetMm> {
  const offsets = new Map<string, PrintAreaOffsetMm>();

  for (const area of printAreas) {
    offsets.set(area.id, { xMm: area.xMm, yMm: area.yMm });
  }

  for (const transform of transforms) {
    if (!offsets.has(transform.printAreaId)) {
      offsets.set(transform.printAreaId, { xMm: 0, yMm: 0 });
    }
  }

  return offsets;
}

const OPPOSITE_HANDLE: Readonly<Record<ResizeHandle, ResizeHandle>> = {
  n: "s",
  s: "n",
  e: "w",
  w: "e",
  nw: "se",
  ne: "sw",
  se: "nw",
  sw: "ne"
};

export const MIN_TRANSFORM_SCALE = 0.01;

/**
 * Oriented selection box for a single object, expressed in view-space
 * millimetres (print-area offset included).
 */
export function getSelectionBoxForTransform(
  transform: ObjectTransformMm,
  offset: PrintAreaOffsetMm
): SelectionBoxMm {
  return {
    centerXMm: offset.xMm + transform.xMm + transform.widthMm / 2,
    centerYMm: offset.yMm + transform.yMm + transform.heightMm / 2,
    widthMm: transform.widthMm,
    heightMm: transform.heightMm,
    rotationDegrees: transform.rotationDegrees
  };
}

/** Position of one resize handle on a selection box, in view millimetres. */
export function getSelectionHandlePointMm(
  box: SelectionBoxMm,
  handle: ResizeHandle
): PointMm {
  const halfWidth = box.widthMm / 2;
  const halfHeight = box.heightMm / 2;
  const localX =
    handle.includes("w") ? -halfWidth : handle.includes("e") ? halfWidth : 0;
  const localY =
    handle.includes("n") ? -halfHeight : handle.includes("s") ? halfHeight : 0;
  const radians = (box.rotationDegrees * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);

  return {
    xMm: box.centerXMm + localX * cos - localY * sin,
    yMm: box.centerYMm + localX * sin + localY * cos
  };
}

/** Rotation handle position: outside the top edge, in view millimetres. */
export function getRotationHandlePointMm(
  box: SelectionBoxMm,
  distanceMm: number
): PointMm {
  const radians = (box.rotationDegrees * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const localX = 0;
  const localY = -box.heightMm / 2 - distanceMm;

  return {
    xMm: box.centerXMm + localX * cos - localY * sin,
    yMm: box.centerYMm + localX * sin + localY * cos
  };
}

export function getOppositeHandle(handle: ResizeHandle): ResizeHandle {
  return OPPOSITE_HANDLE[handle];
}

/**
 * Scale for a resize handle, computed so the opposite handle stays anchored.
 * The pointer is projected onto the vector from the anchor to the dragged
 * handle, which keeps the result stable for rotated selections and clamps
 * inversion to a minimum positive scale.
 */
export function getUniformScaleForHandle(
  handle: ResizeHandle,
  box: SelectionBoxMm,
  pointerViewMm: PointMm
): number {
  if (
    !isFiniteNumber(pointerViewMm.xMm) ||
    !isFiniteNumber(pointerViewMm.yMm) ||
    box.widthMm <= 0 ||
    box.heightMm <= 0
  ) {
    return 1;
  }

  const anchor = getSelectionHandlePointMm(box, getOppositeHandle(handle));
  const handlePoint = getSelectionHandlePointMm(box, handle);
  const vectorX = handlePoint.xMm - anchor.xMm;
  const vectorY = handlePoint.yMm - anchor.yMm;
  const denominator = vectorX * vectorX + vectorY * vectorY;

  if (!isFiniteNumber(denominator) || denominator <= 0) {
    return 1;
  }

  const scale =
    ((pointerViewMm.xMm - anchor.xMm) * vectorX +
      (pointerViewMm.yMm - anchor.yMm) * vectorY) /
    denominator;

  return isFiniteNumber(scale)
    ? Math.max(scale, MIN_TRANSFORM_SCALE)
    : 1;
}

/** Normalizes an angle in degrees to the range (-180, 180]. */
export function normalizeDegrees(degrees: number): number {
  if (!isFiniteNumber(degrees)) {
    return 0;
  }

  const wrapped = ((degrees + 180) % 360 + 360) % 360 - 180;
  return wrapped === -180 ? 180 : wrapped;
}

/**
 * Rotation angle between two pointer positions around a pivot.
 * The result is normalized, so callers that need continuous multi-turn
 * rotation should unwrap successive deltas.
 */
export function getRotationDeltaDegrees(
  pivot: PointMm,
  startPointerMm: PointMm,
  currentPointerMm: PointMm
): number {
  if (
    !isFiniteNumber(pivot.xMm) ||
    !isFiniteNumber(pivot.yMm) ||
    !isFiniteNumber(startPointerMm.xMm) ||
    !isFiniteNumber(startPointerMm.yMm) ||
    !isFiniteNumber(currentPointerMm.xMm) ||
    !isFiniteNumber(currentPointerMm.yMm)
  ) {
    return 0;
  }

  const startAngle = Math.atan2(
    startPointerMm.yMm - pivot.yMm,
    startPointerMm.xMm - pivot.xMm
  );
  const currentAngle = Math.atan2(
    currentPointerMm.yMm - pivot.yMm,
    currentPointerMm.xMm - pivot.xMm
  );

  return normalizeDegrees(((currentAngle - startAngle) * 180) / Math.PI);
}

/**
 * Chooses the representation of `delta` closest to `previous`, allowing a
 * rotation gesture to continue past 180 degrees without jumping.
 */
export function unwrapRotationDelta(
  deltaDegrees: number,
  previousDegrees: number
): number {
  if (!isFiniteNumber(deltaDegrees) || !isFiniteNumber(previousDegrees)) {
    return 0;
  }

  return deltaDegrees + 360 * Math.round((previousDegrees - deltaDegrees) / 360);
}

export interface MarqueeRectMm {
  readonly xMm: number;
  readonly yMm: number;
  readonly widthMm: number;
  readonly heightMm: number;
}

/** Normalized rectangle between two view-space points. */
export function getMarqueeRectMm(
  startMm: PointMm,
  currentMm: PointMm
): MarqueeRectMm {
  const xMm = Math.min(startMm.xMm, currentMm.xMm);
  const yMm = Math.min(startMm.yMm, currentMm.yMm);

  return {
    xMm,
    yMm,
    widthMm: Math.abs(currentMm.xMm - startMm.xMm),
    heightMm: Math.abs(currentMm.yMm - startMm.yMm)
  };
}

export function rectsIntersectMm(
  first: MarqueeRectMm,
  second: MarqueeRectMm
): boolean {
  return (
    first.xMm <= second.xMm + second.widthMm &&
    first.xMm + first.widthMm >= second.xMm &&
    first.yMm <= second.yMm + second.heightMm &&
    first.yMm + first.heightMm >= second.yMm
  );
}

/** View-space AABB of one transform, including its rotation. */
export function getTransformBoundsMm(
  transform: ObjectTransformMm,
  offset: PrintAreaOffsetMm
): MarqueeRectMm {
  const radians = (transform.rotationDegrees * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const centerXMm = offset.xMm + transform.xMm + transform.widthMm / 2;
  const centerYMm = offset.yMm + transform.yMm + transform.heightMm / 2;
  const halfWidth = transform.widthMm / 2;
  const halfHeight = transform.heightMm / 2;

  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const [dx, dy] of [
    [-halfWidth, -halfHeight],
    [halfWidth, -halfHeight],
    [halfWidth, halfHeight],
    [-halfWidth, halfHeight]
  ] as const) {
    const xMm = centerXMm + dx * cos - dy * sin;
    const yMm = centerYMm + dx * sin + dy * cos;
    minX = Math.min(minX, xMm);
    minY = Math.min(minY, yMm);
    maxX = Math.max(maxX, xMm);
    maxY = Math.max(maxY, yMm);
  }

  return {
    xMm: minX,
    yMm: minY,
    widthMm: maxX - minX,
    heightMm: maxY - minY
  };
}

/** IDs of transforms whose rotated bounds intersect a marquee rectangle. */
export function getTransformIdsInRect(
  transforms: readonly ObjectTransformMm[],
  offsets: ReadonlyMap<string, PrintAreaOffsetMm>,
  rect: MarqueeRectMm
): string[] {
  const ids: string[] = [];

  for (const transform of transforms) {
    if (!isValidTransform(transform)) {
      continue;
    }

    const offset = offsets.get(transform.printAreaId) ?? {
      xMm: 0,
      yMm: 0
    };

    if (rectsIntersectMm(rect, getTransformBoundsMm(transform, offset))) {
      ids.push(transform.objectId);
    }
  }

  return ids;
}

/**
 * Shared lower bound for a uniform selection scale.
 *
 * Every object uses the same scale, so relative geometry is preserved. The
 * floor is the largest per-object requirement, where an object's requirement
 * is derived from `min(policyMinimum, currentSize)`: normal objects stop
 * shrinking at the policy minimum, while objects that are already smaller may
 * not shrink at all (they are never forced to grow by a shrink gesture).
 */
function getSharedScaleFloor(
  transforms: readonly ObjectTransformMm[]
): number {
  let floor = 0;

  for (const transform of transforms) {
    if (!isValidTransform(transform)) {
      continue;
    }

    const minWidthMm = Math.min(MIN_TRANSFORM_SIZE_MM, transform.widthMm);
    const minHeightMm = Math.min(MIN_TRANSFORM_SIZE_MM, transform.heightMm);

    floor = Math.max(
      floor,
      minWidthMm / transform.widthMm,
      minHeightMm / transform.heightMm
    );
  }

  return floor > 0 && isFiniteNumber(floor) ? floor : 1;
}

export function scaleTransformsAboutPivot(
  transforms: readonly ObjectTransformMm[],
  offsets: ReadonlyMap<string, PrintAreaOffsetMm>,
  pivot: PointMm,
  scale: number
): ObjectTransformMm[] {
  if (
    transforms.length === 0 ||
    !isFiniteNumber(scale) ||
    scale <= 0 ||
    !isFiniteNumber(pivot.xMm) ||
    !isFiniteNumber(pivot.yMm)
  ) {
    return [...transforms];
  }

  // One effective scale for the whole selection: clamping each object
  // independently would break relative sizes and positions.
  const effectiveScale = Math.max(scale, getSharedScaleFloor(transforms));

  return transforms.map((transform) => {
    if (!isValidTransform(transform)) {
      return transform;
    }

    const offset = offsets.get(transform.printAreaId) ?? { xMm: 0, yMm: 0 };
    const centerViewXMm = offset.xMm + transform.xMm + transform.widthMm / 2;
    const centerViewYMm = offset.yMm + transform.yMm + transform.heightMm / 2;
    const nextCenterViewXMm =
      pivot.xMm + (centerViewXMm - pivot.xMm) * effectiveScale;
    const nextCenterViewYMm =
      pivot.yMm + (centerViewYMm - pivot.yMm) * effectiveScale;
    const widthMm = transform.widthMm * effectiveScale;
    const heightMm = transform.heightMm * effectiveScale;

    const next: ObjectTransformMm = {
      ...transform,
      xMm: nextCenterViewXMm - offset.xMm - widthMm / 2,
      yMm: nextCenterViewYMm - offset.yMm - heightMm / 2,
      widthMm,
      heightMm
    };

    return isFiniteNumber(next.xMm) &&
      isFiniteNumber(next.yMm) &&
      isFiniteNumber(next.widthMm) &&
      isFiniteNumber(next.heightMm)
      ? next
      : transform;
  });
}

export function rotateTransformsAboutPivot(
  transforms: readonly ObjectTransformMm[],
  offsets: ReadonlyMap<string, PrintAreaOffsetMm>,
  pivot: PointMm,
  deltaDegrees: number
): ObjectTransformMm[] {
  if (
    !isFiniteNumber(deltaDegrees) ||
    !isFiniteNumber(pivot.xMm) ||
    !isFiniteNumber(pivot.yMm)
  ) {
    return [...transforms];
  }

  const radians = (deltaDegrees * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);

  return transforms.map((transform) => {
    const offset = offsets.get(transform.printAreaId) ?? { xMm: 0, yMm: 0 };
    const centerViewXMm = offset.xMm + transform.xMm + transform.widthMm / 2;
    const centerViewYMm = offset.yMm + transform.yMm + transform.heightMm / 2;
    const dx = centerViewXMm - pivot.xMm;
    const dy = centerViewYMm - pivot.yMm;
    const nextCenterViewXMm = pivot.xMm + dx * cos - dy * sin;
    const nextCenterViewYMm = pivot.yMm + dx * sin + dy * cos;

    const next: ObjectTransformMm = {
      ...transform,
      xMm: nextCenterViewXMm - offset.xMm - transform.widthMm / 2,
      yMm: nextCenterViewYMm - offset.yMm - transform.heightMm / 2,
      rotationDegrees: transform.rotationDegrees + deltaDegrees
    };

    return isValidTransform(next) ? next : transform;
  });
}

/** Builds one `update_object` operation per transform for an atomic batch. */
export function toBatchOperations(
  transforms: readonly ObjectTransformMm[]
): BatchOperation[] {
  return transforms.map((transform) => ({
    type: "update_object",
    objectId: transform.objectId,
    patch: {
      xMm: transform.xMm,
      yMm: transform.yMm,
      widthMm: transform.widthMm,
      heightMm: transform.heightMm,
      rotationDegrees: transform.rotationDegrees
    }
  }));
}
