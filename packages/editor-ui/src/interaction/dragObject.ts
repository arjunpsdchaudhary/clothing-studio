import type {
  CommandError,
  EditorCommandResult,
  EditorEngine
} from "@clothing-studio/canvas-core";
import type { DesignObject } from "@clothing-studio/design-types";

export interface DragPositionMm {
  readonly xMm: number;
  readonly yMm: number;
}

export interface ObjectMoveCommit {
  readonly ok: boolean;
  readonly error: CommandError | undefined;
}

/**
 * Locked objects remain selectable in the editor but cannot be dragged or
 * modified. The engine remains the authoritative enforcement point.
 */
export function canDragObject(object: DesignObject): boolean {
  return !object.locked;
}

/**
 * Converts a Konva node centre (in print-area-local millimetres) back into the
 * canonical top-left object position stored by `DesignDocument`.
 */
export function nodeCenterToObjectPositionMm(
  object: DesignObject,
  centerXMm: number,
  centerYMm: number
): DragPositionMm {
  return {
    xMm: centerXMm - object.widthMm / 2,
    yMm: centerYMm - object.heightMm / 2
  };
}

/**
 * Commits one completed drag as exactly one engine command. Per-pointer
 * movement never dispatches, so a full drag produces a single undo entry.
 */
export function commitObjectMove(
  engine: EditorEngine,
  object: DesignObject,
  position: DragPositionMm
): ObjectMoveCommit {
  if (!Number.isFinite(position.xMm) || !Number.isFinite(position.yMm)) {
    return {
      ok: false,
      error: {
        code: "invalid_command",
        message: "Dragged object position must be finite"
      }
    };
  }

  if (object.locked) {
    return {
      ok: false,
      error: {
        code: "object_locked",
        message: `Object "${object.id}" is locked and cannot be moved`
      }
    };
  }

  const result: EditorCommandResult = engine.dispatch({
    type: "move_object",
    objectId: object.id,
    xMm: position.xMm,
    yMm: position.yMm
  });

  return result.ok
    ? { ok: true, error: undefined }
    : { ok: false, error: result.error };
}
