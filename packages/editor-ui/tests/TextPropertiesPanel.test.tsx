// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { EditorEngine } from "@clothing-studio/canvas-core";
import type { TextObject } from "@clothing-studio/design-types";
import { TextPropertiesPanel } from "../src";
import { useEditorSnapshot } from "../src/engine/useEditorSnapshot";
import { createTestEngine } from "./fixtures";

afterEach(cleanup);

function getText(engine: EditorEngine, objectId = "text-1"): TextObject {
  const object = engine
    .getDocument()
    .views.flatMap((view) => view.objects)
    .find((candidate) => candidate.id === objectId);

  if (!object || object.type !== "text") {
    throw new Error(`Expected text object "${objectId}"`);
  }

  return object;
}

function findText(
  engine: EditorEngine,
  objectId = "text-1"
): TextObject | undefined {
  const object = engine
    .getDocument()
    .views.flatMap((view) => view.objects)
    .find((candidate) => candidate.id === objectId);

  return object?.type === "text" ? object : undefined;
}

function PanelHarness({ engine }: { readonly engine: EditorEngine }) {
  const snapshot = useEditorSnapshot(engine);
  const object = snapshot.document.views
    .flatMap((view) => view.objects)
    .find((candidate) => candidate.id === "text-1");

  if (!object || object.type !== "text") {
    return <p>No text selected</p>;
  }

  return <TextPropertiesPanel engine={engine} object={object} />;
}

describe("TextPropertiesPanel", () => {
  it("edits every supported field and applies one update_object command", () => {
    const engine = createTestEngine();
    act(() => {
      engine.selectObjects(["text-1"]);
    });
    render(<PanelHarness engine={engine} />);

    const content = screen.getByLabelText("Content") as HTMLTextAreaElement;
    expect(content.value).toBe("Hello");

    fireEvent.change(content, { target: { value: "Hello world" } });
    fireEvent.change(screen.getByLabelText("Font family"), {
      target: { value: "Arial" }
    });
    fireEvent.change(screen.getByLabelText("Font size (mm)"), {
      target: { value: "12" }
    });
    fireEvent.change(screen.getByLabelText("Color"), {
      target: { value: "#ff0000" }
    });
    fireEvent.change(screen.getByLabelText("Alignment"), {
      target: { value: "left" }
    });
    fireEvent.click(screen.getByRole("checkbox", { name: "Bold" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Italic" }));

    const dispatchSpy = vi.spyOn(engine, "dispatch");
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));

    expect(dispatchSpy).toHaveBeenCalledTimes(1);
    expect(dispatchSpy.mock.calls[0]?.[0]).toMatchObject({
      type: "update_object",
      objectId: "text-1",
      patch: {
        content: "Hello world",
        fontFamily: "Arial",
        fontSizeMm: 12,
        color: "#ff0000",
        textAlign: "left",
        bold: false,
        italic: true
      }
    });

    const updated = getText(engine);
    expect(updated).toMatchObject({
      content: "Hello world",
      fontFamily: "Arial",
      fontSizeMm: 12,
      color: "#ff0000",
      textAlign: "left",
      bold: false,
      italic: true
    });
    expect(engine.getHistoryState().undoCount).toBe(1);
  });

  it("cancels without a command and restores the canonical values", () => {
    const engine = createTestEngine();
    act(() => {
      engine.selectObjects(["text-1"]);
    });
    render(<PanelHarness engine={engine} />);

    const content = screen.getByLabelText("Content") as HTMLTextAreaElement;
    fireEvent.change(content, { target: { value: "Changed" } });

    const dispatchSpy = vi.spyOn(engine, "dispatch");
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(dispatchSpy).not.toHaveBeenCalled();
    expect(content.value).toBe("Hello");
    expect(getText(engine).content).toBe("Hello");
    expect(engine.getHistoryState().undoCount).toBe(0);
  });

  it("does not dispatch when there are no changes", () => {
    const engine = createTestEngine();
    act(() => {
      engine.selectObjects(["text-1"]);
    });
    render(<PanelHarness engine={engine} />);

    const dispatchSpy = vi.spyOn(engine, "dispatch");
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));

    expect(dispatchSpy).not.toHaveBeenCalled();
    expect(screen.getByRole("status").textContent).toContain(
      "No changes to apply"
    );
  });

  it("refuses to apply a draft after the selection changed", () => {
    const engine = createTestEngine();
    act(() => {
      engine.selectObjects(["text-1"]);
    });
    render(<TextPropertiesPanel engine={engine} object={getText(engine)} />);

    fireEvent.change(screen.getByLabelText("Content"), {
      target: { value: "Wrong object" }
    });

    act(() => {
      engine.selectObjects(["shape-1"]);
    });

    const dispatchSpy = vi.spyOn(engine, "dispatch");
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));

    expect(dispatchSpy).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toContain("Selection changed");
    expect(getText(engine).content).toBe("Hello");
  });

  it("locks editing and unlocks through the supported unlock-only command", () => {
    const engine = createTestEngine();
    act(() => {
      engine.selectObjects(["text-1"]);
      engine.dispatch({
        type: "update_object",
        objectId: "text-1",
        patch: { locked: true }
      });
    });

    render(<PanelHarness engine={engine} />);

    const content = screen.getByLabelText("Content") as HTMLTextAreaElement;
    expect(content.disabled).toBe(true);
    expect(screen.getByRole("button", { name: "Apply" })).toHaveProperty(
      "disabled",
      true
    );
    expect(screen.getByRole("button", { name: "Delete" })).toHaveProperty(
      "disabled",
      true
    );

    fireEvent.click(screen.getByRole("button", { name: "Unlock" }));

    expect(content.disabled).toBe(false);
    expect(screen.queryByRole("button", { name: "Unlock" })).toBeNull();
    expect(getText(engine).locked).toBe(false);
    expect(engine.getHistoryState().undoCount).toBe(2);
  });

  it("deletes the selected text with exactly one remove_object command", () => {
    const engine = createTestEngine();
    act(() => {
      engine.selectObjects(["text-1"]);
    });
    render(<PanelHarness engine={engine} />);

    const dispatchSpy = vi.spyOn(engine, "dispatch");
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));

    expect(dispatchSpy).toHaveBeenCalledTimes(1);
    expect(dispatchSpy.mock.calls[0]?.[0]).toEqual({
      type: "remove_object",
      objectId: "text-1"
    });
    expect(findText(engine)).toBeUndefined();
    expect(engine.getSelection()).toEqual([]);
    expect(engine.getHistoryState().undoCount).toBe(1);
    expect(screen.getByText("No text selected")).toBeTruthy();
  });

  it("reports a rejected command without displaying success", () => {
    const engine = createTestEngine();
    const onCommandError = vi.fn();
    act(() => {
      engine.selectObjects(["text-1"]);
    });
    render(
      <TextPropertiesPanel
        engine={engine}
        object={getText(engine)}
        onCommandError={onCommandError}
      />
    );

    fireEvent.change(screen.getByLabelText("Content"), {
      target: { value: "Will fail" }
    });
    act(() => {
      engine.dispose();
    });

    fireEvent.click(screen.getByRole("button", { name: "Apply" }));

    expect(screen.getByRole("alert").textContent).toContain("engine_disposed");
    expect(onCommandError).toHaveBeenCalledWith(
      expect.objectContaining({ code: "engine_disposed" })
    );
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("exposes labelled, touch-sized controls", () => {
    const engine = createTestEngine();
    act(() => {
      engine.selectObjects(["text-1"]);
    });
    render(<PanelHarness engine={engine} />);

    expect(
      screen.getByRole("region", { name: "Text properties" })
    ).toBeTruthy();

    for (const label of [
      "Content",
      "Font family",
      "Font size (mm)",
      "Color",
      "Alignment"
    ]) {
      expect(screen.getByLabelText(label)).toBeTruthy();
    }

    expect(screen.getByRole("checkbox", { name: "Bold" })).toBeTruthy();
    expect(screen.getByRole("checkbox", { name: "Italic" })).toBeTruthy();

    for (const name of ["Apply", "Cancel", "Delete"]) {
      const button = screen.getByRole("button", { name });
      expect(button.style.minHeight).toBe("44px");
      expect(button.style.minWidth).toBe("44px");
    }

    expect((screen.getByLabelText("Font family") as HTMLElement).style.minHeight).toBe(
      "44px"
    );
    expect((screen.getByLabelText("Color") as HTMLElement).style.minHeight).toBe(
      "44px"
    );
  });
});
