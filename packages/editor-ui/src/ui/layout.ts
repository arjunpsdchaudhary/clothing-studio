/**
 * Shared layout metrics for the editor shell.
 *
 * Breakpoints apply to the editor container, not the window, so the editor
 * behaves correctly inside consumers that embed it in a split view.
 */
export const EDITOR_BREAKPOINT_PHONE_PX = 720;
export const EDITOR_BREAKPOINT_DESKTOP_PX = 1100;

export const EDITOR_RAIL_WIDTH_PX = 68;
export const EDITOR_INSPECTOR_WIDTH_PX = 300;
export const EDITOR_TOPBAR_HEIGHT_PX = 52;
export const EDITOR_BOTTOM_BAR_HEIGHT_PX = 60;

export type EditorLayoutMode = "phone" | "tablet" | "desktop";

export function resolveLayoutMode(containerWidthPx: number): EditorLayoutMode {
  if (containerWidthPx < EDITOR_BREAKPOINT_PHONE_PX) {
    return "phone";
  }
  if (containerWidthPx < EDITOR_BREAKPOINT_DESKTOP_PX) {
    return "tablet";
  }
  return "desktop";
}
