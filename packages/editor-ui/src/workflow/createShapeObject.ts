import {
  ShapeObjectSchema,
  type PrintArea,
  type ShapeObject
} from "@clothing-studio/design-types";
export type ShapeKind = ShapeObject["shape"];

export interface ShapePreset {
  readonly kind: ShapeKind;
  /** Display name shown in the Elements panel. */
  readonly label: string;
  /** Human description of the preset geometry. */
  readonly description: string;
  /** Default size as a fraction of the print area's smaller dimension. */
  readonly sizeRatio: number;
  readonly aspectRatio: number;
  readonly fill: string;
  readonly stroke?: string | undefined;
  readonly strokeWidthMm: number;
}

const NEUTRAL_FILL = "#2563eb";
const OUTLINE_FILL = "#ffffff";

export const SHAPE_PRESETS: readonly ShapePreset[] = [
  {
    kind: "rectangle",
    label: "Rectangle",
    description: "Solid block for banners and panels",
    sizeRatio: 0.4,
    aspectRatio: 1.4,
    fill: NEUTRAL_FILL,
    strokeWidthMm: 0
  },
  {
    kind: "rectangle",
    label: "Outlined box",
    description: "Framed box with a stroke",
    sizeRatio: 0.4,
    aspectRatio: 1.4,
    fill: OUTLINE_FILL,
    stroke: NEUTRAL_FILL,
    strokeWidthMm: 1.5
  },
  {
    kind: "ellipse",
    label: "Circle",
    description: "Equal width and height",
    sizeRatio: 0.34,
    aspectRatio: 1,
    fill: NEUTRAL_FILL,
    strokeWidthMm: 0
  },
  {
    kind: "ellipse",
    label: "Ellipse",
    description: "Wide oval for badges",
    sizeRatio: 0.36,
    aspectRatio: 1.6,
    fill: NEUTRAL_FILL,
    strokeWidthMm: 0
  }
];

export interface CreateShapeObjectOptions {
  readonly presetIndex: number;
  readonly createId: () => string;
  readonly printArea: Pick<PrintArea, "id" | "widthMm" | "heightMm" | "safeZoneMm">;
  readonly zIndex: number;
}

export type CreateShapeObjectResult =
  | { readonly ok: true; readonly object: ShapeObject }
  | { readonly ok: false; readonly error: { readonly code: string; readonly message: string } };

/**
 * Builds one schema-valid shape centred in the printable (safe-zone) rect of a
 * print area. Pure and framework-independent so it can be unit tested without
 * a canvas.
 */
export function createShapeObject(
  options: CreateShapeObjectOptions
): CreateShapeObjectResult {
  const preset = SHAPE_PRESETS[options.presetIndex];

  if (!preset) {
    return {
      ok: false,
      error: { code: "invalid_preset", message: "Unknown shape preset" }
    };
  }

  const { printArea } = options;

  if (
    !Number.isFinite(printArea.widthMm) ||
    !Number.isFinite(printArea.heightMm) ||
    printArea.widthMm <= 0 ||
    printArea.heightMm <= 0
  ) {
    return {
      ok: false,
      error: {
        code: "invalid_print_area",
        message: "Shapes require a print area with positive dimensions"
      }
    };
  }

  const safe = printArea.safeZoneMm;
  const usableWidth = Math.max(1, printArea.widthMm - safe.left - safe.right);
  const usableHeight = Math.max(1, printArea.heightMm - safe.top - safe.bottom);
  const base = Math.min(usableWidth, usableHeight) * preset.sizeRatio;

  let widthMm = base * preset.aspectRatio;
  let heightMm = base;

  if (preset.aspectRatio < 1) {
    heightMm = base * preset.aspectRatio;
    widthMm = base;
  }

  widthMm = Math.min(widthMm, usableWidth);
  heightMm = Math.min(heightMm, usableHeight);

  const id = options.createId().trim();
  if (id.length === 0) {
    return {
      ok: false,
      error: { code: "invalid_id", message: "Generated object ID is empty" }
    };
  }

  const candidate = {
    id,
    type: "shape" as const,
    printAreaId: printArea.id,
    xMm: safe.left + (usableWidth - widthMm) / 2,
    yMm: safe.top + (usableHeight - heightMm) / 2,
    widthMm,
    heightMm,
    rotationDegrees: 0,
    opacity: 1,
    visible: true,
    locked: false,
    zIndex: options.zIndex,
    shape: preset.kind,
    fill: preset.fill,
    ...(preset.stroke !== undefined ? { stroke: preset.stroke } : {}),
    strokeWidthMm: preset.strokeWidthMm
  };

  const parsed = ShapeObjectSchema.safeParse(candidate);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "invalid_object",
        message: parsed.error.issues.map((issue) => issue.message).join("; ")
      }
    };
  }

  return { ok: true, object: parsed.data };
}
