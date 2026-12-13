import type { CSSProperties, ReactNode, SVGProps } from "react";
import { EDITOR_LUCIDE_STROKE } from "./tokens";

/**
 * Minimal, stroke-based icon set (24×24 grid, Lucide-style geometry).
 *
 * Icons are inlined as paths rather than pulled from an icon package, so the
 * editor UI adds no runtime dependency and every glyph shares the same stroke
 * weight, cap, and join. Decorative by default; pass `title` for a labelled,
 * image-role icon when the icon is the only content.
 */
export type EditorIconName =
  | "artboard"
  | "shapes"
  | "type"
  | "upload"
  | "pen"
  | "library"
  | "templates"
  | "undo"
  | "redo"
  | "zoom-in"
  | "zoom-out"
  | "fit"
  | "duplicate"
  | "trash"
  | "sliders"
  | "layers"
  | "eye"
  | "eye-off"
  | "lock"
  | "unlock"
  | "arrow-up-to-line"
  | "arrow-down-to-line"
  | "chevron-up"
  | "chevron-down"
  | "plus"
  | "minus"
  | "close"
  | "check"
  | "search"
  | "image"
  | "align-left"
  | "align-center"
  | "align-right"
  | "rectangle"
  | "circle"
  | "line"
  | "triangle"
  | "star"
  | "sparkles"
  | "info"
  | "alert"
  | "download"
  | "rotate-cw"
  | "maximize"
  | "corner-down-left"
  | "grip-vertical"
  | "clock"
  | "shirt";

const ICON_PATHS: Readonly<Record<EditorIconName, ReactNode>> = {
  artboard: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M3 9h18M9 21V9" />
    </>
  ),
  shapes: (
    <>
      <rect x="3" y="3" width="8" height="8" rx="1" />
      <circle cx="17" cy="7" r="4" />
      <path d="m6 21 5-8 5 8H6Z" />
    </>
  ),
  type: (
    <>
      <path d="M4 7V5h16v2" />
      <path d="M12 5v14" />
      <path d="M9 19h6" />
    </>
  ),
  upload: (
    <>
      <path d="M12 15V4" />
      <path d="m7 9 5-5 5 5" />
      <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
    </>
  ),
  pen: (
    <>
      <path d="M12 19l7-7 3 3-7 7-3-3z" />
      <path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z" />
      <path d="M2 2l7.586 7.586" />
      <circle cx="11" cy="11" r="2" />
    </>
  ),
  library: (
    <>
      <path d="M4 4h5v16H4z" />
      <path d="M9 4h5v16H9z" />
      <path d="m15 5 4 1-3 14-4-1z" />
    </>
  ),
  templates: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M3 9h18M9 21V9" />
    </>
  ),
  undo: (
    <>
      <path d="M8 5 3 10l5 5" />
      <path d="M3 10h10a6 6 0 0 1 0 12h-1" />
      <path d="M3 10h11" opacity="0" />
    </>
  ),
  redo: (
    <>
      <path d="m16 5 5 5-5 5" />
      <path d="M21 10H11a6 6 0 0 0 0 12h1" />
    </>
  ),
  "zoom-in": (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m21 21-4.3-4.3" />
      <path d="M11 8v6M8 11h6" />
    </>
  ),
  "zoom-out": (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m21 21-4.3-4.3" />
      <path d="M8 11h6" />
    </>
  ),
  fit: (
    <>
      <path d="M8 3H5a2 2 0 0 0-2 2v3" />
      <path d="M21 8V5a2 2 0 0 0-2-2h-3" />
      <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
      <path d="M3 16v3a2 2 0 0 0 2 2h3" />
    </>
  ),
  duplicate: (
    <>
      <rect x="8" y="8" width="13" height="13" rx="2" />
      <path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" />
    </>
  ),
  trash: (
    <>
      <path d="M3 6h18" />
      <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6M14 11v6" />
    </>
  ),
  sliders: (
    <>
      <path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3" />
      <path d="M1 14h6M9 8h6M17 16h6" />
    </>
  ),
  layers: (
    <>
      <path d="m12 2 9 5-9 5-9-5 9-5Z" />
      <path d="m3 12 9 5 9-5" />
      <path d="m3 17 9 5 9-5" />
    </>
  ),
  eye: (
    <>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  "eye-off": (
    <>
      <path d="M10.6 5.1A10.9 10.9 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-2.7 3.7" />
      <path d="M6.6 6.6A17.4 17.4 0 0 0 2 12s3.5 7 10 7a10.6 10.6 0 0 0 4.4-.9" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
      <path d="m2 2 20 20" />
    </>
  ),
  lock: (
    <>
      <rect x="4" y="10" width="16" height="11" rx="2" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
    </>
  ),
  unlock: (
    <>
      <rect x="4" y="10" width="16" height="11" rx="2" />
      <path d="M8 10V7a4 4 0 0 1 7.5-2" />
    </>
  ),
  "arrow-up-to-line": (
    <>
      <path d="M4 4h16" />
      <path d="M12 20V8" />
      <path d="m6 13 6-6 6 6" />
    </>
  ),
  "arrow-down-to-line": (
    <>
      <path d="M4 20h16" />
      <path d="M12 4v12" />
      <path d="m6 11 6 6 6-6" />
    </>
  ),
  "chevron-up": <path d="m6 15 6-6 6 6" />,
  "chevron-down": <path d="m6 9 6 6 6-6" />,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  check: <path d="m4 12 5 5L20 6" />,
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m21 21-4.3-4.3" />
    </>
  ),
  image: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <circle cx="9" cy="9" r="1.6" />
      <path d="m21 15-4.5-4.5L7 21" />
    </>
  ),
  "align-left": <path d="M4 6h16M4 12h10M4 18h13" />,
  "align-center": <path d="M4 6h16M7 12h10M6 18h12" />,
  "align-right": <path d="M4 6h16M10 12h10M7 18h13" />,
  rectangle: <rect x="3.5" y="5.5" width="17" height="13" rx="1.5" />,
  circle: <circle cx="12" cy="12" r="8.5" />,
  line: <path d="M4 20 20 4" />,
  triangle: <path d="m12 4 9 15H3l9-15Z" />,
  star: (
    <path d="m12 3 2.7 5.9 6.4.7-4.8 4.4 1.3 6.3L12 17l-5.6 3.3 1.3-6.3L2.9 9.6l6.4-.7L12 3Z" />
  ),
  sparkles: (
    <>
      <path d="m12 3 1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9L12 3Z" />
      <path d="M18 15.5 18.9 18l2.5.9-2.5.9L18 22l-.9-2.2-2.5-.9 2.5-.9.9-2.5Z" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5" />
      <path d="M12 8h.01" />
    </>
  ),
  alert: (
    <>
      <path d="M10.3 3.9 2.4 17.4A1.6 1.6 0 0 0 3.8 20h16.4a1.6 1.6 0 0 0 1.4-2.6L13.7 3.9a1.6 1.6 0 0 0-2.8 0Z" />
      <path d="M12 9v4" />
      <path d="M12 17h.01" />
    </>
  ),
  download: (
    <>
      <path d="M12 4v11" />
      <path d="m7 10 5 5 5-5" />
      <path d="M4 20h16" />
    </>
  ),
  "rotate-cw": (
    <>
      <path d="M21 12a9 9 0 1 1-2.6-6.4" />
      <path d="M21 3v6h-6" />
    </>
  ),
  maximize: (
    <>
      <path d="M15 3h6v6" />
      <path d="M9 21H3v-6" />
      <path d="M21 3l-7 7" />
      <path d="M3 21l7-7" />
    </>
  ),
  "corner-down-left": <path d="M20 4v7a4 4 0 0 1-4 4H4m0 0 5-5m-5 5 5 5" />,
  "grip-vertical": (
    <>
      <circle cx="9" cy="6" r="1" />
      <circle cx="9" cy="12" r="1" />
      <circle cx="9" cy="18" r="1" />
      <circle cx="15" cy="6" r="1" />
      <circle cx="15" cy="12" r="1" />
      <circle cx="15" cy="18" r="1" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  shirt: (
    <>
      <path d="M8 3 4 5.5 6.5 10 8 9v12h8V9l1.5 1L20 5.5 16 3a4 4 0 0 1-8 0Z" />
    </>
  )
};

export interface EditorIconProps {
  readonly name: EditorIconName;
  readonly size?: number | undefined;
  readonly strokeWidth?: number | undefined;
  readonly color?: string | undefined;
  readonly className?: string | undefined;
  /** Accessible label. When omitted the icon is decorative (aria-hidden). */
  readonly title?: string | undefined;
  readonly style?: CSSProperties | undefined;
}

export function EditorIcon({
  name,
  size = 18,
  strokeWidth = EDITOR_LUCIDE_STROKE,
  color = "currentColor",
  className,
  title,
  style
}: EditorIconProps) {
  const a11y: SVGProps<SVGSVGElement> =
    title === undefined
      ? { "aria-hidden": true, focusable: "false" }
      : { role: "img", "aria-label": title };

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={{ display: "block", flexShrink: 0, ...style }}
      {...a11y}
    >
      {ICON_PATHS[name]}
    </svg>
  );
}
