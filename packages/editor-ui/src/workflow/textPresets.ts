import {
  TextObjectSchema,
  type PrintArea,
  type TextObject
} from "@clothing-studio/design-types";

export interface TextPreset {
  readonly id: string;
  readonly label: string;
  /** Example shown under the label so the role is obvious before inserting. */
  readonly sample: string;
  readonly defaultContent: string;
  /** Font size as a fraction of the printable height, clamped to mm limits. */
  readonly sizeRatio: number;
  readonly bold: boolean;
  readonly italic: boolean;
  readonly textAlign: TextObject["textAlign"];
  /** Height of the canonical text box as a fraction of the print area. */
  readonly boxHeightRatio: number;
  readonly color: string;
  readonly fontFamily: string;
}

export const TEXT_PRESETS: readonly TextPreset[] = [
  {
    id: "heading",
    label: "Heading",
    sample: "BOLD TITLE",
    defaultContent: "Heading",
    sizeRatio: 0.11,
    bold: true,
    italic: false,
    textAlign: "center",
    boxHeightRatio: 0.16,
    color: "#0f172a",
    fontFamily: "system-ui"
  },
  {
    id: "subheading",
    label: "Subheading",
    sample: "Supporting line",
    defaultContent: "Subheading",
    sizeRatio: 0.065,
    bold: false,
    italic: false,
    textAlign: "center",
    boxHeightRatio: 0.11,
    color: "#1a2230",
    fontFamily: "system-ui"
  },
  {
    id: "body",
    label: "Body text",
    sample: "A short paragraph of text",
    defaultContent: "Body text",
    sizeRatio: 0.042,
    bold: false,
    italic: false,
    textAlign: "left",
    boxHeightRatio: 0.2,
    color: "#1a2230",
    fontFamily: "system-ui"
  },
  {
    id: "caption",
    label: "Caption",
    sample: "small label",
    defaultContent: "Caption",
    sizeRatio: 0.028,
    bold: false,
    italic: false,
    textAlign: "center",
    boxHeightRatio: 0.06,
    color: "#556074",
    fontFamily: "system-ui"
  },
  {
    id: "quote",
    label: "Quote",
    sample: "“Stay curious.”",
    defaultContent: "“Stay curious.”",
    sizeRatio: 0.055,
    bold: false,
    italic: true,
    textAlign: "center",
    boxHeightRatio: 0.14,
    color: "#1a2230",
    fontFamily: "Georgia"
  }
];

export const FONT_FAMILIES: readonly string[] = [
  "system-ui",
  "Georgia",
  "Times New Roman",
  "Courier New",
  "Verdana",
  "Trebuchet MS",
  "Arial Black",
  "Impact",
  "Palatino Linotype"
];

const MIN_FONT_SIZE_MM = 1.5;
const MAX_FONT_SIZE_MM = 60;

export interface CreatePresetTextOptions {
  readonly presetId: string;
  readonly createId: () => string;
  readonly printArea: Pick<PrintArea, "id" | "widthMm" | "heightMm" | "safeZoneMm">;
  readonly zIndex: number;
}

export type CreatePresetTextResult =
  | { readonly ok: true; readonly object: TextObject }
  | { readonly ok: false; readonly message: string };

/**
 * Builds a schema-valid text object for a typographic preset, centred in the
 * printable area and sized relative to the print area's physical dimensions.
 * Pure: no React, Konva, or DOM access.
 */
export function createPresetTextObject(
  options: CreatePresetTextOptions
): CreatePresetTextResult {
  const preset = TEXT_PRESETS.find((candidate) => candidate.id === options.presetId);

  if (!preset) {
    return { ok: false, message: "Unknown text preset" };
  }

  const { printArea } = options;
  const safe = printArea.safeZoneMm;
  const usableWidth = Math.max(1, printArea.widthMm - safe.left - safe.right);
  const usableHeight = Math.max(1, printArea.heightMm - safe.top - safe.bottom);

  const widthMm = usableWidth;
  const heightMm = Math.min(
    usableHeight,
    Math.max(4, usableHeight * preset.boxHeightRatio)
  );
  const fontSizeMm = Math.min(
    MAX_FONT_SIZE_MM,
    Math.max(
      MIN_FONT_SIZE_MM,
      usableHeight * preset.sizeRatio
    )
  );

  const id = options.createId().trim();
  if (id.length === 0) {
    return { ok: false, message: "Generated object ID is empty" };
  }

  const candidate = {
    id,
    type: "text" as const,
    printAreaId: printArea.id,
    xMm: safe.left,
    yMm: safe.top + (usableHeight - heightMm) / 2,
    widthMm,
    heightMm,
    rotationDegrees: 0,
    opacity: 1,
    visible: true,
    locked: false,
    zIndex: options.zIndex,
    content: preset.defaultContent,
    fontFamily: preset.fontFamily,
    fontSizeMm,
    color: preset.color,
    textAlign: preset.textAlign,
    bold: preset.bold,
    italic: preset.italic
  };

  const parsed = TextObjectSchema.safeParse(candidate);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues.map((issue) => issue.message).join("; ")
    };
  }

  return { ok: true, object: parsed.data };
}
