// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest";
import { StrictMode, useLayoutEffect } from "react";
import type { ReactNode } from "react";
import { act, cleanup, renderHook } from "@testing-library/react";
import type { EditorEngine } from "@clothing-studio/canvas-core";
import { useEditorSnapshot } from "../src";
import { createTestEngine } from "./fixtures";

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

describe("useEditorSnapshot", () => {
  it("returns the current snapshot and updates after engine commands", () => {
    const engine = createTestEngine();
    const { result } = renderHook(() => useEditorSnapshot(engine));

    expect(result.current.state.activeViewId).toBe("front");
    expect(getTextContent(engine)).toBe("Hello");

    act(() => {
      engine.dispatch({
        type: "update_object",
        objectId: "text-1",
        patch: { content: "Updated" }
      });
    });

    const text = result.current.document.views
      .flatMap((view) => view.objects)
      .find((object) => object.id === "text-1");

    expect(text?.type).toBe("text");
    if (text?.type === "text") {
      expect(text.content).toBe("Updated");
    }
    expect(result.current.state.history.undoCount).toBe(1);
  });

  it("keeps the document reference stable during viewport and selection changes", () => {
    const engine = createTestEngine();
    const { result } = renderHook(() => useEditorSnapshot(engine));
    const documentBefore = result.current.document;

    act(() => {
      engine.setViewport({ zoom: 2, panX: 15, panY: 25 });
    });

    expect(result.current.document).toBe(documentBefore);
    expect(result.current.viewport.zoom).toBe(2);

    act(() => {
      engine.selectObjects(["text-1"]);
    });

    expect(result.current.document).toBe(documentBefore);
    expect(result.current.state.selectedObjectIds).toEqual(["text-1"]);

    act(() => {
      engine.setActiveView("back");
    });

    expect(result.current.document).toBe(documentBefore);
    expect(result.current.state.activeViewId).toBe("back");
  });

  it("survives StrictMode effect replay and leaves the engine undisposed", () => {
    const engine = createTestEngine();
    const originalSubscribe = engine.subscribe.bind(engine);
    const unsubscribeSpy = vi.fn();

    const subscribeSpy = vi
      .spyOn(engine, "subscribe")
      .mockImplementation((listener) => {
        const unsubscribe = originalSubscribe(listener);

        return () => {
          unsubscribeSpy();
          unsubscribe();
        };
      });

    function Wrapper({ children }: { readonly children: ReactNode }) {
      return <StrictMode>{children}</StrictMode>;
    }

    const { result, unmount } = renderHook(
      () => useEditorSnapshot(engine),
      { wrapper: Wrapper }
    );

    expect(subscribeSpy.mock.calls.length).toBeGreaterThan(0);

    act(() => {
      engine.dispatch({
        type: "update_object",
        objectId: "text-1",
        patch: { content: "Strict mode update" }
      });
    });

    const text = result.current.document.views
      .flatMap((view) => view.objects)
      .find((object) => object.id === "text-1");

    expect(text?.type).toBe("text");
    if (text?.type === "text") {
      expect(text.content).toBe("Strict mode update");
    }

    expect(engine.isDisposed()).toBe(false);
    unmount();
    expect(unsubscribeSpy).toHaveBeenCalledTimes(
      subscribeSpy.mock.calls.length
    );
    expect(engine.isDisposed()).toBe(false);
  });

  it("unsubscribes on unmount and ignores later engine changes", () => {
    const engine = createTestEngine();
    const unsubscribeSpy = vi.fn();
    const originalSubscribe = engine.subscribe.bind(engine);

    const subscribeSpy = vi
      .spyOn(engine, "subscribe")
      .mockImplementation((listener) => {
        const unsubscribe = originalSubscribe(listener);

        return () => {
          unsubscribeSpy();
          unsubscribe();
        };
      });

    const { unmount } = renderHook(() => useEditorSnapshot(engine));

    expect(subscribeSpy).toHaveBeenCalledTimes(1);
    unmount();
    expect(unsubscribeSpy).toHaveBeenCalledTimes(1);

    expect(() => {
      engine.dispatch({
        type: "update_object",
        objectId: "text-1",
        patch: { content: "After unmount" }
      });
    }).not.toThrow();
  });

  it("picks up engine updates dispatched before the store subscription attaches", () => {
    const engine = createTestEngine();

    function useSnapshotAfterLayoutUpdate() {
      useLayoutEffect(() => {
        engine.dispatch({
          type: "update_object",
          objectId: "text-1",
          patch: { content: "Layout update" }
        });
      }, []);

      return useEditorSnapshot(engine);
    }

    const { result } = renderHook(useSnapshotAfterLayoutUpdate);

    const text = result.current.document.views
      .flatMap((view) => view.objects)
      .find((object) => object.id === "text-1");

    expect(text?.type).toBe("text");
    if (text?.type === "text") {
      expect(text.content).toBe("Layout update");
    }
    expect(result.current.state.history.undoCount).toBe(1);
  });

  it("re-subscribes and returns the new engine snapshot when the engine prop changes", () => {
    const firstEngine = createTestEngine();
    const secondEngine = createTestEngine();

    act(() => {
      secondEngine.dispatch({
        type: "update_object",
        objectId: "text-1",
        patch: { content: "Second engine" }
      });
    });

    const { result, rerender } = renderHook(
      ({ engine }: { engine: EditorEngine }) => useEditorSnapshot(engine),
      { initialProps: { engine: firstEngine } }
    );

    expect(getTextContent(firstEngine)).toBe("Hello");

    rerender({ engine: secondEngine });

    const text = result.current.document.views
      .flatMap((view) => view.objects)
      .find((object) => object.id === "text-1");

    expect(text?.type).toBe("text");
    if (text?.type === "text") {
      expect(text.content).toBe("Second engine");
    }
  });
});
