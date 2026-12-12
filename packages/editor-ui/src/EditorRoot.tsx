import { useCallback, useRef } from "react";
import type { CSSProperties } from "react";
import type {
  CommandError,
  EditorEngine
} from "@clothing-studio/canvas-core";
import { EditorToolbar } from "./EditorToolbar";
import { EditorWorkspace } from "./EditorWorkspace";
import {
  EditorCanvas,
  type EditorCanvasHandle
} from "./renderer/EditorCanvas";
import type { AssetUrlResolver } from "./renderer/image";
import { useEditorSnapshot } from "./engine/useEditorSnapshot";
import { TextPropertiesPanel } from "./TextPropertiesPanel";
import { findSelectedTextObject } from "./text/findSelectedTextObject";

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
  /** Injectable ID factory for newly created objects (tests, hosts). */
  readonly createObjectId?: (() => string) | undefined;
}

/**
 * Reusable editor shell: a responsive toolbar above an interactive canvas.
 *
 * The consumer owns the supplied `EditorEngine` and is responsible for
 * disposing it. Rendering here never writes runtime Konva objects or viewport
 * values into the canonical design document.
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
  const canvasRef = useRef<EditorCanvasHandle | null>(null);
  const snapshot = useEditorSnapshot(engine);
  const selectedText = findSelectedTextObject(
    snapshot.document,
    snapshot.state.activeViewId,
    snapshot.state.selectedObjectIds
  );

  const handleFitView = useCallback((): void => {
    canvasRef.current?.fitToView();
  }, []);

  return (
    <div
      className={className}
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
        height: "100%",
        minHeight: 320,
        minWidth: 0,
        background: "#e2e8f0",
        ...style
      }}
    >
      {showToolbar ? (
        <EditorToolbar
          engine={engine}
          onFitView={handleFitView}
          onCommandError={onCommandError}
          createObjectId={createObjectId}
        />
      ) : null}

      <EditorWorkspace
        panel={
          selectedText ? (
            <TextPropertiesPanel
              key={selectedText.id}
              engine={engine}
              object={selectedText}
              onCommandError={onCommandError}
            />
          ) : undefined
        }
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
          ariaLabel={ariaLabel}
        />
      </EditorWorkspace>
    </div>
  );
}
