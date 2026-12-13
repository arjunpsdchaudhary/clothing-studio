import { useEffect } from "react";
import {
  EDITOR_COLORS,
  EDITOR_FONT_STACK,
  EDITOR_RADIUS,
  EDITOR_TYPE
} from "./tokens";

export const EDITOR_STYLE_ELEMENT_ID = "clothing-studio-editor-styles";

/**
 * Editor stylesheet.
 *
 * The editor ships no separate CSS file so package consumers do not need a CSS
 * build step. Structural layout is expressed with inline styles from design
 * tokens; this sheet only holds element resets and interaction states
 * (hover, focus-visible, disabled, reduced motion) that cannot be expressed
 * inline.
 */
function buildCss(): string {
  const vars = `
  --cs-canvas-bg: ${EDITOR_COLORS.canvasBackground};
  --cs-surface: ${EDITOR_COLORS.surface};
  --cs-surface-muted: ${EDITOR_COLORS.surfaceMuted};
  --cs-border: ${EDITOR_COLORS.border};
  --cs-border-strong: ${EDITOR_COLORS.borderStrong};
  --cs-divider: ${EDITOR_COLORS.divider};
  --cs-text: ${EDITOR_COLORS.text};
  --cs-text-secondary: ${EDITOR_COLORS.textSecondary};
  --cs-text-muted: ${EDITOR_COLORS.textMuted};
  --cs-accent: ${EDITOR_COLORS.accent};
  --cs-accent-strong: ${EDITOR_COLORS.accentHover};
  --cs-accent-soft: ${EDITOR_COLORS.accentSoft};
  --cs-accent-soft-strong: ${EDITOR_COLORS.accentSoftStrong};
  --cs-accent-border: ${EDITOR_COLORS.accentBorder};
  --cs-danger: ${EDITOR_COLORS.danger};
  --cs-danger-soft: ${EDITOR_COLORS.dangerSoft};
  --cs-warning: ${EDITOR_COLORS.warning};
  --cs-warning-soft: ${EDITOR_COLORS.warningSoft};
  --cs-radius-sm: ${EDITOR_RADIUS.sm}px;
  --cs-radius-md: ${EDITOR_RADIUS.md}px;
  --cs-radius-lg: ${EDITOR_RADIUS.lg}px;
  --cs-font: ${EDITOR_FONT_STACK};
  --cs-fs-micro: ${EDITOR_TYPE.micro}px;
  --cs-fs-caption: ${EDITOR_TYPE.caption}px;
  --cs-fs-body: ${EDITOR_TYPE.body}px;
`;

  return `
.cs-editor,
.cs-editor *,
.cs-editor *::before,
.cs-editor *::after {
  box-sizing: border-box;
}

.cs-editor {
  ${vars}
  font-family: var(--cs-font);
  font-size: var(--cs-fs-body);
  color: var(--cs-text);
  -webkit-font-smoothing: antialiased;
  text-rendering: optimizeLegibility;
  /* The shell is a fixed grid of columns and never scrolls horizontally; any
     overflow is a layout bug, so clip rather than let it escape the viewport. */
  overflow: hidden;
  max-width: 100%;
}

.cs-editor button {
  font-family: inherit;
  margin: 0;
}

.cs-editor button:focus-visible,
.cs-editor a:focus-visible,
.cs-editor input:focus-visible,
.cs-editor select:focus-visible,
.cs-editor textarea:focus-visible,
.cs-editor [tabindex]:focus-visible {
  outline: 2px solid var(--cs-accent);
  outline-offset: 1px;
  border-radius: var(--cs-radius-sm);
}

/* The canvas is a pointer-interactive surface. A focus ring on the whole
   viewport would read as a UI state rather than a canvas affordance, so the
   ring is suppressed here; the canvas remains reachable by Tab and announces
   its keyboard instructions through aria-describedby. */
.cs-editor [role="application"]:focus,
.cs-editor [role="application"]:focus-visible {
  outline: none;
  box-shadow: none;
}

.cs-editor input,
.cs-editor select,
.cs-editor textarea {
  font-family: inherit;
  color: inherit;
}

.cs-editor input[type="range"] {
  accent-color: var(--cs-accent);
  margin: 0;
}

.cs-editor input[type="color"] {
  padding: 2px;
  cursor: pointer;
  border: 1px solid var(--cs-border);
  border-radius: var(--cs-radius-md);
  background: var(--cs-surface);
}

.cs-editor input[type="color"]::-webkit-color-swatch-wrapper {
  padding: 0;
}
.cs-editor input[type="color"]::-webkit-color-swatch {
  border: none;
  border-radius: 4px;
}

/* Button surface */
.cs-btn {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--cs-text);
  border-radius: var(--cs-radius-md);
  cursor: pointer;
  user-select: none;
  touch-action: manipulation;
  transition: background-color 120ms ease, border-color 120ms ease,
    color 120ms ease, opacity 120ms ease;
  -webkit-tap-highlight-color: transparent;
}

.cs-btn[disabled] {
  cursor: not-allowed;
  opacity: 0.42;
}

.cs-btn:not([disabled]):hover {
  background: rgba(15, 23, 42, 0.05);
}

.cs-btn[data-variant="outline"] {
  border-color: var(--cs-border);
  background: var(--cs-surface);
}
.cs-btn[data-variant="outline"]:not([disabled]):hover {
  background: var(--cs-surface-muted);
  border-color: var(--cs-border-strong);
}

.cs-btn[data-variant="primary"] {
  background: var(--cs-accent);
  border-color: var(--cs-accent);
  color: #ffffff;
}
.cs-btn[data-variant="primary"]:not([disabled]):hover {
  background: var(--cs-accent-strong);
  border-color: var(--cs-accent-strong);
}

.cs-btn[data-variant="soft"] {
  background: var(--cs-accent-soft);
  border-color: var(--cs-accent-border);
  color: var(--cs-accent-strong);
}
.cs-btn[data-variant="soft"]:not([disabled]):hover {
  background: var(--cs-accent-soft-strong);
}

.cs-btn[data-variant="danger"] {
  background: var(--cs-danger-soft);
  border-color: #fecaca;
  color: var(--cs-danger);
}
.cs-btn[data-variant="danger"]:not([disabled]):hover {
  background: #fee2e2;
}

.cs-btn[data-active="true"] {
  background: var(--cs-accent-soft);
  border-color: var(--cs-accent-border);
  color: var(--cs-accent-strong);
}

/* Item rows used by panels, layer list, asset grids */
.cs-row {
  appearance: none;
  border: 1px solid transparent;
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
  border-radius: var(--cs-radius-md);
  transition: background-color 110ms ease, border-color 110ms ease;
  -webkit-tap-highlight-color: transparent;
}
.cs-row:not([disabled]):hover {
  background: var(--cs-surface-muted);
}
.cs-row[data-selected="true"] {
  background: var(--cs-accent-soft);
  border-color: var(--cs-accent-border);
}

.cs-row[disabled] {
  cursor: not-allowed;
  opacity: 0.55;
}

/* Thin scrollbars inside panels */
.cs-scroll {
  scrollbar-width: thin;
  scrollbar-color: #c7cfda transparent;
  overscroll-behavior: contain;
}
.cs-scroll::-webkit-scrollbar {
  width: 10px;
  height: 10px;
}
.cs-scroll::-webkit-scrollbar-thumb {
  background: #c7cfda;
  border: 3px solid transparent;
  background-clip: content-box;
  border-radius: 6px;
}
.cs-scroll::-webkit-scrollbar-track {
  background: transparent;
}

/* Overlay sheet / popover entrance */
@keyframes cs-fade-in {
  from { opacity: 0; }
  to { opacity: 1; }
}
@keyframes cs-slide-up {
  from { transform: translateY(12px); opacity: 0; }
  to { transform: translateY(0); opacity: 1; }
}
@keyframes cs-slide-right {
  from { transform: translateX(-12px); opacity: 0; }
  to { transform: translateX(0); opacity: 1; }
}

.cs-anim-fade { animation: cs-fade-in 140ms ease both; }
.cs-anim-sheet { animation: cs-slide-up 180ms ease both; }
.cs-anim-panel { animation: cs-slide-right 160ms ease both; }

/* Segmented control buttons */
.cs-seg-btn {
  appearance: none;
  border: none;
  background: transparent;
  color: var(--cs-text-secondary);
  cursor: pointer;
  border-radius: calc(var(--cs-radius-md) - 2px);
  transition: background-color 110ms ease, color 110ms ease;
  -webkit-tap-highlight-color: transparent;
}
.cs-seg-btn:hover { color: var(--cs-text); }
.cs-seg-btn[aria-pressed="true"] {
  background: var(--cs-surface);
  color: var(--cs-text);
  box-shadow: 0 1px 2px rgb(15 23 42 / 12%);
}

/* Tooltip */
.cs-tooltip {
  pointer-events: none;
  position: fixed;
  z-index: 60;
  padding: 4px 8px;
  border-radius: 6px;
  background: #1a2230;
  color: #f8fafc;
  font-size: 11px;
  line-height: 1.4;
  font-weight: 500;
  white-space: nowrap;
  box-shadow: 0 4px 12px rgb(15 23 42 / 22%);
}

.cs-visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

@media (prefers-reduced-motion: reduce) {
  .cs-editor *,
  .cs-editor *::before,
  .cs-editor *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
`;
}

let sheetInjected = false;

/** Injects the editor stylesheet once per document. */
export function ensureEditorStyles(): void {
  if (typeof document === "undefined" || sheetInjected) {
    return;
  }

  const existing = document.getElementById(EDITOR_STYLE_ELEMENT_ID);
  if (existing) {
    sheetInjected = true;
    return;
  }

  const style = document.createElement("style");
  style.id = EDITOR_STYLE_ELEMENT_ID;
  style.textContent = buildCss();
  document.head.appendChild(style);
  sheetInjected = true;
}

/** Ensures editor styles exist for the lifetime of the calling component. */
export function useEditorStyles(): void {
  useEffect(() => {
    ensureEditorStyles();
  }, []);
}
