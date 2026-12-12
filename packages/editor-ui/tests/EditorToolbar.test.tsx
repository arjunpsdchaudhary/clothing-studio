// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createEditorEngine, type EditorEngine } from "@clothing-studio/canvas-core";
import { EditorToolbar } from "../src";
import { createTestDocument, createTestEngine } from "./fixtures";

afterEach(cleanup);

function getTextContent(engine: EditorEngine): string {
  const text = engine
    .getDocument()
    .views.flatMap((view) => view.objects)
    .find((object) => object.id === "text-1" && object.type === "text");

  if (!text || text.type !== "text") {
    throw new Error("Text fixture missing");
  }

  return text.content;
}

describe("EditorToolbar", () => {
  it("reflects history state and dispatches undo", () => {
    const engine = createTestEngine();
    render(<EditorToolbar engine={engine} />);

    const undo = screen.getByRole("button", { name: "Undo" });
    expect(undo).toHaveProperty("disabled", true);

    act(() => {
      engine.dispatch({
        type: "update_object",
        objectId: "text-1",
        patch: { content: "Changed" }
      });
    });

    expect(getTextContent(engine)).toBe("Changed");
    expect(undo).toHaveProperty("disabled", false);

    fireEvent.click(undo);
    expect(getTextContent(engine)).toBe("Hello");
  });

  it("zooms, fits, and switches views through the engine", () => {
    const engine = createTestEngine();
    const onFitView = vi.fn();
    render(<EditorToolbar engine={engine} onFitView={onFitView} />);

    fireEvent.click(screen.getByRole("button", { name: "Zoom in" }));
    expect(engine.getViewport().zoom).toBeGreaterThan(1);

    fireEvent.click(screen.getByRole("button", { name: "Fit view" }));
    expect(onFitView).toHaveBeenCalledTimes(1);

    const backButton = screen.getByRole("button", { name: "Back" });
    fireEvent.click(backButton);

    expect(engine.getActiveViewId()).toBe("back");
    expect(backButton.getAttribute("aria-pressed")).toBe("true");
  });

  it("exposes an accessible toolbar with labelled controls and a live zoom indicator", () => {
    const engine = createTestEngine();
    render(<EditorToolbar engine={engine} onFitView={() => undefined} />);

    const toolbar = screen.getByRole("toolbar", {
      name: "Design editor controls"
    });
    expect(toolbar).toBeTruthy();

    const names = [
      "Undo",
      "Redo",
      "Add text",
      "Zoom out",
      "Zoom in",
      "Fit view",
      "Front",
      "Back"
    ];
    for (const name of names) {
      expect(screen.getByRole("button", { name })).toBeTruthy();
    }

    expect(screen.getByText("100%")).toBeTruthy();
    expect(screen.getByText("4 objects")).toBeTruthy();
    expect(screen.getByText("0 selected")).toBeTruthy();
  });

  it("clamps toolbar zoom at the supported minimum and maximum", () => {
    const engine = createTestEngine();
    render(<EditorToolbar engine={engine} />);

    for (let index = 0; index < 20; index += 1) {
      fireEvent.click(screen.getByRole("button", { name: "Zoom in" }));
    }
    expect(engine.getViewport().zoom).toBe(8);

    for (let index = 0; index < 40; index += 1) {
      fireEvent.click(screen.getByRole("button", { name: "Zoom out" }));
    }
    expect(engine.getViewport().zoom).toBe(0.1);
  });

  it("uses touch-sized toolbar controls", () => {
    const engine = createTestEngine();
    render(<EditorToolbar engine={engine} />);

    const undo = screen.getByRole("button", { name: "Undo" });
    expect(undo.style.minHeight).toBe("44px");
    expect(undo.style.minWidth).toBe("44px");
  });

  it("shows the active object and selection counts", () => {
    const engine = createTestEngine();
    render(<EditorToolbar engine={engine} />);

    expect(screen.getByText("4 objects")).toBeTruthy();
    expect(screen.getByText("0 selected")).toBeTruthy();

    act(() => {
      engine.selectObjects(["text-1"]);
    });

    expect(screen.getByText("1 selected")).toBeTruthy();
  });

  it("adds text through one add_object command and selects the new object", () => {
    const engine = createTestEngine();
    const dispatchSpy = vi.spyOn(engine, "dispatch");
    render(<EditorToolbar engine={engine} createObjectId={() => "toolbar-text"} />);

    fireEvent.click(screen.getByRole("button", { name: "Add text" }));

    expect(dispatchSpy).toHaveBeenCalledTimes(1);
    expect(dispatchSpy.mock.calls[0]?.[0]).toMatchObject({
      type: "add_object",
      viewId: "front"
    });
    expect(engine.getSelection()).toEqual(["toolbar-text"]);
    expect(engine.getHistoryState().undoCount).toBe(1);
  });

  it("does not select a new ID when text creation fails", () => {
    const engine = createTestEngine();
    const onCommandError = vi.fn();
    render(
      <EditorToolbar
        engine={engine}
        createObjectId={() => "text-1"}
        onCommandError={onCommandError}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Add text" }));

    expect(onCommandError).toHaveBeenCalledWith(
      expect.objectContaining({ code: "invalid_document" })
    );
    expect(engine.getSelection()).toEqual([]);
    expect(engine.getHistoryState().undoCount).toBe(0);
  });

  it("disables Add text when the active view has no print area context", () => {
    const engine = createEditorEngine(createTestDocument());
    render(<EditorToolbar engine={engine} />);

    const addText = screen.getByRole("button", { name: "Add text" });
    expect(addText).toHaveProperty("disabled", true);
    expect(addText.getAttribute("title")).toContain("No print area");
  });
});
