import type { EditorIconName } from "../ui/icons";

export type EditorSectionId =
  | "design"
  | "elements"
  | "text"
  | "uploads"
  | "draw"
  | "library"
  | "templates";

/**
 * Availability of each navigation section.
 *
 * `available` sections have real, working panels. `planned` sections are
 * knowingly incomplete: they are present in the rail so the product map is
 * visible, but their panels state precisely what is and is not implemented
 * instead of showing decorative placeholders.
 */
export type EditorSectionStatus = "available" | "planned";

export interface EditorSectionDefinition {
  readonly id: EditorSectionId;
  readonly label: string;
  readonly icon: EditorIconName;
  readonly description: string;
  readonly status: EditorSectionStatus;
  /** Short label shown in the phone bottom bar. */
  readonly shortLabel: string;
}

export const EDITOR_SECTIONS: readonly EditorSectionDefinition[] = [
  {
    id: "design",
    label: "Design",
    icon: "artboard",
    description: "Print areas, artwork size and document settings",
    status: "available",
    shortLabel: "Design"
  },
  {
    id: "elements",
    label: "Elements",
    icon: "shapes",
    description: "Shapes and basic design elements",
    status: "available",
    shortLabel: "Shapes"
  },
  {
    id: "text",
    label: "Text",
    icon: "type",
    description: "Text presets and typography",
    status: "available",
    shortLabel: "Text"
  },
  {
    id: "uploads",
    label: "Uploads",
    icon: "upload",
    description: "Your uploaded artwork and images",
    status: "available",
    shortLabel: "Uploads"
  },
  {
    id: "draw",
    label: "Draw",
    icon: "pen",
    description: "Freehand drawing tools",
    status: "planned",
    shortLabel: "Draw"
  },
  {
    id: "library",
    label: "Library",
    icon: "library",
    description: "Elements saved from this design",
    status: "available",
    shortLabel: "Library"
  },
  {
    id: "templates",
    label: "Templates",
    icon: "templates",
    description: "Ready-made design starting points",
    status: "planned",
    shortLabel: "Layouts"
  }
];

export function getSectionDefinition(
  id: EditorSectionId
): EditorSectionDefinition {
  const section = EDITOR_SECTIONS.find((candidate) => candidate.id === id);
  if (!section) {
    // The union type makes this unreachable; keep a defensive fallback rather
    // than asserting non-null so the UI cannot crash on bad input.
    return EDITOR_SECTIONS[0] as EditorSectionDefinition;
  }
  return section;
}
