import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState
} from "react";
import type {
  CSSProperties,
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent
} from "react";
import { Group, Layer, Rect, Stage } from "react-konva";
import type Konva from "konva";
import type {
  CommandError,
  EditorEngine
} from "@clothing-studio/canvas-core";
import type { ImageAsset } from "@clothing-studio/design-types";
import { useEditorSnapshot } from "../engine/useEditorSnapshot";
import {
  getObjectTransform,
  translateTransforms,
  type PrintAreaOffsetMm
} from "../interaction/objectTransforms";
import {
  commitTransforms,
  getSelectionBoxForTransforms,
  transformsById
} from "../interaction/transformSession";
import { useTransformInteraction } from "../interaction/useTransformInteraction";
import { DesignObjectNode } from "./DesignObjectNode";
import type { AssetUrlResolver } from "./image";
import { PrintAreaShape } from "./PrintAreaShape";
import { createRenderPlan } from "./renderPlan";
import { TransformOverlay } from "./TransformOverlay";
import {
  computeFitLayout,
  computeFitPxPerMm,
  type ViewFrameMm,
  createCanvasTransform,
  getCanvasScale,
  screenPxToStageMm,
  type FitLayout
} from "./transform";
import { useCanvasGestures } from "./useCanvasGestures";
import { useElementSize } from "./useElementSize";

const DEFAULT_PADDING_PX = 16;

const VIEWPORT_COMPARE_EPSILON = 0.5;
const ZOOM_COMPARE_EPSILON = 1e-6;

const NUDGE_STEP_MM = 1;
const NUDGE_LARGE_STEP_MM = 10;

const NUDGE_DIRECTIONS: Readonly<
  Record<string, { readonly xMm: number; readonly yMm: number }>
> = {
  ArrowLeft: { xMm: -1, yMm: 0 },
  ArrowRight: { xMm: 1, yMm: 0 },
  ArrowUp: { xMm: 0, yMm: -1 },
  ArrowDown: { xMm: 0, yMm: 1 }
};

const VISUALLY_HIDDEN_STYLE: CSSProperties = {
  position: "absolute",
  width: 1,
  height: 1,
  padding: 0,
  margin: -1,
  overflow: "hidden",
  clip: "rect(0, 0, 0, 0)",
  whiteSpace: "nowrap",
  border: 0
};

interface AutoFitRecord {
  readonly engine: EditorEngine;
  readonly viewId: string;
  readonly widthPx: number;
  readonly heightPx: number;
  readonly pxPerMm: number | undefined;
  readonly paddingPx: number;
  readonly layout: FitLayout;
}

export interface EditorCanvasHandle {
  /** Restores zoom `1` and centres the active garment view in the stage. */
  readonly fitToView: () => void;
}

export interface EditorCanvasProps {
  readonly engine: EditorEngine;
  readonly className?: string | undefined;
  readonly style?: CSSProperties | undefined;
  readonly paddingPx?: number | undefined;
  /** Fixed base scale; when omitted, the active garment view is fitted. */
  readonly pxPerMm?: number | undefined;
  /** Fits and centres the active view when it first becomes measurable. */
  readonly autoFit?: boolean | undefined;
  readonly showPrintAreas?: boolean | undefined;
  readonly showSafeZones?: boolean | undefined;
  readonly resolveAssetUrl?: AssetUrlResolver | undefined;
  readonly onCommandError?: ((error: CommandError) => void) | undefined;
  readonly ariaLabel?: string | undefined;
  /**
   * Workspace colour painted behind the artboard. Defaults to the editor's
   * token value; kept as a prop so consumers can adapt it.
   */
  readonly workspaceBackground?: string | undefined;
  /**
   * Rectangle (in garment millimetres) that "fit to view" frames and centres.
   * Defaults to the whole garment view so existing consumers keep their
   * behaviour. The redesigned workspace passes the printable print area, which
   * is the only thing drawn on screen, so fitting it fills the viewport.
   */
  readonly fitFrameMm?: FitFrameMm | undefined;
  /**
   * Reports the live canvas layout so surrounding UI (for example drag-and-drop
   * placement from a side panel) can convert client coordinates into printable
   * millimetres without duplicating the viewport math.
   */
  readonly onLayoutInfo?: ((info: CanvasLayoutInfo) => void) | undefined;
}

/**
 * Rectangle that "fit to view" frames, in garment millimetres. `xMm`/`yMm`
 * locate the rectangle inside the garment frame so the fitted content is truly
 * centred on screen.
 */
export interface FitFrameMm {
  readonly xMm?: number | undefined;
  readonly yMm?: number | undefined;
  readonly widthMm: number;
  readonly heightMm: number;
}

/** Live conversion data for placing external drags onto the artboard. */
export interface CanvasLayoutInfo {
  readonly pxPerMm: number;
  readonly zoom: number;
  readonly panX: number;
  readonly panY: number;
  readonly frameMm: { readonly widthMm: number; readonly heightMm: number };
  readonly printAreas: readonly {
    readonly id: string;
    readonly xMm: number;
    readonly yMm: number;
    readonly widthMm: number;
    readonly heightMm: number;
  }[];
}

/**
 * Interactive Konva canvas for an existing `EditorEngine`.
 *
 * The canvas reads snapshots, renders temporary Konva nodes from the canonical
 * document, and sends interactions back through engine commands. It never
 * stores Konva objects or viewport state in the design document.
 */
export const EditorCanvas = forwardRef<EditorCanvasHandle, EditorCanvasProps>(
  function EditorCanvas(
    {
      engine,
      className,
      style,
      paddingPx = DEFAULT_PADDING_PX,
      pxPerMm,
      autoFit = true,
      showPrintAreas = true,
      showSafeZones = true,
      resolveAssetUrl,
      onCommandError,
      ariaLabel = "Clothing design editor canvas",
      workspaceBackground,
      onLayoutInfo,
      fitFrameMm
    },
    ref
  ) {
    const snapshot = useEditorSnapshot(engine);
    const template = useMemo(() => engine.getGarmentTemplate(), [engine]);
    const plan = useMemo(
      () =>
        createRenderPlan(
          snapshot.document,
          template,
          snapshot.state.activeViewId
        ),
      [snapshot.document, snapshot.state.activeViewId, template]
    );

    const assetsById = useMemo(() => {
      const map = new Map<string, ImageAsset>();

      for (const asset of snapshot.document.assets) {
        if (asset.type === "image") {
          map.set(asset.id, asset);
        }
      }

      return map;
    }, [snapshot.document.assets]);

    const selectedIds = useMemo(
      () => new Set(snapshot.state.selectedObjectIds),
      [snapshot.state.selectedObjectIds]
    );

    const { setElement, size } = useElementSize();
    const stageRef = useRef<Konva.Stage | null>(null);
    const [isPanning, setIsPanning] = useState(false);
    const autoFitRecordRef = useRef<AutoFitRecord | null>(null);
    const fitFrame: FitFrameMm = fitFrameMm ?? plan.frameMm;
    const fitWidthMm = fitFrame.widthMm;
    const fitHeightMm = fitFrame.heightMm;
    const fitOriginX = fitFrame.xMm ?? 0;
    const fitOriginY = fitFrame.yMm ?? 0;

    const baseFrameMm = useMemo<ViewFrameMm>(
      () => ({ widthMm: fitWidthMm, heightMm: fitHeightMm }),
      [fitHeightMm, fitWidthMm]
    );

    const pxPerMmResolved =
      pxPerMm !== undefined && Number.isFinite(pxPerMm) && pxPerMm > 0
        ? pxPerMm
        : computeFitPxPerMm(baseFrameMm, size, paddingPx);

    const transform = useMemo(
      () => createCanvasTransform(snapshot.viewport, pxPerMmResolved),
      [pxPerMmResolved, snapshot.viewport]
    );
    const scale = getCanvasScale(transform);

    const objects = useMemo(
      () =>
        [
          ...plan.printAreas.flatMap((printArea) => printArea.objects),
          ...plan.unassignedObjects
        ].map((objectPlan) => objectPlan.object),
      [plan]
    );

    const offsets = useMemo(
      () =>
        new Map<string, PrintAreaOffsetMm>(
          plan.printAreas.map((printArea) => [
            printArea.printArea.id,
            { xMm: printArea.printArea.xMm, yMm: printArea.printArea.yMm }
          ])
        ),
      [plan]
    );

    const interaction = useTransformInteraction({
      engine,
      stageRef,
      snapshot,
      pxPerMm: pxPerMmResolved,
      objects,
      offsets,
      onCommandError
    });

    const previewById = useMemo(
      () => transformsById(interaction.previewTransforms ?? []),
      [interaction.previewTransforms]
    );

    const selectedObjects = useMemo(() => {
      const selected = new Set(snapshot.state.selectedObjectIds);
      return objects.filter(
        (object) => selected.has(object.id) && object.visible
      );
    }, [objects, snapshot.state.selectedObjectIds]);

    const hasUnlockedSelection = selectedObjects.some(
      (object) => !object.locked
    );
    const allSelectedLocked =
      selectedObjects.length > 0 && !hasUnlockedSelection;

    // Locked objects may stay selected, but transform geometry (the overlay
    // box and its handles) must come from movable objects only. A fully locked
    // selection keeps its existing locked box.
    const selectionBoxTransforms = useMemo(
      () =>
        selectedObjects
          .filter((object) => (hasUnlockedSelection ? !object.locked : true))
          .map(
            (object) => previewById.get(object.id) ?? getObjectTransform(object)
          ),
      [hasUnlockedSelection, previewById, selectedObjects]
    );

    const selectionBox = useMemo(
      () => getSelectionBoxForTransforms(selectionBoxTransforms, offsets),
      [offsets, selectionBoxTransforms]
    );

    const applyFit = useCallback((): FitLayout | undefined => {
      if (engine.isDisposed()) {
        return undefined;
      }

      const layout = computeFitLayout(
        { widthMm: fitWidthMm, heightMm: fitHeightMm },
        size,
        paddingPx,
        pxPerMm,
        { xMm: fitOriginX, yMm: fitOriginY }
      );

      if (!layout) {
        return undefined;
      }

      engine.setViewport({
        zoom: layout.zoom,
        panX: layout.panX,
        panY: layout.panY,
        widthPx: size.widthPx,
        heightPx: size.heightPx
      });

      autoFitRecordRef.current = {
        engine,
        viewId: plan.viewId,
        widthPx: size.widthPx,
        heightPx: size.heightPx,
        pxPerMm,
        paddingPx,
        layout
      };

      return layout;
    }, [
      engine,
      fitHeightMm,
      fitOriginX,
      fitOriginY,
      fitWidthMm,
      paddingPx,
      plan.viewId,
      pxPerMm,
      size
    ]);

    const fitToView = useCallback((): void => {
      applyFit();
    }, [applyFit]);

    useImperativeHandle(ref, () => ({ fitToView }), [fitToView]);

    useEffect(() => {
      if (!autoFit) {
        autoFitRecordRef.current = null;
        return;
      }

      if (size.widthPx <= 0 || size.heightPx <= 0) {
        return;
      }

      const last = autoFitRecordRef.current;

      if (
        last &&
        last.engine === engine &&
        last.viewId === plan.viewId
      ) {
        const sameGeometry =
          last.widthPx === size.widthPx &&
          last.heightPx === size.heightPx &&
          last.pxPerMm === pxPerMm &&
          last.paddingPx === paddingPx;

        if (sameGeometry) {
          return;
        }

        const viewport = engine.isDisposed() ? undefined : engine.getViewport();
        const userMovedViewport =
          viewport === undefined ||
          Math.abs(viewport.zoom - last.layout.zoom) >
            ZOOM_COMPARE_EPSILON ||
          Math.abs(viewport.panX - last.layout.panX) >
            VIEWPORT_COMPARE_EPSILON ||
          Math.abs(viewport.panY - last.layout.panY) >
            VIEWPORT_COMPARE_EPSILON;

        if (userMovedViewport) {
          return;
        }
      }

      applyFit();
    }, [
      applyFit,
      autoFit,
      engine,
      paddingPx,
      plan.viewId,
      pxPerMm,
      size.heightPx,
      size.widthPx
    ]);

    useEffect(() => {
      if (engine.isDisposed()) {
        return;
      }

      if (size.widthPx <= 0 || size.heightPx <= 0) {
        return;
      }

      const viewport = engine.getViewport();

      if (
        viewport.widthPx === size.widthPx &&
        viewport.heightPx === size.heightPx
      ) {
        return;
      }

      engine.setViewport({
        widthPx: size.widthPx,
        heightPx: size.heightPx
      });
    }, [engine, size.heightPx, size.widthPx]);

    useEffect(() => {
      if (!onLayoutInfo) {
        return;
      }

      onLayoutInfo({
        pxPerMm: pxPerMmResolved,
        zoom: snapshot.viewport.zoom,
        panX: snapshot.viewport.panX,
        panY: snapshot.viewport.panY,
        frameMm: plan.frameMm,
        printAreas: plan.printAreas.map((area) => ({
          id: area.printArea.id,
          xMm: area.printArea.xMm,
          yMm: area.printArea.yMm,
          widthMm: area.printArea.widthMm,
          heightMm: area.printArea.heightMm
        }))
      });
    }, [
      onLayoutInfo,
      plan.frameMm,
      plan.printAreas,
      pxPerMmResolved,
      snapshot.viewport.panX,
      snapshot.viewport.panY,
      snapshot.viewport.zoom
    ]);

    const clearSelection = useCallback((): void => {
      if (!engine.isDisposed()) {
        engine.clearSelection();
      }
    }, [engine]);

    const gestures = useCanvasGestures({
      engine,
      stageRef,
      onBackgroundPointerDown: clearSelection,
      onBackgroundMarqueeStart: interaction.beginMarquee,
      onPanningChange: setIsPanning
    });

    const instructionsId = useId();

    const focusCanvas = useCallback(
      (event: ReactPointerEvent<HTMLDivElement>): void => {
        event.currentTarget.focus({ preventScroll: true });
      },
      []
    );

    const handleCanvasKeyDown = useCallback(
      (event: ReactKeyboardEvent<HTMLDivElement>): void => {
        const direction = NUDGE_DIRECTIONS[event.key];
        if (!direction) {
          return;
        }

        const selected = new Set(snapshot.state.selectedObjectIds);
        const targets = objects
          .filter(
            (object) =>
              selected.has(object.id) && !object.locked && object.visible
          )
          .map(getObjectTransform);

        if (targets.length === 0) {
          return;
        }

        event.preventDefault();
        const stepMm = event.shiftKey ? NUDGE_LARGE_STEP_MM : NUDGE_STEP_MM;
        const result = commitTransforms(
          engine,
          translateTransforms(
            targets,
            direction.xMm * stepMm,
            direction.yMm * stepMm
          )
        );

        if (!result.ok && result.error) {
          onCommandError?.(result.error);
        }
      },
      [
        engine,
        objects,
        onCommandError,
        snapshot.state.selectedObjectIds
      ]
    );

    const onePx = screenPxToStageMm(1, scale);

    const displaySelectionBox = interaction.overlayBox ?? selectionBox;

    return (
      <div
        ref={setElement}
        className={className}
        role="application"
        aria-label={ariaLabel}
        aria-describedby={instructionsId}
        aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight"
        tabIndex={0}
        onKeyDown={handleCanvasKeyDown}
        onPointerDown={focusCanvas}
        style={{
          position: "relative",
          width: "100%",
          height: "100%",
          minHeight: 0,
          overflow: "hidden",
          background: workspaceBackground ?? "#eef1f5",
          touchAction: "none",
          userSelect: "none",
          cursor: isPanning ? "grabbing" : "default",
          ...style
        }}
      >
        <span id={instructionsId} style={VISUALLY_HIDDEN_STYLE}>
          Design canvas. Arrow keys move the selected objects by 1 millimetre;
          hold Shift for 10 millimetres. The toolbar provides undo, redo, zoom,
          fit, and view switching.
        </span>
        {size.widthPx > 0 && size.heightPx > 0 ? (
          <Stage
            ref={stageRef}
            width={size.widthPx}
            height={size.heightPx}
            style={{ touchAction: "none" }}
            onWheel={gestures.onWheel}
            onMouseDown={gestures.onMouseDown}
            onTouchStart={gestures.onTouchStart}
            onTouchMove={gestures.onTouchMove}
            onTouchEnd={gestures.onTouchEnd}
            onTouchCancel={gestures.onTouchCancel}
          >
            <Layer>
              <Group
                x={snapshot.viewport.panX}
                y={snapshot.viewport.panY}
                scaleX={scale}
                scaleY={scale}
              >
                {plan.printAreas.map((printAreaPlan) => (
                  <PrintAreaShape
                    key={printAreaPlan.printArea.id}
                    printArea={printAreaPlan.printArea}
                    safeZoneRectMm={printAreaPlan.safeZoneRectMm}
                    scalePxPerMm={scale}
                    showBoundary={showPrintAreas}
                    showSafeZone={showSafeZones}
                    asArtboard
                  />
                ))}

                {plan.printAreas.map((printAreaPlan) => (
                  <Group
                    key={`objects-${printAreaPlan.printArea.id}`}
                    x={printAreaPlan.printArea.xMm}
                    y={printAreaPlan.printArea.yMm}
                  >
                    {printAreaPlan.objects.map((objectPlan) => (
                      <DesignObjectNode
                        key={objectPlan.object.id}
                        engine={engine}
                        object={objectPlan.object}
                        node={objectPlan.node}
                        selected={selectedIds.has(objectPlan.object.id)}
                        scalePxPerMm={scale}
                        assetsById={assetsById}
                        previewTransform={previewById.get(objectPlan.object.id)}
                        resolveAssetUrl={resolveAssetUrl}
                        onObjectPointerDown={
                          interaction.beginObjectPointerDown
                        }
                      />
                    ))}
                  </Group>
                ))}

                {plan.unassignedObjects.length > 0 ? (
                  <Group>
                    {plan.unassignedObjects.map((objectPlan) => (
                      <DesignObjectNode
                        key={objectPlan.object.id}
                        engine={engine}
                        object={objectPlan.object}
                        node={objectPlan.node}
                        selected={selectedIds.has(objectPlan.object.id)}
                        scalePxPerMm={scale}
                        assetsById={assetsById}
                        previewTransform={previewById.get(objectPlan.object.id)}
                        resolveAssetUrl={resolveAssetUrl}
                        onObjectPointerDown={
                          interaction.beginObjectPointerDown
                        }
                      />
                    ))}
                  </Group>
                ) : null}

                {displaySelectionBox ? (
                  <TransformOverlay
                    box={displaySelectionBox}
                    scalePxPerMm={scale}
                    showHandles={hasUnlockedSelection}
                    locked={allSelectedLocked}
                    onResizeHandlePointerDown={
                      interaction.beginResizeHandle
                    }
                    onRotateHandlePointerDown={
                      interaction.beginRotationHandle
                    }
                  />
                ) : null}

                {interaction.marqueeRectMm ? (
                  <Rect
                    x={interaction.marqueeRectMm.xMm}
                    y={interaction.marqueeRectMm.yMm}
                    width={interaction.marqueeRectMm.widthMm}
                    height={interaction.marqueeRectMm.heightMm}
                    fill="rgba(37,99,235,0.08)"
                    stroke="#2563eb"
                    strokeWidth={onePx}
                    dash={[
                      screenPxToStageMm(5, scale),
                      screenPxToStageMm(3, scale)
                    ]}
                    listening={false}
                    perfectDrawEnabled={false}
                  />
                ) : null}
              </Group>
            </Layer>
          </Stage>
        ) : (
          <div
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#64748b",
              fontFamily: "system-ui, sans-serif",
              fontSize: 14
            }}
          >
            Preparing canvas…
          </div>
        )}
      </div>
    );
  }
);
