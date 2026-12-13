/**
 * Design tokens for the Clothing Studio editor interface.
 *
 * Values are mirrored into CSS custom properties by `styles.ts`, so consumers
 * do not need to import a stylesheet. Canvas/Konva colors live here too, which
 * keeps the artwork overlays and the surrounding chrome visually consistent.
 */

export const EDITOR_COLORS = {
  // Neutral workspace chrome
  canvasBackground: "#eef1f5",
  surface: "#ffffff",
  surfaceMuted: "#f7f8fa",
  surfaceRaised: "#ffffff",
  border: "#e2e6ec",
  borderStrong: "#cdd4de",
  divider: "#eceff3",

  // Text
  text: "#1a2230",
  textSecondary: "#556074",
  textMuted: "#8a94a6",
  textOnAccent: "#ffffff",

  // Accent (single restrained primary)
  accent: "#2563eb",
  accentHover: "#1d4ed8",
  accentSoft: "#eff4ff",
  accentSoftStrong: "#dbe6fe",
  accentBorder: "#bfd3fb",

  // Status
  danger: "#dc2626",
  dangerSoft: "#fef2f2",
  dangerBorder: "#fecaca",
  warning: "#b45309",
  warningSoft: "#fffbeb",
  warningBorder: "#fde68a",
  success: "#15803d",
  successSoft: "#f0fdf4",
  successBorder: "#bbf7d0",

  // Canvas artwork overlays
  artboardFill: "#ffffff",
  artboardBorder: "#d5dbe4",
  artboardShadow: "#1a2230",
  safeZoneStroke: "#0f9d58",
  safeZoneFill: "#0f9d58",
  printBoundary: "#9aa5b5",
  rulerBackground: "#ffffff",
  rulerBorder: "#dbe0e8",
  rulerTick: "#9aa5b5",
  rulerText: "#7a8496",
  marqueeStroke: "#2563eb",
  marqueeFill: "#2563eb",
  selectionStroke: "#2563eb",
  lockedStroke: "#d97706"
} as const;

export const EDITOR_SPACE = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32
} as const;

export const EDITOR_RADIUS = {
  sm: 4,
  md: 6,
  lg: 8,
  xl: 12,
  pill: 999
} as const;

export const EDITOR_FONT_STACK =
  'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

export const EDITOR_TYPE = {
  micro: 11,
  caption: 12,
  body: 13,
  control: 13,
  panelTitle: 14,
  documentTitle: 13,
  display: 20
} as const;

export const EDITOR_CONTROL = {
  compactHeight: 30,
  regularHeight: 34,
  touchHeight: 44
} as const;

export const EDITOR_LUCIDE_STROKE = 1.75;
