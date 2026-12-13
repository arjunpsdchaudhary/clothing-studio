import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import type { CommandError, EditorEngine } from "@clothing-studio/canvas-core";
import type { DesignObject } from "@clothing-studio/design-types";
import { useEditorSnapshot } from "./engine/useEditorSnapshot";
import {
  EditorCanvas,
  type CanvasLayoutInfo,
  type EditorCanvasHandle
} from "./renderer/EditorCanvas";
import { useEditorStyles } from "./ui/styles";
import { EditorSheet, PanelHeadingSuppressor } from "./ui/primitives";
import { EditorIcon } from "./ui/icons";
import {
  EDITOR_COLORS,
  EDITOR_RADIUS,
  EDITOR_SPACE,
  EDITOR_TYPE
} from "./ui/tokens";
import { EditorTopBar } from "./chrome/EditorTopBar";
import { RULER_SIZE_PX, WorkspaceRulers } from "./chrome/WorkspaceRulers";
import { NavigationRail } from "./chrome/NavigationRail";
import { EDITOR_PANEL_WIDTH_PX } from "./EditorWorkspace";
import {
  EDITOR_RAIL_WIDTH_PX,
  EDITOR_BOTTOM_BAR_HEIGHT_PX,
  EDITOR_INSPECTOR_WIDTH_PX,
  resolveLayoutMode,
  type EditorLayoutMode
} from "./ui/layout";
import {
  useEditorWorkflow,
  type DragPayload,
  type DropTarget
} from "./workflow/useEditorWorkflow";
import {
  EDITOR_SECTIONS,
  getSectionDefinition,
  type EditorSectionId
} from "./panels/sections";
import { DesignPanel } from "./panels/DesignPanel";
import { ElementsPanel } from "./panels/ElementsPanel";
import { TextPanel } from "./panels/TextPanel";
import { UploadsPanel } from "./panels/UploadsPanel";
import { LibraryPanel } from "./panels/LibraryPanel";
import { UnavailablePanel } from "./panels/UnavailablePanel";
import { EditorInspector } from "./inspector/EditorInspector";
import { findObjectsById } from "./workflow/objectActions";
import { useElementSize } from "./renderer/useElementSize";
import { zoomEditorAt } from "./interaction/viewportActions";
import type { AssetUrlResolver } from "./renderer/image";

const DROP_ZONE_ATTRIBUTE = "data-cs-dropzone";

export interface EditorRootProps {
  readonly engine: EditorEngine;
  readonly className?: string | undefined;
  readonly style?: CSSProperties | undefined;
  readonly canvasClassName?: string | undefined;
  readonly canvasStyle?: CSSProperties | undefined;
  readonly showToolbar?: boolean | undefined;
  readonly paddingPx?: number | undefined;
  readonly pxPerMm?: number | undefined;
  readonly autoFit?: boolean | undefined;
  readonly showPrintAreas?: boolean | undefined;
  readonly showSafeZones?: boolean | undefined;
  readonly resolveAssetUrl?: AssetUrlResolver | undefined;
  readonly onCommandError?: ((error: CommandError) => void) | undefined;
  readonly ariaLabel?: string | undefined;
  readonly createObjectId?: (() => string) | undefined;
}

/**
 * Clothing Studio editor shell.
 *
 * Regions: navigation rail → contextual resource panel → artwork canvas →
 * context-aware inspector, with a compact top toolbar. The canvas paints only
 * printable artwork; garment mockups belong to the separate 3D preview, never
 * to this artboard.
 *
 * Responsive behaviour is driven by the editor's own container width, not the
 * window, so embedded consumers get the same behaviour:
 * - desktop: rail, panel, canvas and inspector side by side;
 * - tablet: rail and canvas, panels open as overlays;
 * - phone: canvas-first with a bottom tool bar and sheet panels.
 */
export function EditorRoot({
  engine,
  className,
  style,
  canvasClassName,
  canvasStyle,
  showToolbar = true,
  paddingPx,
  pxPerMm,
  autoFit,
  showPrintAreas,
  showSafeZones,
  resolveAssetUrl,
  onCommandError,
  ariaLabel,
  createObjectId
}: EditorRootProps) {
  useEditorStyles();

  const { setElement, size } = useElementSize();
  const layout: EditorLayoutMode = resolveLayoutMode(size.widthPx || 1440);

  const snapshot = useEditorSnapshot(engine);
  const workflow = useEditorWorkflow({ engine, onCommandError, createObjectId });
  const canvasRef = useRef<EditorCanvasHandle | null>(null);
  const layoutInfoRef = useRef<CanvasLayoutInfo | undefined>(undefined);

  const [activeSection, setActiveSection] = useState<EditorSectionId>("design");
  const [panelOpen, setPanelOpen] = useState(true);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [sheet, setSheet] = useState<"none" | "resources" | "inspector">("none");
  const [dropTarget, setDropTarget] = useState<DropTarget | undefined>(undefined);
  const [layoutInfo, setLayoutInfo] = useState<CanvasLayoutInfo | undefined>(
    undefined
  );

  const isPhone = layout === "phone";
  const isTablet = layout === "tablet";
  const isDesktop = layout === "desktop";

  // Fit and centre the printable sheet rather than the (undrawn) garment frame,
  // so "fit" actually fills the workspace at every breakpoint.
  const activeViewId = snapshot.state.activeViewId;
  const [fitWidthMm, fitHeightMm, fitXMm, fitYMm] = useMemo(() => {
    const view = workflow.template?.views.find(
      (candidate) => candidate.id === activeViewId
    );
    const printArea = view?.printAreas[0];

    return [
      printArea?.widthMm,
      printArea?.heightMm,
      printArea?.xMm,
      printArea?.yMm
    ] as const;
  }, [activeViewId, workflow.template]);
  const fitFrameMm = useMemo(
    () =>
      fitWidthMm !== undefined && fitHeightMm !== undefined
        ? {
            widthMm: fitWidthMm,
            heightMm: fitHeightMm,
            xMm: fitXMm,
            yMm: fitYMm
          }
        : undefined,
    [fitHeightMm, fitWidthMm, fitXMm, fitYMm]
  );

  const selectedIds = snapshot.state.selectedObjectIds;
  const selectedObjects = useMemo(
    () =>
      findObjectsById(
        snapshot.document,
        snapshot.state.activeViewId,
        selectedIds
      ),
    [selectedIds, snapshot.document, snapshot.state.activeViewId]
  );
  const singleSelected =
    selectedObjects.length === 1 ? selectedObjects[0] : undefined;

  /* ------------------------------- Actions -------------------------------- */

  const handleFitView = useCallback((): void => {
    canvasRef.current?.fitToView();
  }, []);

  const handleZoomTo = useCallback(
    (zoom: number): void => {
      if (engine.isDisposed()) {
        return;
      }
      const viewport = engine.getViewport();
      zoomEditorAt(engine, zoom, {
        xPx: (viewport.widthPx ?? 0) / 2,
        yPx: (viewport.heightPx ?? 0) / 2
      });
    },
    [engine]
  );

  const handleLayoutInfo = useCallback((info: CanvasLayoutInfo): void => {
    layoutInfoRef.current = info;
    setLayoutInfo(info);
  }, []);

  /* ----------------------------- Drag & drop ------------------------------ */

  const resolveDropTarget = useCallback(
    (clientX: number, clientY: number): DropTarget | undefined => {
      const zone = rootRef.current?.querySelector<HTMLElement>(
        `[${DROP_ZONE_ATTRIBUTE}]`
      );
      const info = layoutInfoRef.current;

      if (!zone || !info) {
        return undefined;
      }

      const rect = zone.getBoundingClientRect();
      if (
        clientX < rect.left ||
        clientX > rect.right ||
        clientY < rect.top ||
        clientY > rect.bottom
      ) {
        return undefined;
      }

      const scale = info.pxPerMm * info.zoom;
      if (!Number.isFinite(scale) || scale <= 0) {
        return undefined;
      }

      const viewMmX = (clientX - rect.left - info.panX) / scale;
      const viewMmY = (clientY - rect.top - info.panY) / scale;

      const containing = info.printAreas.find(
        (area) =>
          viewMmX >= area.xMm &&
          viewMmX <= area.xMm + area.widthMm &&
          viewMmY >= area.yMm &&
          viewMmY <= area.yMm + area.heightMm
      );

      if (!containing) {
        return undefined;
      }

      return {
        printAreaId: containing.id,
        xMm: viewMmX - containing.xMm,
        yMm: viewMmY - containing.yMm
      };
    },
    []
  );

  const rootRef = useRef<HTMLDivElement | null>(null);

  const handlePointerMove = useCallback(
    (event: React.PointerEvent<HTMLDivElement>): void => {
      if (!workflow.dragPayload) {
        return;
      }
      setDropTarget(resolveDropTarget(event.clientX, event.clientY));
    },
    [resolveDropTarget, workflow.dragPayload]
  );

  const handlePointerUp = useCallback(
    (event: React.PointerEvent<HTMLDivElement>): void => {
      if (!workflow.dragPayload) {
        return;
      }

      const target = resolveDropTarget(event.clientX, event.clientY);
      if (target) {
        workflow.dropAt(target);
      } else {
        workflow.cancelDrag();
      }
      setDropTarget(undefined);
    },
    [resolveDropTarget, workflow]
  );

  /* -------------------------------- Panels -------------------------------- */

  /**
   * Inserts the saved library element itself. Earlier revisions replaced the
   * saved object with a generic rectangle or body-text preset, which silently
   * discarded the user's styling; the workflow now clones the real object.
   */
  const handleInsertFromLibrary = useCallback(
    (object: DesignObject): void => {
      workflow.insertLibraryObject(object);
    },
    [workflow]
  );

  const panelContent = useMemo(() => {
    const unavailableReason =
      workflow.printAreas.length === 0
        ? "No print area is available for the active view, so artwork cannot be added."
        : undefined;

    switch (activeSection) {
      case "elements":
        return (
          <ElementsPanel
            canInsert={workflow.canInsert}
            unavailableReason={unavailableReason}
            draggingPresetIndex={
              workflow.dragPayload?.kind === "shape"
                ? workflow.dragPayload.presetIndex
                : undefined
            }
            onBeginDragPreset={(presetIndex, event) => {
              const preset = workflow.describeShapePreset(presetIndex);
              workflow.beginShapeDrag(presetIndex, preset);
              // Pointer capture on the trigger keeps the drag alive across the
              // canvas until release; the shell listens for pointerup globally.
              event.currentTarget.setPointerCapture?.(event.pointerId);
            }}
            onInsertPreset={(presetIndex) => workflow.addShape(presetIndex)}
          />
        );
      case "text":
        return (
          <TextPanel
            canInsert={workflow.canInsert}
            unavailableReason={unavailableReason}
            draggingPresetId={
              workflow.dragPayload?.kind === "text"
                ? workflow.dragPayload.presetId
                : undefined
            }
            hasSingleTextSelection={singleSelected?.type === "text"}
            onBeginDragPreset={(presetId, event) => {
              workflow.beginTextDrag(presetId, presetId);
              event.currentTarget.setPointerCapture?.(event.pointerId);
            }}
            onAddPreset={(presetId) => workflow.addTextPreset(presetId)}
          />
        );
      case "uploads":
        return <UploadsPanel document={snapshot.document} />;
      case "library":
        return (
          <LibraryPanel
            activeViewObjects={selectedObjects}
            canInsert={workflow.canInsert}
            onSaveSelection={() => selectedObjects.filter((object) => !object.locked)}
            onInsert={handleInsertFromLibrary}
          />
        );
      case "draw":
        return (
          <UnavailablePanel
            title="Draw"
            description="Freehand drawing tools"
            icon="pen"
            summary="Drawing directly on the artboard is not implemented. The editor currently supports shapes and text objects."
            planned={[
              {
                label: "Freehand brush",
                description: "Draw on the artboard with a smooth, pressure-aware brush."
              },
              {
                label: "Line and curve tools",
                description: "Draw lines and curves that remain editable vectors."
              }
            ]}
            alternatives={[
              "Add shapes from the Elements panel.",
              "Add typography from the Text panel."
            ]}
            requirement="Requires a new path object type in the canonical design schema."
          />
        );
      case "templates":
        return (
          <UnavailablePanel
            title="Templates"
            description="Ready-made design starting points"
            icon="templates"
            summary="Templates are not implemented yet. Compose a design from the Elements and Text panels in the meantime."
            planned={[
              {
                label: "Layout templates",
                description: "Prearranged text and shape layouts applied to a print area."
              },
              {
                label: "Product presets",
                description: "Product-specific print areas and safe zones."
              }
            ]}
            alternatives={[
              "Place shapes and text manually.",
              "Save and reuse elements with the Library panel."
            ]}
            requirement="Requires a template catalog and a new document command."
          />
        );
      case "design":
      default:
        return (
          <DesignPanel
            engine={engine}
            onFitView={handleFitView}
            onCommandError={onCommandError}
          />
        );
    }
  }, [
    activeSection,
    engine,
    handleFitView,
    handleInsertFromLibrary,
    onCommandError,
    selectedObjects,
    singleSelected,
    snapshot.document,
    workflow
  ]);

  const handleSelectSection = useCallback(
    (section: EditorSectionId): void => {
      setActiveSection(section);
      if (isDesktop) {
        setPanelOpen(true);
      } else {
        setSheet("resources");
      }
    },
    [isDesktop]
  );

  /* -------------------------------- Render -------------------------------- */

  const showRail = !isPhone;
  const showResourcePanel = isDesktop && panelOpen;
  const showInspector = isDesktop && inspectorOpen;
  const showRulers = !isPhone;
  const mainPadding = isPhone ? 8 : 12;

  const inspectorNode = (
    <EditorInspector
      engine={engine}
      snapshot={snapshot}
      workflow={workflow}
      onCommandError={onCommandError}
      onInsertFromLibrary={handleInsertFromLibrary}
    />
  );

  return (
    <div
      ref={(node) => {
        rootRef.current = node;
        setElement(node);
      }}
      className={`cs-editor${className ? ` ${className}` : ""}`}
      style={{
        position: "relative",
        display: "grid",
        gridTemplateRows: showToolbar ? "auto 1fr" : "1fr",
        width: "100%",
        height: "100%",
        minHeight: 320,
        minWidth: 0,
        background: EDITOR_COLORS.canvasBackground,
        overflow: "hidden",
        ...style
      }}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => {
        if (workflow.dragPayload) {
          workflow.cancelDrag();
          setDropTarget(undefined);
        }
      }}
    >
      {showToolbar ? (
        <EditorTopBar
          narrow={size.widthPx > 0 && size.widthPx < 380}
          engine={engine}
          layout={layout}
          inspectorVisible={showInspector}
          onCommandError={onCommandError}
          onToggleInspector={() => setInspectorOpen((previous) => !previous)}
          onOpenInspectorSheet={() => setSheet("inspector")}
          onDuplicate={() => workflow.duplicateSelection()}
          onDelete={() => workflow.deleteSelection()}
          onFitView={handleFitView}
          onZoomTo={handleZoomTo}
        />
      ) : null}

      <div
        style={{
          display: "flex",
          minHeight: 0,
          minWidth: 0,
          overflow: "hidden",
          paddingBottom: isPhone ? EDITOR_BOTTOM_BAR_HEIGHT_PX : 0,
          boxSizing: "border-box"
        }}
      >
        {showRail ? (
          <NavigationRail
            activeSection={activeSection}
            onSelectSection={handleSelectSection}
            compact={isTablet}
          />
        ) : null}

        {showResourcePanel ? (
          <section
            aria-label={`${getSectionDefinition(activeSection).label} panel`}
            className="cs-scroll"
            style={{
              display: "block",
              width: EDITOR_PANEL_WIDTH_PX,
              flex: `0 0 ${EDITOR_PANEL_WIDTH_PX}px`,
              borderRight: `1px solid ${EDITOR_COLORS.border}`,
              background: EDITOR_COLORS.surface,
              overflowY: "auto",
              overflowX: "hidden",
              minHeight: 0
            }}
          >
            {panelContent}
          </section>
        ) : null}

        <main
          style={{
            flex: "1 1 auto",
            position: "relative",
            display: "flex",
            flexDirection: "column",
            minWidth: 0,
            minHeight: 0,
            background: EDITOR_COLORS.canvasBackground,
            padding: mainPadding
          }}
        >
          {showRulers ? (
            <WorkspaceRulers info={layoutInfo} paddingPx={mainPadding} />
          ) : null}
          <div
            {...{ [DROP_ZONE_ATTRIBUTE]: "true" }}
            style={{
              position: "relative",
              flex: "1 1 auto",
              minWidth: 0,
              minHeight: 0,
              display: "flex",
              marginTop: showRulers ? RULER_SIZE_PX : 0,
              marginLeft: showRulers ? RULER_SIZE_PX : 0,
              borderRadius: EDITOR_RADIUS.sm,
              boxShadow: dropTarget
                ? `inset 0 0 0 2px ${EDITOR_COLORS.accent}`
                : "none",
              transition: "box-shadow 120ms ease"
            }}
          >
            <EditorCanvas
              ref={canvasRef}
              engine={engine}
              className={canvasClassName}
              style={canvasStyle}
              paddingPx={paddingPx}
              pxPerMm={pxPerMm}
              autoFit={autoFit}
              showPrintAreas={showPrintAreas}
              showSafeZones={showSafeZones}
              resolveAssetUrl={resolveAssetUrl}
              onCommandError={onCommandError}
              ariaLabel={ariaLabel ?? "Printable artwork canvas"}
              workspaceBackground={EDITOR_COLORS.canvasBackground}
              onLayoutInfo={handleLayoutInfo}
              fitFrameMm={fitFrameMm}
            />
          </div>

          <WorkspaceStatus
            zoom={snapshot.viewport.zoom}
            selectedCount={selectedIds.length}
            objectCount={
              snapshot.document.views.find(
                (view) => view.id === snapshot.state.activeViewId
              )?.objects.length ?? 0
            }
          />
        </main>

        {showInspector ? (
          <aside
            style={{
              width: EDITOR_INSPECTOR_WIDTH_PX,
              flex: `0 0 ${EDITOR_INSPECTOR_WIDTH_PX}px`,
              borderLeft: `1px solid ${EDITOR_COLORS.border}`,
              minHeight: 0,
              background: EDITOR_COLORS.surface
            }}
          >
            {inspectorNode}
          </aside>
        ) : null}
      </div>

      {isPhone ? (
        <PhoneBottomBar
          activeSection={activeSection}
          onSelectSection={(section) => {
            setActiveSection(section);
            setSheet("resources");
          }}
          onOpenInspector={() => setSheet("inspector")}
        />
      ) : null}

      {isPhone || isTablet ? (
        <>
          <EditorSheet
            open={sheet === "resources"}
            onClose={() => setSheet("none")}
            side={isPhone ? "bottom" : "left"}
            widthPx={EDITOR_PANEL_WIDTH_PX}
            title={getSectionDefinition(activeSection).label}
            description={getSectionDefinition(activeSection).description}
          >
            <PanelHeadingSuppressor>{panelContent}</PanelHeadingSuppressor>
          </EditorSheet>

          <EditorSheet
            open={sheet === "inspector"}
            onClose={() => setSheet("none")}
            side={isPhone ? "bottom" : "right"}
            widthPx={380}
            title="Inspector"
            description="Properties and layers"
          >
            <div style={{ minHeight: isPhone ? "60dvh" : 480 }}>
              {inspectorNode}
            </div>
          </EditorSheet>
        </>
      ) : null}

      {workflow.dragPayload ? (
        <DragHint payload={workflow.dragPayload} hasTarget={dropTarget !== undefined} />
      ) : null}
    </div>
  );
}

function WorkspaceStatus({
  zoom,
  selectedCount,
  objectCount
}: {
  readonly zoom: number;
  readonly selectedCount: number;
  readonly objectCount: number;
}) {
  return (
    <div
      aria-live="polite"
      className="cs-workspace-status"
      style={{
        position: "absolute",
        right: EDITOR_SPACE.md + 4,
        bottom: EDITOR_SPACE.sm + 4,
        zIndex: 5,
        display: "flex",
        alignItems: "center",
        gap: 8,
        padding: "3px 10px",
        borderRadius: EDITOR_RADIUS.pill,
        background: "rgba(255, 255, 255, 0.88)",
        border: `1px solid ${EDITOR_COLORS.border}`,
        fontSize: EDITOR_TYPE.micro,
        color: EDITOR_COLORS.textSecondary,
        pointerEvents: "none",
        whiteSpace: "nowrap"
      }}
    >
      <span>{objectCount} objects</span>
      <Dot />
      <span>{selectedCount} selected</span>
      <Dot />
      <span>{Math.round(zoom * 100)}%</span>
    </div>
  );
}

function Dot() {
  return (
    <span
      aria-hidden="true"
      style={{
        width: 3,
        height: 3,
        borderRadius: "50%",
        background: EDITOR_COLORS.borderStrong
      }}
    />
  );
}

function PhoneBottomBar({
  activeSection,
  onSelectSection,
  onOpenInspector
}: {
  readonly activeSection: EditorSectionId;
  readonly onSelectSection: (section: EditorSectionId) => void;
  readonly onOpenInspector: () => void;
}) {
  const primary = EDITOR_SECTIONS.filter(
    (section) => section.id === "elements" || section.id === "text" || section.id === "uploads"
  );

  return (
    <nav
      aria-label="Editor tools"
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 30,
        display: "grid",
        gridTemplateColumns: `repeat(${primary.length + 2}, minmax(0, 1fr))`,
        gap: 2,
        padding: "4px 6px calc(4px + env(safe-area-inset-bottom, 0px))",
        background: EDITOR_COLORS.surface,
        borderTop: `1px solid ${EDITOR_COLORS.border}`
      }}
    >
      {primary.map((section) => {
        const active = section.id === activeSection;
        return (
          <button
            key={section.id}
            type="button"
            aria-label={section.label}
            aria-pressed={active}
            onClick={() => onSelectSection(section.id)}
            className="cs-btn"
            style={{
              display: "grid",
              justifyItems: "center",
              alignContent: "center",
              gap: 3,
              minHeight: 48,
              padding: "4px 0",
              borderRadius: EDITOR_RADIUS.md,
              color: active ? EDITOR_COLORS.accent : EDITOR_COLORS.textSecondary,
              background: active ? EDITOR_COLORS.accentSoft : "transparent"
            }}
          >
            <EditorIcon name={section.icon} size={19} />
            <span style={{ fontSize: 10, fontWeight: active ? 650 : 500 }}>
              {section.shortLabel}
            </span>
          </button>
        );
      })}
      <button
        type="button"
        aria-label="Open design settings"
        onClick={() => onSelectSection("design" as EditorSectionId)}
        className="cs-btn"
        style={{
          display: "grid",
          justifyItems: "center",
          alignContent: "center",
          gap: 3,
          minHeight: 48,
          padding: "4px 0",
          borderRadius: EDITOR_RADIUS.md,
          color:
            activeSection === "design"
              ? EDITOR_COLORS.accent
              : EDITOR_COLORS.textSecondary,
          background:
            activeSection === "design" ? EDITOR_COLORS.accentSoft : "transparent"
        }}
      >
        <EditorIcon name="artboard" size={19} />
        <span style={{ fontSize: 10, fontWeight: 500 }}>Design</span>
      </button>
      <button
        type="button"
        aria-label="Open inspector"
        onClick={onOpenInspector}
        className="cs-btn"
        style={{
          display: "grid",
          justifyItems: "center",
          alignContent: "center",
          gap: 3,
          minHeight: 48,
          padding: "4px 0",
          borderRadius: EDITOR_RADIUS.md,
          color: EDITOR_COLORS.textSecondary
        }}
      >
        <EditorIcon name="sliders" size={19} />
        <span style={{ fontSize: 10, fontWeight: 500 }}>Edit</span>
      </button>
    </nav>
  );
}

function DragHint({
  payload,
  hasTarget
}: {
  readonly payload: DragPayload;
  readonly hasTarget: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      style={{
        position: "fixed",
        top: 70,
        left: "50%",
        transform: "translateX(-50%)",
        zIndex: 70,
        padding: "6px 14px",
        borderRadius: EDITOR_RADIUS.pill,
        background: hasTarget ? EDITOR_COLORS.accent : EDITOR_COLORS.text,
        color: "#ffffff",
        fontSize: EDITOR_TYPE.micro,
        fontWeight: 600,
        pointerEvents: "none",
        boxShadow: "0 6px 18px rgb(15 23 42 / 24%)",
        transition: "background-color 120ms ease"
      }}
    >
      {hasTarget
        ? `Release to place ${payload.label}`
        : `Drag onto the artboard`}
    </div>
  );
}

export { EDITOR_RAIL_WIDTH_PX };
