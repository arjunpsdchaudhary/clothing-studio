import type { CSSProperties, ReactNode } from "react";
import { useElementSize } from "./renderer/useElementSize";

/** Container width at which the properties panel moves beside the canvas. */
export const EDITOR_PANEL_SIDE_BREAKPOINT_PX = 720;

/** Default width of the side properties panel. */
export const EDITOR_PANEL_WIDTH_PX = 320;

export interface EditorWorkspaceProps {
  readonly children: ReactNode;
  readonly panel?: ReactNode | undefined;
  readonly sidePanelWidthPx?: number | undefined;
  readonly className?: string | undefined;
  readonly style?: CSSProperties | undefined;
}

/**
 * Responsive canvas + panel layout. It measures its own container rather than
 * the window: wide containers place the panel beside the canvas, narrow ones
 * stack it below as a bounded sheet.
 */
export function EditorWorkspace({
  children,
  panel,
  sidePanelWidthPx = EDITOR_PANEL_WIDTH_PX,
  className,
  style
}: EditorWorkspaceProps) {
  const { setElement, size } = useElementSize();
  const sideBySide = size.widthPx >= EDITOR_PANEL_SIDE_BREAKPOINT_PX;

  const panelContainerStyle: CSSProperties = sideBySide
    ? {
        flex: "0 0 auto",
        width: sidePanelWidthPx,
        minWidth: 0,
        minHeight: 0,
        overflowY: "auto",
        borderLeft: "1px solid #cbd5e1",
        background: "#ffffff"
      }
    : {
        flex: "0 0 auto",
        width: "100%",
        maxHeight: "45%",
        minHeight: 0,
        overflowY: "auto",
        borderTop: "1px solid #cbd5e1",
        background: "#ffffff"
      };

  return (
    <div
      ref={setElement}
      className={className}
      data-layout={sideBySide ? "side" : "bottom"}
      style={{
        display: "flex",
        flex: "1 1 auto",
        flexDirection: sideBySide ? "row" : "column",
        minWidth: 0,
        minHeight: 0,
        ...style
      }}
    >
      <div
        style={{
          flex: "1 1 auto",
          minWidth: 0,
          minHeight: 0,
          display: "flex"
        }}
      >
        {children}
      </div>

      {panel ? (
        <div data-testid="editor-panel" style={panelContainerStyle}>
          {panel}
        </div>
      ) : null}
    </div>
  );
}
