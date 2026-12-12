import {
  DESIGN_DOCUMENT_SCHEMA_VERSION,
  DesignDocumentSchema,
  GarmentTemplateSchema
} from "@clothing-studio/design-types";
import { createEditorEngine, type EditorEngine } from "@clothing-studio/canvas-core";

export const sampleTemplate = GarmentTemplateSchema.parse({
  id: "playground-tee",
  version: "1.0.0",
  name: "Playground Tee",
  preview3d: {
    model: { kind: "storage", key: "models/playground-tee.glb" },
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
          yMm: 70,
          widthMm: 200,
          heightMm: 240,
          safeZoneMm: { top: 10, right: 10, bottom: 10, left: 10 }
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
          yMm: 70,
          widthMm: 200,
          heightMm: 240,
          safeZoneMm: { top: 10, right: 10, bottom: 10, left: 10 }
        }
      ]
    }
  ]
});

export const sampleDocument = DesignDocumentSchema.parse({
  schemaVersion: DESIGN_DOCUMENT_SCHEMA_VERSION,
  id: "playground-design",
  metadata: {
    name: "Playground Design",
    createdAt: "2026-12-12T10:00:00.000Z",
    updatedAt: "2026-12-12T10:00:00.000Z"
  },
  garment: {
    templateId: "playground-tee",
    templateVersion: "1.0.0"
  },
  assets: [],
  views: [
    {
      id: "front",
      objects: [
        {
          id: "front-rectangle",
          type: "shape",
          printAreaId: "front-chest",
          shape: "rectangle",
          xMm: 30,
          yMm: 100,
          widthMm: 80,
          heightMm: 80,
          fill: "#2563eb",
          stroke: "#1e3a8a",
          strokeWidthMm: 1.5,
          zIndex: 1
        },
        {
          id: "front-title",
          type: "text",
          printAreaId: "front-chest",
          xMm: 20,
          yMm: 30,
          widthMm: 160,
          heightMm: 30,
          content: "Clothing Studio",
          fontFamily: "Inter",
          fontSizeMm: 12,
          color: "#0f172a",
          textAlign: "center",
          bold: true,
          zIndex: 2
        },
        {
          id: "front-dot",
          type: "shape",
          printAreaId: "front-chest",
          shape: "ellipse",
          xMm: 120,
          yMm: 110,
          widthMm: 50,
          heightMm: 50,
          fill: "#f97316",
          stroke: "#c2410c",
          strokeWidthMm: 1,
          zIndex: 3
        }
      ]
    },
    {
      id: "back",
      objects: [
        {
          id: "back-title",
          type: "text",
          printAreaId: "back-center",
          xMm: 20,
          yMm: 80,
          widthMm: 160,
          heightMm: 40,
          content: "Back",
          fontFamily: "Inter",
          fontSizeMm: 18,
          color: "#0f172a",
          textAlign: "center",
          bold: false,
          italic: true,
          zIndex: 1
        }
      ]
    }
  ]
});

/**
 * Creates a fresh engine for the playground. Consumers own every engine they
 * create and are responsible for disposing it when it is no longer needed.
 */
export function createSampleEngine(): EditorEngine {
  return createEditorEngine(sampleDocument, {
    garmentTemplate: sampleTemplate,
    initialViewId: "front"
  });
}
