// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { EditorWorkspace } from "../src/EditorWorkspace";

let containerWidth = 900;

beforeEach(() => {
  containerWidth = 900;
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    () => new DOMRect(0, 0, containerWidth, 600)
  );
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("EditorWorkspace", () => {
  it("places the panel beside the canvas in a wide container", () => {
    const { container } = render(
      <EditorWorkspace panel={<div>Properties</div>}>
        <div>Canvas</div>
      </EditorWorkspace>
    );

    const workspace = container.firstElementChild as HTMLElement;
    expect(workspace.getAttribute("data-layout")).toBe("side");

    const panel = screen.getByTestId("editor-panel");
    expect(panel.style.width).toBe("320px");
    expect(panel.style.borderLeft).toContain("1px");
    expect(screen.getByText("Properties")).toBeTruthy();
    expect(screen.getByText("Canvas")).toBeTruthy();
  });

  it("stacks the panel below the canvas in a narrow container", () => {
    containerWidth = 400;

    const { container } = render(
      <EditorWorkspace panel={<div>Properties</div>}>
        <div>Canvas</div>
      </EditorWorkspace>
    );

    const workspace = container.firstElementChild as HTMLElement;
    expect(workspace.getAttribute("data-layout")).toBe("bottom");

    const panel = screen.getByTestId("editor-panel");
    expect(panel.style.width).toBe("100%");
    expect(panel.style.maxHeight).toBe("45%");
    expect(panel.style.borderTop).toContain("1px");
  });

  it("renders no panel container when no panel is supplied", () => {
    render(
      <EditorWorkspace>
        <div>Canvas</div>
      </EditorWorkspace>
    );

    expect(screen.queryByTestId("editor-panel")).toBeNull();
  });
});
