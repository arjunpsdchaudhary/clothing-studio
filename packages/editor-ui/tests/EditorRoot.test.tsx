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

let containerWidth = 800;

beforeEach(() => {
  containerWidth = 800;
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    () => new DOMRect(0, 0, containerWidth, 600)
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

describe("EditorRoot text editing integration", () => {
  it("does not nudge the canvas while a text panel input is focused", () => {
    const engine = createTestEngine();
    act(() => {
      engine.selectObjects(["text-1"]);
    });

    render(<EditorRoot engine={engine} />);

    const content = screen.getByLabelText("Content");
    fireEvent.keyDown(content, { key: "ArrowRight" });

    expect(getTextX(engine)).toBe(20);
    expect(engine.getHistoryState().undoCount).toBe(0);
  });

  it("shows the text panel only for a single text selection", () => {
    const engine = createTestEngine();
    render(<EditorRoot engine={engine} />);

    expect(screen.queryByLabelText("Content")).toBeNull();

    act(() => {
      engine.selectObjects(["shape-1"]);
    });
    expect(screen.queryByLabelText("Content")).toBeNull();

    act(() => {
      engine.selectObjects(["text-1"]);
    });
    expect(screen.getByLabelText("Content")).toBeTruthy();

    act(() => {
      engine.selectObjects(["text-1", "shape-1"]);
    });
    expect(screen.queryByLabelText("Content")).toBeNull();
  });

  it("switches the panel between side and bottom layouts with the container", () => {
    const engine = createTestEngine();
    const { container, unmount } = render(<EditorRoot engine={engine} />);

    expect(container.querySelector('[data-layout="side"]')).not.toBeNull();

    unmount();
    containerWidth = 400;

    const narrow = render(<EditorRoot engine={engine} />);
    expect(
      narrow.container.querySelector('[data-layout="bottom"]')
    ).not.toBeNull();
  });
});
