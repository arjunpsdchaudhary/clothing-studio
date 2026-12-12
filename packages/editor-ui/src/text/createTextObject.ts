import {
  TextObjectSchema,
  type TextObject
} from "@clothing-studio/design-types";

export const DEFAULT_TEXT_CONTENT = "New text";
export const DEFAULT_TEXT_FONT_FAMILY = "system-ui";
export const DEFAULT_TEXT_FONT_SIZE_MM = 8;
export const DEFAULT_TEXT_COLOR = "#0f172a";
export const DEFAULT_TEXT_MAX_WIDTH_MM = 100;
export const DEFAULT_TEXT_MAX_HEIGHT_MM = 20;

/** Safe-zone margins in millimetres, matching `PrintArea.safeZoneMm`. */
export interface TextSafeZoneMm {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

/**
 * The print-area information text placement needs. `PrintArea` satisfies this
 * structurally; no rendering or garment objects are involved.
 */
export interface TextPrintAreaContext {
  readonly id: string;
  readonly widthMm: number;
  readonly heightMm: number;
  readonly safeZoneMm?: TextSafeZoneMm | undefined;
}

export interface CreateTextObjectOptions {
  /** Called exactly once to produce the canonical object ID. */
  readonly createId: () => string;
  /** Active garment view that will receive the object. */
  readonly viewId: string;
  /** Print area the object belongs to; coordinates become print-area-local. */
  readonly printArea: TextPrintAreaContext;
  readonly zIndex?: number | undefined;
  readonly content?: string | undefined;
  readonly fontFamily?: string | undefined;
  readonly fontSizeMm?: number | undefined;
  readonly color?: string | undefined;
  readonly textAlign?: TextObject["textAlign"] | undefined;
  readonly bold?: boolean | undefined;
  readonly italic?: boolean | undefined;
}

export type CreateTextObjectErrorCode =
  | "invalid_id"
  | "invalid_view"
  | "invalid_print_area"
  | "invalid_object";

export interface CreateTextObjectError {
  readonly code: CreateTextObjectErrorCode;
  readonly message: string;
}

export type CreateTextObjectResult =
  | {
      readonly ok: true;
      readonly viewId: string;
      readonly object: TextObject;
    }
  | {
      readonly ok: false;
      readonly error: CreateTextObjectError;
    };

interface PlacementRectMm {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

function fail(
  code: CreateTextObjectErrorCode,
  message: string
): CreateTextObjectResult {
  return { ok: false, error: { code, message } };
}

/**
 * Uses the safe zone when it is valid and leaves printable space; otherwise
 * falls back to the full print area so a malformed margin cannot block editing.
 */
function resolvePlacementRect(
  printArea: TextPrintAreaContext
): PlacementRectMm | undefined {
  if (
    typeof printArea.id !== "string" ||
    printArea.id.trim().length === 0 ||
    !Number.isFinite(printArea.widthMm) ||
    !Number.isFinite(printArea.heightMm) ||
    printArea.widthMm <= 0 ||
    printArea.heightMm <= 0
  ) {
    return undefined;
  }

  const fullRect: PlacementRectMm = {
    left: 0,
    top: 0,
    width: printArea.widthMm,
    height: printArea.heightMm
  };

  const safeZone = printArea.safeZoneMm;
  if (!safeZone) {
    return fullRect;
  }

  const margins = [
    safeZone.top,
    safeZone.right,
    safeZone.bottom,
    safeZone.left
  ];

  if (!margins.every((margin) => Number.isFinite(margin) && margin >= 0)) {
    return fullRect;
  }

  const width = printArea.widthMm - safeZone.left - safeZone.right;
  const height = printArea.heightMm - safeZone.top - safeZone.bottom;

  if (width <= 0 || height <= 0) {
    return fullRect;
  }

  return {
    left: safeZone.left,
    top: safeZone.top,
    width,
    height
  };
}

/**
 * Creates a schema-valid default text object centred in a print area.
 *
 * The factory is framework-independent: it uses no React, Konva, DOM or
 * browser APIs, never mutates its inputs, and returns an explicit error when
 * the placement context cannot produce a usable object.
 */
export function createTextObject(
  options: CreateTextObjectOptions
): CreateTextObjectResult {
  const viewId = options.viewId.trim();
  if (viewId.length === 0) {
    return fail("invalid_view", "A non-empty view ID is required");
  }

  let generatedId: string;
  try {
    generatedId = options.createId();
  } catch {
    return fail("invalid_id", "ID generation failed");
  }

  const id = typeof generatedId === "string" ? generatedId.trim() : "";
  if (id.length === 0 || id.length > 128) {
    return fail(
      "invalid_id",
      "Generated object ID must be between 1 and 128 characters"
    );
  }

  const rect = resolvePlacementRect(options.printArea);
  if (!rect) {
    return fail(
      "invalid_print_area",
      "Text placement requires a print area with finite, positive dimensions"
    );
  }

  const widthMm = Math.min(DEFAULT_TEXT_MAX_WIDTH_MM, rect.width);
  const heightMm = Math.min(DEFAULT_TEXT_MAX_HEIGHT_MM, rect.height);
  const fontSizeMm = Math.max(
    0.01,
    Math.min(DEFAULT_TEXT_FONT_SIZE_MM, heightMm / 2)
  );

  const candidate: TextObject = {
    id,
    type: "text",
    printAreaId: options.printArea.id.trim(),
    xMm: rect.left + (rect.width - widthMm) / 2,
    yMm: rect.top + (rect.height - heightMm) / 2,
    widthMm,
    heightMm,
    rotationDegrees: 0,
    opacity: 1,
    visible: true,
    locked: false,
    zIndex: options.zIndex ?? 0,
    content: options.content ?? DEFAULT_TEXT_CONTENT,
    fontFamily: options.fontFamily ?? DEFAULT_TEXT_FONT_FAMILY,
    fontSizeMm: options.fontSizeMm ?? fontSizeMm,
    color: options.color ?? DEFAULT_TEXT_COLOR,
    textAlign: options.textAlign ?? "center",
    bold: options.bold ?? false,
    italic: options.italic ?? false
  };

  const parsed = TextObjectSchema.safeParse(candidate);
  if (!parsed.success) {
    const message = parsed.error.issues
      .map((issue) => {
        const path = issue.path.map(String).join(".");
        return `${path.length > 0 ? path : "object"}: ${issue.message}`;
      })
      .join("; ");

    return fail("invalid_object", message);
  }

  return { ok: true, viewId, object: parsed.data };
}
