import type { CommandError, EditorEngine, PointMm } from "@clothing-studio/canvas-core";
import {
  getOppositeHandle,
  getSelectionBoxForTransform,
  getSelectionBoxMm,
  getSelectionHandlePointMm,
  getUniformScaleForHandle,
  resizeTransform,
  rotateTransform,
  rotateTransformsAboutPivot,
  scaleTransformsAboutPivot,
  toBatchOperations,
  translateTransforms,
  viewPointToObjectLocalMm,
  type ObjectTransformMm,
  type PrintAreaOffsetMm,
  type ResizeHandle,
  type SelectionBoxMm
} from "./objectTransforms";

export type TransformMode = "move" | "resize" | "rotate";

/**
 * Serializable snapshot of an in-progress transform. It lives only in editor
 * memory: the canonical document is untouched until the gesture commits one
 * engine command.
 */
export interface TransformSession {
  readonly mode: TransformMode;
  readonly handle: ResizeHandle | undefined;
  readonly startPointerViewMm: PointMm;
  readonly box: SelectionBoxMm;
  readonly offsets: ReadonlyMap<string, PrintAreaOffsetMm>;
  readonly initialTransforms: readonly ObjectTransformMm[];
}

export interface TransformCommitResult {
  readonly ok: boolean;
  readonly error: CommandError | undefined;
}

function offsetFor(
  transform: ObjectTransformMm,
  offsets: ReadonlyMap<string, PrintAreaOffsetMm>
): PrintAreaOffsetMm {
  return offsets.get(transform.printAreaId) ?? { xMm: 0, yMm: 0 };
}

/**
 * Oriented box for one selected object, axis-aligned bounds for several.
 * Multi-object rotation uses the bounding-box centre as its shared pivot.
 */
export function getSelectionBoxForTransforms(
  transforms: readonly ObjectTransformMm[],
  offsets: ReadonlyMap<string, PrintAreaOffsetMm>
): SelectionBoxMm | undefined {
  const first = transforms[0];

  if (!first) {
    return undefined;
  }

  if (transforms.length === 1) {
    return getSelectionBoxForTransform(first, offsetFor(first, offsets));
  }

  return getSelectionBoxMm(transforms, offsets);
}

export function createTransformSession(
  mode: TransformMode,
  handle: ResizeHandle | undefined,
  startPointerViewMm: PointMm,
  initialTransforms: readonly ObjectTransformMm[],
  offsets: ReadonlyMap<string, PrintAreaOffsetMm>,
  boxTransforms: readonly ObjectTransformMm[] = initialTransforms
): TransformSession | undefined {
  // The handle frame must describe exactly the objects this gesture can
  // transform. `boxTransforms` may override geometry for those objects, but an
  // entry for an object outside `initialTransforms` (for example a locked
  // object that is merely selected) is ignored: it would place handles and
  // rotation pivots on geometry the gesture cannot modify.
  const boxById = new Map(
    boxTransforms.map((transform) => [transform.objectId, transform] as const)
  );
  const boxSource = initialTransforms.map(
    (transform) => boxById.get(transform.objectId) ?? transform
  );
  const box = getSelectionBoxForTransforms(boxSource, offsets);

  if (!box) {
    return undefined;
  }

  return {
    mode,
    handle,
    startPointerViewMm,
    box,
    offsets,
    initialTransforms
  };
}

/**
 * Computes preview geometry for the current pointer position. The result is
 * rendering data only; it is never written into `DesignDocument`.
 */
export function updateTransformSession(
  session: TransformSession,
  pointerViewMm: PointMm,
  rotationDeltaDegrees = 0
): ObjectTransformMm[] {
  if (session.mode === "move") {
    return translateTransforms(
      session.initialTransforms,
      pointerViewMm.xMm - session.startPointerViewMm.xMm,
      pointerViewMm.yMm - session.startPointerViewMm.yMm
    );
  }

  if (session.mode === "rotate") {
    // A zero rotation is the identity. Return the initial geometry verbatim
    // instead of reconstructing centres about the pivot, which can introduce
    // floating-point noise at canvas-scale coordinates (L1).
    if (rotationDeltaDegrees === 0) {
      return [...session.initialTransforms];
    }

    if (session.initialTransforms.length === 1) {
      const first = session.initialTransforms[0];
      return first
        ? [rotateTransform(first, rotationDeltaDegrees)]
        : [...session.initialTransforms];
    }

    return rotateTransformsAboutPivot(
      session.initialTransforms,
      session.offsets,
      { xMm: session.box.centerXMm, yMm: session.box.centerYMm },
      rotationDeltaDegrees
    );
  }

  // A zero-movement resize must return the initial geometry exactly. The
  // rotated path below round-trips the handle point through view/local
  // frames, which can shift single-object geometry by ~1e-14 mm and would
  // otherwise look like a real change to an exact-equality check (L1).
  if (
    pointerViewMm.xMm === session.startPointerViewMm.xMm &&
    pointerViewMm.yMm === session.startPointerViewMm.yMm
  ) {
    return [...session.initialTransforms];
  }

  const handle = session.handle;
  if (!handle) {
    return [...session.initialTransforms];
  }

  // Resize is relative to where the gesture started: moving the pointer by a
  // delta moves the handle by the same delta instead of snapping the handle to
  // the initial pointer position inside its hit area.
  const handlePoint = getSelectionHandlePointMm(session.box, handle);
  const effectivePointerViewMm = {
    xMm:
      handlePoint.xMm +
      (pointerViewMm.xMm - session.startPointerViewMm.xMm),
    yMm:
      handlePoint.yMm +
      (pointerViewMm.yMm - session.startPointerViewMm.yMm)
  };

  if (session.initialTransforms.length === 1) {
    const first = session.initialTransforms[0];
    if (!first) {
      return [];
    }

    const local = viewPointToObjectLocalMm(
      effectivePointerViewMm,
      first,
      offsetFor(first, session.offsets)
    );

    return [resizeTransform(first, handle, local)];
  }

  const anchor = getSelectionHandlePointMm(
    session.box,
    getOppositeHandle(handle)
  );
  const scale = getUniformScaleForHandle(handle, session.box, effectivePointerViewMm);

  return scaleTransformsAboutPivot(
    session.initialTransforms,
    session.offsets,
    anchor,
    scale
  );
}

/**
 * Commits preview transforms as exactly one engine command, producing one
 * undo entry. A single object uses a plain `update_object`; several objects
 * use the atomic `batch_update_objects` command.
 */
export function commitTransforms(
  engine: EditorEngine,
  transforms: readonly ObjectTransformMm[]
): TransformCommitResult {
  if (transforms.length === 0) {
    return { ok: true, error: undefined };
  }

  const operations = toBatchOperations(transforms);
  const result = engine.dispatch(
    operations.length === 1 && operations[0]
      ? operations[0]
      : { type: "batch_update_objects", operations }
  );

  return result.ok
    ? { ok: true, error: undefined }
    : { ok: false, error: result.error };
}

export function transformsById(
  transforms: readonly ObjectTransformMm[]
): Map<string, ObjectTransformMm> {
  return new Map(
    transforms.map((transform) => [transform.objectId, transform])
  );
}
