import {
  DESIGN_DOCUMENT_SCHEMA_VERSION,
  DesignDocumentSchema,
  GarmentTemplateSchema,
  type DesignDocument,
  type GarmentTemplate
} from "@clothing-studio/design-types";
import { createEditorEngine, type EditorEngine } from "@clothing-studio/canvas-core";

export const testTemplate: GarmentTemplate = GarmentTemplateSchema.parse({
  id: "classic-tee",
  version: "1.0.0",
  name: "Classic Tee",
  preview3d: {
    model: { kind: "storage", key: "models/classic-tee.glb" },
    format: "glb"
  },
  views: [
    {
      id: "front",
      name: "Front",
      widthMm: 300,
      heightMm: 400,
      printAreas: [
        {
          id: "front-chest",
          name: "Front Chest",
          xMm: 50,
          yMm: 60,
          widthMm: 200,
          heightMm: 250,
          safeZoneMm: { top: 10, right: 10, bottom: 10, left: 10 }
        },
        {
          id: "front-pocket",
          name: "Front Pocket",
          xMm: 160,
          yMm: 320,
          widthMm: 80,
          heightMm: 50,
          safeZoneMm: { top: 2, right: 2, bottom: 2, left: 2 }
        }
      ]
    },
    {
      id: "back",
      name: "Back",
      widthMm: 300,
      heightMm: 400,
      printAreas: [
        {
          id: "back-center",
          name: "Back Center",
          xMm: 50,
          yMm: 60,
          widthMm: 200,
          heightMm: 250,
          safeZoneMm: { top: 10, right: 10, bottom: 10, left: 10 }
        }
      ]
    }
  ]
});

export function createTestDocument(
  overrides: Partial<DesignDocument> = {}
): DesignDocument {
  const document: DesignDocument = {
    schemaVersion: DESIGN_DOCUMENT_SCHEMA_VERSION,
    id: "design-1",
    metadata: {
      name: "My Shirt",
      createdAt: "2026-12-12T10:00:00.000Z",
      updatedAt: "2026-12-12T10:00:00.000Z"
    },
    garment: {
      templateId: "classic-tee",
      templateVersion: "1.0.0"
    },
    assets: [
      {
        id: "logo-asset",
        type: "image",
        source: { kind: "storage", key: "uploads/logo.png" },
        mimeType: "image/png",
        widthPx: 1000,
        heightPx: 1000
      }
    ],
    views: [
      {
        id: "front",
        objects: [
          {
            id: "shape-1",
            type: "shape",
            printAreaId: "front-chest",
            shape: "rectangle",
            xMm: 20,
            yMm: 100,
            widthMm: 80,
            heightMm: 80,
            rotationDegrees: 0,
            opacity: 1,
            visible: true,
            locked: false,
            zIndex: 1,
            fill: "#ef4444",
            strokeWidthMm: 0
          },
          {
            id: "text-1",
            type: "text",
            printAreaId: "front-chest",
            xMm: 20,
            yMm: 20,
            widthMm: 160,
            heightMm: 40,
            rotationDegrees: 12,
            opacity: 1,
            visible: true,
            locked: false,
            zIndex: 2,
            content: "Hello",
            fontFamily: "Inter",
            fontSizeMm: 10,
            color: "#111111",
            textAlign: "center",
            bold: true,
            italic: false
          },
          {
            id: "image-1",
            type: "image",
            printAreaId: "front-chest",
            xMm: 120,
            yMm: 100,
            widthMm: 60,
            heightMm: 60,
            rotationDegrees: 0,
            opacity: 1,
            visible: true,
            locked: false,
            zIndex: 3,
            assetId: "logo-asset",
            fit: "contain"
          },
          {
            id: "locked-shape",
            type: "shape",
            printAreaId: "front-pocket",
            shape: "ellipse",
            xMm: 10,
            yMm: 10,
            widthMm: 40,
            heightMm: 20,
            rotationDegrees: 0,
            opacity: 1,
            visible: true,
            locked: true,
            zIndex: 0,
            fill: "#22c55e",
            stroke: "#166534",
            strokeWidthMm: 1
          }
        ]
      },
      {
        id: "back",
        objects: [
          {
            id: "back-shape",
            type: "shape",
            printAreaId: "back-center",
            shape: "ellipse",
            xMm: 40,
            yMm: 40,
            widthMm: 80,
            heightMm: 80,
            rotationDegrees: 0,
            opacity: 1,
            visible: true,
            locked: false,
            zIndex: 0,
            fill: "#3b82f6",
            strokeWidthMm: 0
          }
        ]
      }
    ],
    ...overrides
  };

  return DesignDocumentSchema.parse(document);
}

export function createTestEngine(
  document: DesignDocument = createTestDocument(),
  template: GarmentTemplate = testTemplate
): EditorEngine {
  return createEditorEngine(document, {
    garmentTemplate: template,
    initialViewId: "front"
  });
}
