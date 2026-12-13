export {
  EditorRoot,
  type EditorRootProps
} from "./EditorRootLayout";

export {
  EditorInspector,
  type EditorInspectorProps,
  type InspectorTab
} from "./inspector/EditorInspector";

export {
  EDITOR_SECTIONS,
  getSectionDefinition,
  type EditorSectionDefinition,
  type EditorSectionId,
  type EditorSectionStatus
} from "./panels/sections";

export {
  DesignPanel,
  type DesignPanelProps
} from "./panels/DesignPanel";

export {
  ElementsPanel,
  type ElementsPanelProps
} from "./panels/ElementsPanel";

export {
  TextPanel,
  type TextPanelProps
} from "./panels/TextPanel";

export {
  UploadsPanel,
  type UploadsPanelProps
} from "./panels/UploadsPanel";

export {
  LibraryPanel,
  type LibraryPanelProps
} from "./panels/LibraryPanel";

export {
  UnavailablePanel,
  type UnavailablePanelProps,
  type PlannedFeature
} from "./panels/UnavailablePanel";

export {
  useEditorWorkflow,
  type EditorWorkflow,
  type EditorWorkflowOptions,
  type DragPayload,
  type DropTarget
} from "./workflow/useEditorWorkflow";

export {
  computeAlignmentUpdates,
  duplicateObjects,
  findObjectsById,
  getActiveViewObjects,
  getLayerEntries,
  getNextZIndex,
  getReorderTargetIndex,
  insertDesignObject,
  removeObjects,
  resolveTargetPrintArea,
  updateObjects,
  type AlignmentMode,
  type LayerEntry,
  type WorkflowActionResult
} from "./workflow/objectActions";

export {
  createShapeObject,
  SHAPE_PRESETS,
  type CreateShapeObjectOptions,
  type CreateShapeObjectResult,
  type ShapeKind,
  type ShapePreset
} from "./workflow/createShapeObject";

export {
  createPresetTextObject,
  FONT_FAMILIES,
  TEXT_PRESETS,
  type CreatePresetTextOptions,
  type CreatePresetTextResult,
  type TextPreset
} from "./workflow/textPresets";

export {
  getPrintableRectMm,
  placeObjectByRotatedBoundsMm,
  resolveDropPositionMm,
  type PlaceableObjectMm,
  type PlacementMm,
  type RotatedPlacementResult
} from "./workflow/placement";

export {
  EditorIcon,
  type EditorIconName,
  type EditorIconProps
} from "./ui/icons";

export {
  EDITOR_COLORS,
  EDITOR_CONTROL,
  EDITOR_FONT_STACK,
  EDITOR_RADIUS,
  EDITOR_SPACE,
  EDITOR_TYPE
} from "./ui/tokens";

export {
  ensureEditorStyles,
  useEditorStyles,
  EDITOR_STYLE_ELEMENT_ID
} from "./ui/styles";

export {
  Callout,
  EditorButton,
  EditorField,
  EditorInput,
  EditorPopover,
  EditorSelect,
  EditorSheet,
  EmptyState,
  InspectorSection,
  MenuItem,
  PanelHeading,
  SegmentedControl,
  useTooltip,
  type CalloutProps,
  type EditorButtonProps,
  type EditorButtonVariant,
  type EmptyStateProps,
  type InspectorSectionProps,
  type SegmentedControlProps,
  type SegmentedOption
} from "./ui/primitives";

export {
  EDITOR_BOTTOM_BAR_HEIGHT_PX,
  EDITOR_BREAKPOINT_DESKTOP_PX,
  EDITOR_BREAKPOINT_PHONE_PX,
  EDITOR_INSPECTOR_WIDTH_PX,
  EDITOR_RAIL_WIDTH_PX,
  EDITOR_TOPBAR_HEIGHT_PX,
  resolveLayoutMode,
  type EditorLayoutMode
} from "./ui/layout";

export {
  type CanvasLayoutInfo
} from "./renderer/EditorCanvas";

export {
  EditorWorkspace,
  EDITOR_PANEL_SIDE_BREAKPOINT_PX,
  EDITOR_PANEL_WIDTH_PX,
  type EditorWorkspaceProps
} from "./EditorWorkspace";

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
