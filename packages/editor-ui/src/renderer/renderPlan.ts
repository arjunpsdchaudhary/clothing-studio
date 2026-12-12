import {
  getObjectBoundingBoxMm,
  type DesignDocument,
  type DesignObject,
  type GarmentTemplate,
  type GarmentView,
  type PrintArea
} from "@clothing-studio/design-types";
import { getSafeZoneRectMm, type RectMm } from "@clothing-studio/canvas-core";
import type { ViewFrameMm } from "./transform";

export const DEFAULT_VIEW_FRAME_MM: ViewFrameMm = {
  widthMm: 320,
  heightMm: 480
};

const FALLBACK_FRAME_MARGIN_MM = 20;

/**
 * Position of a canonical object node in print-area-local millimetres.
 *
 * Konva rotates around a node's origin, while the design contract rotates
 * around the object centre. The node is therefore positioned at its centre
 * and given an offset equal to half of its size.
 */
export interface ObjectNodeTransformMm {
  readonly centerXMm: number;
  readonly centerYMm: number;
  readonly offsetXMm: number;
  readonly offsetYMm: number;
  readonly widthMm: number;
  readonly heightMm: number;
  readonly rotationDegrees: number;
}

export interface RenderObjectPlan {
  readonly object: DesignObject;
  readonly sourceIndex: number;
  readonly node: ObjectNodeTransformMm;
}

export interface RenderPrintAreaPlan {
  readonly printArea: PrintArea;
  readonly safeZoneRectMm: RectMm;
  readonly objects: readonly RenderObjectPlan[];
}

export interface RenderViewPlan {
  readonly viewId: string;
  readonly garmentView: GarmentView | undefined;
  readonly frameMm: ViewFrameMm;
  readonly printAreas: readonly RenderPrintAreaPlan[];
  readonly unassignedObjects: readonly RenderObjectPlan[];
}

export function getObjectNodeTransformMm(
  object: DesignObject
): ObjectNodeTransformMm {
  return {
    centerXMm: object.xMm + object.widthMm / 2,
    centerYMm: object.yMm + object.heightMm / 2,
    offsetXMm: object.widthMm / 2,
    offsetYMm: object.heightMm / 2,
    widthMm: object.widthMm,
    heightMm: object.heightMm,
    rotationDegrees: object.rotationDegrees
  };
}

/**
 * Sorts objects by their explicit `zIndex`, using document order as a stable
 * tie-breaker. Konva draws later children on top.
 */
export function sortObjectPlans(
  plans: readonly RenderObjectPlan[]
): RenderObjectPlan[] {
  return [...plans].sort((a, b) => {
    if (a.object.zIndex !== b.object.zIndex) {
      return a.object.zIndex - b.object.zIndex;
    }

    return a.sourceIndex - b.sourceIndex;
  });
}

export function getActiveGarmentView(
  template: GarmentTemplate | undefined,
  activeViewId: string
): GarmentView | undefined {
  return template?.views.find((view) => view.id === activeViewId);
}

function resolveFrameMm(
  garmentView: GarmentView | undefined,
  objects: readonly DesignObject[]
): ViewFrameMm {
  if (garmentView) {
    return {
      widthMm: garmentView.widthMm,
      heightMm: garmentView.heightMm
    };
  }

  let maxRight = DEFAULT_VIEW_FRAME_MM.widthMm;
  let maxBottom = DEFAULT_VIEW_FRAME_MM.heightMm;

  for (const object of objects) {
    const bounds = getObjectBoundingBoxMm(object);
    maxRight = Math.max(maxRight, bounds.right + FALLBACK_FRAME_MARGIN_MM);
    maxBottom = Math.max(maxBottom, bounds.bottom + FALLBACK_FRAME_MARGIN_MM);
  }

  return {
    widthMm: maxRight,
    heightMm: maxBottom
  };
}

/**
 * Converts the active view of a canonical `DesignDocument` into an immutable
 * render plan. Objects remain in print-area-local millimetres; viewport
 * transforms are applied later by the Konva renderer.
 *
 * Objects referencing an unknown print area are kept in `unassignedObjects`
 * instead of being dropped, so transient or externally loaded documents still
 * produce a diagnosable preview.
 */
export function createRenderPlan(
  document: DesignDocument,
  template: GarmentTemplate | undefined,
  activeViewId: string
): RenderViewPlan {
  const designView =
    document.views.find((view) => view.id === activeViewId) ??
    document.views[0];

  if (!designView) {
    return {
      viewId: activeViewId,
      garmentView: undefined,
      frameMm: DEFAULT_VIEW_FRAME_MM,
      printAreas: [],
      unassignedObjects: []
    };
  }

  const garmentView = getActiveGarmentView(template, designView.id);
  const printAreaIds = new Set(
    garmentView?.printAreas.map((area) => area.id) ?? []
  );

  const plansByPrintArea = new Map<string, RenderObjectPlan[]>();
  const unassignedObjects: RenderObjectPlan[] = [];

  designView.objects.forEach((object, sourceIndex) => {
    const plan: RenderObjectPlan = {
      object,
      sourceIndex,
      node: getObjectNodeTransformMm(object)
    };

    if (!printAreaIds.has(object.printAreaId)) {
      unassignedObjects.push(plan);
      return;
    }

    const existing = plansByPrintArea.get(object.printAreaId);
    if (existing) {
      existing.push(plan);
    } else {
      plansByPrintArea.set(object.printAreaId, [plan]);
    }
  });

  const printAreas: RenderPrintAreaPlan[] = (garmentView?.printAreas ?? []).map(
    (printArea) => ({
      printArea,
      safeZoneRectMm: getSafeZoneRectMm(printArea),
      objects: sortObjectPlans(plansByPrintArea.get(printArea.id) ?? [])
    })
  );

  return {
    viewId: designView.id,
    garmentView,
    frameMm: resolveFrameMm(garmentView, designView.objects),
    printAreas,
    unassignedObjects: sortObjectPlans(unassignedObjects)
  };
}
