export {
  EditorEngine,
  EditorEngineError,
  createEditorEngine,
  type EditorChangeEvent,
  type EditorChangeReason,
  type EditorCommandResult,
  type EditorEditingState,
  type EditorEngineOptions,
  type EditorHistoryTransitionResult,
  type EditorSelectionResult,
  type EditorSnapshot,
  type EditorSubscriber,
  type EditorViewChangeResult
} from "./engine";

export {
  DEFAULT_HISTORY_LIMIT,
  type EditorHistoryState
} from "./history";

export {
  AddAssetCommandSchema,
  AddObjectCommandSchema,
  AddViewCommandSchema,
  BatchApplyOperationsCommandSchema,
  BatchUpdateObjectsCommandSchema,
  EditorCommandSchema,
  MoveObjectCommandSchema,
  ObjectUpdatePatchSchema,
  RemoveAssetCommandSchema,
  RemoveObjectCommandSchema,
  RemoveViewCommandSchema,
  RenameDocumentCommandSchema,
  ReorderObjectCommandSchema,
  ResizeObjectCommandSchema,
  RotateObjectCommandSchema,
  UpdateObjectCommandSchema,
  applyCommandToDocument,
  type AddAssetCommand,
  type AddObjectCommand,
  type AddViewCommand,
  type ApplyCommandResult,
  type BatchApplyOperationsCommand,
  type BatchUpdateObjectsCommand,
  type CommandError,
  type CommandErrorCode,
  type CommandIssue,
  type EditorCommand,
  type MoveObjectCommand,
  type ObjectUpdatePatch,
  type ParsedEditorCommand,
  type RemoveAssetCommand,
  type RemoveObjectCommand,
  type RemoveViewCommand,
  type RenameDocumentCommand,
  type ReorderObjectCommand,
  type ResizeObjectCommand,
  type RotateObjectCommand,
  type UpdateObjectCommand
} from "./commands";

export {
  doBoundingBoxesIntersectMm,
  doObjectsIntersectMm,
  getObjectBoundsMm,
  getObjectCenterMm,
  getObjectOrientedBoxMm,
  getPrintAreaRectMm,
  getPrintAreaViewRectMm,
  getSafeZoneRectMm,
  isObjectWithinPrintAreaMm,
  isObjectWithinRectMm,
  isObjectWithinSafeZoneMm,
  isPointInObjectMm,
  isPointInRectMm,
  normalizeRotationDegrees,
  printAreaPointToViewPointMm,
  viewPointToPrintAreaPointMm,
  type ObjectGeometryQuery,
  type OrientedBoxMm,
  type PointMm,
  type RectMm,
  type SizeMm
} from "./geometry";

export {
  DEFAULT_VIEWPORT_STATE,
  ViewportStateSchema,
  createViewportState,
  mmToScreenPx,
  panViewport,
  screenPxToMm,
  updateViewportState,
  zoomViewport,
  type ScreenPointPx,
  type ViewportState
} from "./viewport";
