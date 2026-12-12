import { DesignDocumentSchema } from "./design-document.schema";
import { GarmentTemplateSchema } from "./garment.schema";
import { GEOMETRY_EPSILON_MM } from "./common.schema";

export interface DesignValidationIssue {
  code:
    | "invalid_document"
    | "invalid_template"
    | "template_mismatch"
    | "unknown_view"
    | "unknown_print_area"
    | "object_out_of_bounds";
  message: string;
  path: (string | number)[];
}

export interface DesignValidationWarning {
  code: "outside_safe_zone";
  message: string;
  path: (string | number)[];
}

export interface DesignValidationResult {
  valid: boolean;
  errors: DesignValidationIssue[];
  warnings: DesignValidationWarning[];
}

export interface ObjectBoundingBoxMm {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export interface ObjectBoundingBoxInput {
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
  rotationDegrees: number;
  type?: string;
  stroke?: string | undefined;
  strokeWidthMm?: number;
}

function getVisibleStrokeExpansionMm(object: ObjectBoundingBoxInput): number {
  if (object.type !== undefined && object.type !== "shape") {
    return 0;
  }

  if (
    object.strokeWidthMm === undefined ||
    !Number.isFinite(object.strokeWidthMm) ||
    object.strokeWidthMm <= 0
  ) {
    return 0;
  }

  if (object.type === "shape" || "stroke" in object) {
    return object.stroke !== undefined ? object.strokeWidthMm : 0;
  }

  return object.strokeWidthMm;
}

/**
 * Calculates the axis-aligned bounding box of an object after rotation,
 * including visible centered stroke geometry for shapes.
 *
 * xMm and yMm describe the unrotated top-left corner of the base geometry.
 * Rotation occurs around the object's center.
 */
export function getObjectBoundingBoxMm(
  object: ObjectBoundingBoxInput
): ObjectBoundingBoxMm {
  const normalizedDegrees = ((object.rotationDegrees % 360) + 360) % 360;
  let cos: number;
  let sin: number;

  if (normalizedDegrees === 0 || normalizedDegrees === 180) {
    cos = 1;
    sin = 0;
  } else if (normalizedDegrees === 90 || normalizedDegrees === 270) {
    cos = 0;
    sin = 1;
  } else {
    const radians = (normalizedDegrees * Math.PI) / 180;
    cos = Math.abs(Math.cos(radians));
    sin = Math.abs(Math.sin(radians));
  }

  const strokeExpansion = getVisibleStrokeExpansionMm(object);
  const effectiveWidth = object.widthMm + strokeExpansion;
  const effectiveHeight = object.heightMm + strokeExpansion;

  const width = effectiveWidth * cos + effectiveHeight * sin;
  const height = effectiveWidth * sin + effectiveHeight * cos;

  const centerX = object.xMm + object.widthMm / 2;
  const centerY = object.yMm + object.heightMm / 2;

  return {
    left: centerX - width / 2,
    top: centerY - height / 2,
    right: centerX + width / 2,
    bottom: centerY + height / 2,
    width,
    height
  };
}

function schemaIssues(
  issues: readonly { message: string; path: PropertyKey[] }[],
  code: "invalid_document" | "invalid_template"
): DesignValidationIssue[] {
  return issues.map((issue) => ({
    code,
    message: issue.message,
    path: issue.path.map((part) =>
      typeof part === "symbol" ? String(part) : part
    )
  }));
}

/**
 * Validates raw design and template data before performing cross-reference
 * and geometric validation.
 *
 * The function accepts unknown values deliberately. Never trust external
 * JSON merely because the caller has a TypeScript annotation.
 */
export function validateDesignAgainstGarment(
  documentInput: unknown,
  templateInput: unknown
): DesignValidationResult {
  const documentResult = DesignDocumentSchema.safeParse(documentInput);
  const templateResult = GarmentTemplateSchema.safeParse(templateInput);

  const schemaErrors: DesignValidationIssue[] = [];

  if (!documentResult.success) {
    schemaErrors.push(
      ...schemaIssues(documentResult.error.issues, "invalid_document")
    );
  }

  if (!templateResult.success) {
    schemaErrors.push(
      ...schemaIssues(templateResult.error.issues, "invalid_template")
    );
  }

  if (!documentResult.success || !templateResult.success) {
    return {
      valid: false,
      errors: schemaErrors,
      warnings: []
    };
  }

  const document = documentResult.data;
  const template = templateResult.data;

  const errors: DesignValidationIssue[] = [];
  const warnings: DesignValidationWarning[] = [];

  if (
    document.garment.templateId !== template.id ||
    document.garment.templateVersion !== template.version
  ) {
    errors.push({
      code: "template_mismatch",
      message: "Design document references a different garment template or version",
      path: ["garment"]
    });

    return { valid: false, errors, warnings };
  }

  const templateViews = new Map(
    template.views.map((view) => [view.id, view])
  );

  document.views.forEach((designView, viewIndex) => {
    const garmentView = templateViews.get(designView.id);

    if (!garmentView) {
      errors.push({
        code: "unknown_view",
        message: `Unknown garment view: ${designView.id}`,
        path: ["views", viewIndex, "id"]
      });
      return;
    }

    const printAreas = new Map(
      garmentView.printAreas.map((area) => [area.id, area])
    );

    designView.objects.forEach((object, objectIndex) => {
      const path = ["views", viewIndex, "objects", objectIndex];
      const printArea = printAreas.get(object.printAreaId);

      if (!printArea) {
        errors.push({
          code: "unknown_print_area",
          message: `Unknown print area "${object.printAreaId}" in view "${designView.id}"`,
          path: [...path, "printAreaId"]
        });
        return;
      }

      const bounds = getObjectBoundingBoxMm(object);

      if (
        !Number.isFinite(bounds.left) ||
        !Number.isFinite(bounds.top) ||
        !Number.isFinite(bounds.right) ||
        !Number.isFinite(bounds.bottom)
      ) {
        errors.push({
          code: "object_out_of_bounds",
          message: `Object "${object.id}" produced non-finite geometry`,
          path
        });
        return;
      }

      if (
        bounds.left < -GEOMETRY_EPSILON_MM ||
        bounds.top < -GEOMETRY_EPSILON_MM ||
        bounds.right > printArea.widthMm + GEOMETRY_EPSILON_MM ||
        bounds.bottom > printArea.heightMm + GEOMETRY_EPSILON_MM
      ) {
        errors.push({
          code: "object_out_of_bounds",
          message: `Object "${object.id}" extends beyond print area "${printArea.id}"`,
          path
        });
      }

      const safe = printArea.safeZoneMm;
      const safeLeft = safe.left;
      const safeTop = safe.top;
      const safeRight = printArea.widthMm - safe.right;
      const safeBottom = printArea.heightMm - safe.bottom;

      if (
        bounds.left < safeLeft - GEOMETRY_EPSILON_MM ||
        bounds.top < safeTop - GEOMETRY_EPSILON_MM ||
        bounds.right > safeRight + GEOMETRY_EPSILON_MM ||
        bounds.bottom > safeBottom + GEOMETRY_EPSILON_MM
      ) {
        warnings.push({
          code: "outside_safe_zone",
          message: `Object "${object.id}" extends outside the recommended safe zone`,
          path
        });
      }
    });
  });

  return {
    valid: errors.length === 0,
    errors,
    warnings
  };
}
