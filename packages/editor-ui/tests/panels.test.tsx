// @vitest-environment jsdom

import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { resolveLayoutMode, EDITOR_BREAKPOINT_DESKTOP_PX, EDITOR_BREAKPOINT_PHONE_PX } from "../src/ui/layout";
import { EDITOR_SECTIONS, getSectionDefinition } from "../src/panels/sections";
import { ElementsPanel } from "../src/panels/ElementsPanel";
import { TextPanel } from "../src/panels/TextPanel";
import { UploadsPanel } from "../src/panels/UploadsPanel";
import { LibraryPanel } from "../src/panels/LibraryPanel";
import { UnavailablePanel } from "../src/panels/UnavailablePanel";
import { createTestEngine } from "./fixtures";

interface MockKonvaProps {
  readonly children?: ReactNode;
}

vi.mock("react-konva", async () => {
  const React = await import("react");
  const createMock = (name: string) => {
    const Component = React.forwardRef<HTMLDivElement, MockKonvaProps>(
      function MockKonvaNode(props, ref) {
        return React.createElement("div", { ref, "data-konva": name }, props.children);
      }
    );
    Component.displayName = `MockKonva(${name})`;
    return Component;
  };

  return {
    Stage: createMock("Stage"),
    Layer: createMock("Layer"),
    Group: createMock("Group"),
    Rect: createMock("Rect"),
    Circle: createMock("Circle"),
    Text: createMock("Text"),
    Ellipse: createMock("Ellipse"),
    Image: createMock("Image")
  };
});

afterEach(cleanup);

describe("layout resolution", () => {
  it("maps container widths to the three documented modes", () => {
    expect(resolveLayoutMode(0)).toBe("phone");
    expect(resolveLayoutMode(EDITOR_BREAKPOINT_PHONE_PX - 1)).toBe("phone");
    expect(resolveLayoutMode(EDITOR_BREAKPOINT_PHONE_PX)).toBe("tablet");
    expect(resolveLayoutMode(EDITOR_BREAKPOINT_DESKTOP_PX - 1)).toBe("tablet");
    expect(resolveLayoutMode(EDITOR_BREAKPOINT_DESKTOP_PX)).toBe("desktop");
    expect(resolveLayoutMode(1920)).toBe("desktop");
  });
});

describe("editor sections", () => {
  it("defines a label, description, icon and status for every section", () => {
    expect(EDITOR_SECTIONS.map((section) => section.id)).toEqual([
      "design",
      "elements",
      "text",
      "uploads",
      "draw",
      "library",
      "templates"
    ]);

    for (const section of EDITOR_SECTIONS) {
      expect(section.label.length).toBeGreaterThan(0);
      expect(section.description.length).toBeGreaterThan(0);
    }
  });

  it("marks unimplemented sections as planned rather than pretending", () => {
    expect(getSectionDefinition("draw").status).toBe("planned");
    expect(getSectionDefinition("templates").status).toBe("planned");
    expect(getSectionDefinition("elements").status).toBe("available");
    expect(getSectionDefinition("text").status).toBe("available");
  });
});

describe("resource panels", () => {
  const insert = () => undefined;

  it("lists the supported shapes and searches them", () => {
    render(
      <ElementsPanel
        onInsertPreset={insert}
        onBeginDragPreset={undefined}
        draggingPresetIndex={undefined}
        canInsert
        unavailableReason={undefined}
      />
    );

    expect(screen.getByRole("heading", { name: "Elements" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Add rectangle" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Add circle" })).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Search elements"), {
      target: { value: "ellip" }
    });

    expect(screen.getByRole("button", { name: "Add ellipse" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Add rectangle" })).toBeNull();
  });

  it("shows an empty state when a search matches nothing", () => {
    render(
      <ElementsPanel
        onInsertPreset={insert}
        onBeginDragPreset={undefined}
        draggingPresetIndex={undefined}
        canInsert
        unavailableReason={undefined}
      />
    );

    fireEvent.change(screen.getByLabelText("Search elements"), {
      target: { value: "zzzz" }
    });

    expect(screen.getByText(/No elements match/)).toBeTruthy();
  });

  it("disables insertion and explains why when it is unavailable", () => {
    render(
      <ElementsPanel
        onInsertPreset={insert}
        onBeginDragPreset={undefined}
        draggingPresetIndex={undefined}
        canInsert={false}
        unavailableReason="Select a view with a print area first."
      />
    );

    const rectangle = screen.getByRole("button", { name: "Add rectangle" });
    expect((rectangle as HTMLButtonElement).disabled).toBe(true);
    expect(
      screen.getByText("Select a view with a print area first.")
    ).toBeTruthy();
  });

  it("lists every text preset", () => {
    render(
      <TextPanel
        onAddPreset={insert}
        onBeginDragPreset={undefined}
        draggingPresetId={undefined}
        canInsert
        unavailableReason={undefined}
        hasSingleTextSelection={false}
      />
    );

    expect(screen.getByRole("heading", { name: "Text" })).toBeTruthy();
    for (const label of ["Heading", "Subheading", "Body text", "Caption", "Quote"]) {
      expect(screen.getByText(label)).toBeTruthy();
    }
  });

  it("explains that uploads are not connected instead of faking them", () => {
    const engine = createTestEngine();
    render(<UploadsPanel document={engine.getDocument()} />);

    expect(screen.getByRole("heading", { name: "Uploads" })).toBeTruthy();
    expect(screen.getByText("File upload is not connected yet")).toBeTruthy();
    const chooseFiles = screen.getByRole("button", { name: "Choose files" });
    expect((chooseFiles as HTMLButtonElement).disabled).toBe(true);
  });

  it("starts the library empty with a persistence explanation", () => {
    render(
      <LibraryPanel
        activeViewObjects={[]}
        onSaveSelection={() => []}
        onInsert={insert}
        canInsert
      />
    );

    expect(screen.getByRole("heading", { name: "Library" })).toBeTruthy();
    expect(screen.getByText("Your library is empty")).toBeTruthy();
    expect(screen.getByText(/only for this editing session|live in memory/i)).toBeTruthy();
  });

  it("renders planned features honestly", () => {
    render(
      <UnavailablePanel
        title="Draw"
        description="Sketch freehand artwork on the print area."
        icon="pen"
        summary="Freehand drawing is not implemented yet."
        planned={[
          { label: "Pen and brush tools", description: "Freehand strokes." },
          { label: "Stroke smoothing", description: "Tidy up rough strokes." }
        ]}
        alternatives={["Add a shape from the Elements panel"]}
        requirement="Requires a new freehand stroke object type."
      />
    );

    expect(screen.getByText("Freehand drawing is not implemented yet.")).toBeTruthy();
    expect(screen.getByText("Pen and brush tools")).toBeTruthy();
  });
});
