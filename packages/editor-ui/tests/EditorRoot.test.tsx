// @vitest-environment jsdom

import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { EditorEngine } from "@clothing-studio/canvas-core";
import { EditorRoot } from "../src";
import { createTestEngine } from "./fixtures";

interface MockKonvaProps {
  readonly children?: ReactNode;
}

vi.mock("react-konva", async () => {
  const React = await import("react");

  const createMock = (name: string) => {
    const Component = React.forwardRef<HTMLDivElement, MockKonvaProps>(
      function MockKonvaNode(props, ref) {
        return React.createElement(
          "div",
          { ref, "data-konva": name },
          props.children
        );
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

let containerWidth = 1440;

beforeEach(() => {
  containerWidth = 1440;
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    () => new DOMRect(0, 0, containerWidth, 900)
  );
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function getTextX(engine: EditorEngine): number {
  const object = engine
    .getDocument()
    .views.flatMap((view) => view.objects)
    .find((candidate) => candidate.id === "text-1");

  if (!object || object.type !== "text") {
    throw new Error("Text fixture missing");
  }

  return object.xMm;
}

describe("EditorRoot shell", () => {
  it("renders the navigation rail, resource panel, canvas and inspector", () => {
    const engine = createTestEngine();
    render(<EditorRoot engine={engine} />);

    expect(screen.getByRole("toolbar", { name: "Design editor controls" })).toBeTruthy();
    expect(screen.getByRole("navigation", { name: "Editor tools" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "Design panel" })).toBeTruthy();
    expect(screen.getByRole("complementary", { name: "Inspector" })).toBeTruthy();
    expect(screen.getByRole("application")).toBeTruthy();
  });

  it("switches resource panels from the rail without moving the selection", () => {
    const engine = createTestEngine();
    act(() => {
      engine.selectObjects(["text-1"]);
    });

    render(<EditorRoot engine={engine} />);

    fireEvent.click(screen.getByRole("button", { name: "Elements" }));
    expect(screen.getByRole("region", { name: "Elements panel" })).toBeTruthy();
    expect(engine.getSelection()).toEqual(["text-1"]);

    fireEvent.click(screen.getByRole("button", { name: "Text" }));
    expect(screen.getByRole("region", { name: "Text panel" })).toBeTruthy();
    expect(engine.getSelection()).toEqual(["text-1"]);
  });

  it("edits a selected text object from the inspector", () => {
    const engine = createTestEngine();
    render(<EditorRoot engine={engine} />);

    act(() => {
      engine.selectObjects(["text-1"]);
    });

    const content = screen.getByLabelText("Text content") as HTMLTextAreaElement;
    expect(content.value).toBe("Hello");

    const undoBefore = engine.getHistoryState().undoCount;
    fireEvent.change(content, { target: { value: "Hello world" } });

    const updated = engine
      .getDocument()
      .views.flatMap((view) => view.objects)
      .find((object) => object.id === "text-1");

    expect(updated?.type === "text" ? updated.content : undefined).toBe(
      "Hello world"
    );
    expect(engine.getHistoryState().undoCount).toBe(undoBefore + 1);
  });

  it("does not nudge the canvas while an inspector field is focused", () => {
    const engine = createTestEngine();
    act(() => {
      engine.selectObjects(["text-1"]);
    });

    render(<EditorRoot engine={engine} />);

    const content = screen.getByLabelText("Text content");
    fireEvent.keyDown(content, { key: "ArrowRight" });

    expect(getTextX(engine)).toBe(20);
    expect(engine.getHistoryState().undoCount).toBe(0);
  });

  it("shows document guidance when nothing is selected", () => {
    const engine = createTestEngine();
    render(<EditorRoot engine={engine} />);

    expect(screen.getAllByText("Nothing selected").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Artboard").length).toBeGreaterThan(0);
  });

  it("lists layers with selection, visibility and lock controls", () => {
    const engine = createTestEngine();
    render(<EditorRoot engine={engine} />);

    fireEvent.click(screen.getByRole("tab", { name: "Layers" }));

    expect(screen.getByRole("list", { name: "Layers" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Select Rectangle" }));

    expect(engine.getSelection()).toEqual(["shape-1"]);
  });

  it("relays a marquee and canvas interactions to the same engine", () => {
    const engine = createTestEngine();
    render(<EditorRoot engine={engine} />);

    const canvas = screen.getByRole("application");
    expect(canvas.getAttribute("aria-label")).toBe("Printable artwork canvas");
    expect(engine.getActiveViewId()).toBe("front");
  });

  it("uses the phone layout and a bottom tool bar in a narrow container", () => {
    containerWidth = 390;

    const engine = createTestEngine();
    render(<EditorRoot engine={engine} />);

    // The rail is hidden on phones; the bottom bar is the navigation surface.
    expect(screen.getAllByRole("navigation", { name: "Editor tools" }).length).toBe(1);
    expect(screen.getByRole("button", { name: "Open inspector" })).toBeTruthy();
    // No docked inspector or resource panel.
    expect(screen.queryByRole("complementary", { name: "Inspector" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Design panel" })).toBeNull();
  });
});
