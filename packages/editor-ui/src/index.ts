export {
  EditorRoot,
  type EditorRootProps
} from "./EditorRoot";

export {
  EditorToolbar,
  type EditorToolbarProps
} from "./EditorToolbar";

export {
  EditorWorkspace,
  EDITOR_PANEL_SIDE_BREAKPOINT_PX,
  EDITOR_PANEL_WIDTH_PX,
  type EditorWorkspaceProps
} from "./EditorWorkspace";

export {
  TextPropertiesPanel,
  type TextPropertiesPanelProps
} from "./TextPropertiesPanel";

export {
  createTextObject,
  DEFAULT_TEXT_COLOR,
  DEFAULT_TEXT_CONTENT,
  DEFAULT_TEXT_FONT_FAMILY,
  DEFAULT_TEXT_FONT_SIZE_MM,
  DEFAULT_TEXT_MAX_HEIGHT_MM,
  DEFAULT_TEXT_MAX_WIDTH_MM,
  type CreateTextObjectError,
  type CreateTextObjectErrorCode,
  type CreateTextObjectOptions,
  type CreateTextObjectResult,
  type TextPrintAreaContext,
  type TextSafeZoneMm
} from "./text/createTextObject";

export {
  addTextObject,
  resolveActivePrintArea,
  type AddTextObjectOptions,
  type AddTextObjectResult
} from "./text/addTextObject";

export {
  createDesignObjectId
} from "./text/createDesignObjectId";

export {
  EditorCanvas,
  type EditorCanvasHandle,
  type EditorCanvasProps
} from "./renderer/EditorCanvas";

export {
  useEditorSnapshot
} from "./engine/useEditorSnapshot";

export {
  createRenderPlan,
  DEFAULT_VIEW_FRAME_MM,
  getActiveGarmentView,
  getObjectNodeTransformMm,
  sortObjectPlans,
  type ObjectNodeTransformMm,
  type RenderObjectPlan,
  type RenderPrintAreaPlan,
  type RenderViewPlan
} from "./renderer/renderPlan";

export {
  computeImageFitLayout,
  getShapeRenderGeometry,
  getTextRenderProps,
  type EllipseShapeRenderGeometry,
  type ImageFitLayout,
  type RectShapeRenderGeometry,
  type ShapeRenderGeometry,
  type TextRenderProps
} from "./renderer/objectMapping";

export {
  clampCanvasZoom,
  computeFitLayout,
  computeFitPxPerMm,
  createCanvasTransform,
  getCanvasScale,
  MAX_CANVAS_ZOOM,
  MIN_CANVAS_ZOOM,
  mmToStagePx,
  screenPxToStageMm,
  stagePxToMm,
  type CanvasTransform,
  type FitLayout,
  type StageSizePx,
  type ViewFrameMm
} from "./renderer/transform";

export {
  findImageAsset,
  resolveImageAssetUrl,
  type AssetUrlResolver
} from "./renderer/image";

export {
  canDragObject,
  commitObjectMove,
  nodeCenterToObjectPositionMm,
  type DragPositionMm,
  type ObjectMoveCommit
} from "./interaction/dragObject";

export {
  getViewportCenterAnchor,
  panEditorBy,
  switchEditorView,
  zoomEditorAt,
  zoomEditorBy
} from "./interaction/viewportActions";

export {
  getMarqueeRectMm,
  getObjectTransform,
  getObjectTransforms,
  getOppositeHandle,
  getRotationDeltaDegrees,
  getRotationHandlePointMm,
  getSelectionBoxForTransform,
  getSelectionBoxMm,
  getSelectionHandlePointMm,
  getSelectionOffsets,
  getTransformBoundsMm,
  getTransformIdsInRect,
  getUniformScaleForHandle,
  MIN_TRANSFORM_SCALE,
  MIN_TRANSFORM_SIZE_MM,
  normalizeDegrees,
  objectLocalToViewPointMm,
  rectsIntersectMm,
  resizeTransform,
  RESIZE_HANDLES,
  rotateTransform,
  rotateTransformsAboutPivot,
  scaleTransformsAboutPivot,
  toBatchOperations,
  translateTransform,
  translateTransforms,
  unwrapRotationDelta,
  viewPointToObjectLocalMm,
  type MarqueeRectMm,
  type ObjectTransformMm,
  type PrintAreaOffsetMm,
  type ResizeHandle,
  type SelectionBoxMm
} from "./interaction/objectTransforms";

export {
  commitTransforms,
  createTransformSession,
  getSelectionBoxForTransforms,
  transformsById,
  updateTransformSession,
  type TransformCommitResult,
  type TransformMode,
  type TransformSession
} from "./interaction/transformSession";

export {
  useTransformInteraction,
  type TransformInteractionOptions,
  type TransformInteractionResult,
  type TransformPointerEvent
} from "./interaction/useTransformInteraction";

export {
  TransformOverlay,
  type OverlayPointerEvent,
  type TransformOverlayProps
} from "./renderer/TransformOverlay";
