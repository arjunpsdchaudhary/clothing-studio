// @vitest-environment jsdom

import type { ReactNode } from "react";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { EditorCanvas } from "../src";
import { createTestEngine } from "./fixtures";

let stageWidth = 800;
let stageHeight = 600;

interface MockKonvaProps {
  readonly children?: ReactNode;
  readonly text?: unknown;
  readonly width?: unknown;
  readonly height?: unknown;
  readonly stroke?: unknown;
  readonly fill?: unknown;
  readonly rotation?: unknown;
}

vi.mock("react-konva", async () => {
  const React = await import("react");

  const createMock = (name: string) => {
    const Component = React.forwardRef<HTMLDivElement, MockKonvaProps>(
      function MockKonvaNode(props, ref) {
        const content: ReactNode =
          name === "Text" && typeof props.text === "string"
            ? props.text
            : props.children;

        return React.createElement(
          "div",
          {
            ref,
            "data-konva": name,
            "data-width": typeof props.width === "number" ? props.width : undefined,
            "data-height": typeof props.height === "number" ? props.height : undefined,
            "data-stroke": typeof props.stroke === "string" ? props.stroke : undefined,
            "data-fill": typeof props.fill === "string" ? props.fill : undefined,
            "data-rotation":
              typeof props.rotation === "number"
                ? String(props.rotation)
                : undefined
          },
          content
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

beforeEach(() => {
  stageWidth = 800;
  stageHeight = 600;
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    () => new DOMRect(0, 0, stageWidth, stageHeight)
  );
});

function resizeStage(widthPx: number, heightPx: number): void {
  act(() => {
    stageWidth = widthPx;
    stageHeight = heightPx;
    window.dispatchEvent(new Event("resize"));
  });
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

class MockResizeObserver implements ResizeObserver {
  static readonly instances: MockResizeObserver[] = [];

  private readonly callback: ResizeObserverCallback;

  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
    MockResizeObserver.instances.push(this);
  }

  observe(): void {}

  unobserve(): void {}

  disconnect(): void {}

  trigger(): void {
    this.callback([], this);
  }
}

describe("EditorCanvas", () => {
  it("renders the measured stage, object nodes, and print-area overlays", () => {
    const engine = createTestEngine();
    const { container } = render(<EditorCanvas engine={engine} />);

    const stage = container.querySelector('[data-konva="Stage"]');
    expect(stage?.getAttribute("data-width")).toBe("800");
    expect(stage?.getAttribute("data-height")).toBe("600");

    expect(screen.getByText("Hello")).toBeTruthy();
    // Print-area labels now include physical dimensions so the artboard states
    // the real printable size. Match by substring rather than exact text.
    expect(screen.getByText(/Front Chest/)).toBeTruthy();
    expect(screen.getByText(/Front Pocket/)).toBeTruthy();
    expect(screen.getByText("Image")).toBeTruthy();

    expect(container.querySelector('[data-konva="Ellipse"]')).not.toBeNull();
    expect(
      container.querySelector('[data-konva="Group"][data-rotation="12"]')
    ).not.toBeNull();
  });

  it("fits and centres the active view and reports the stage size to the engine", () => {
    const engine = createTestEngine();
    render(<EditorCanvas engine={engine} paddingPx={16} />);

    const viewport = engine.getViewport();
    expect(viewport.widthPx).toBe(800);
    expect(viewport.heightPx).toBe(600);
    expect(viewport.zoom).toBe(1);

    // fit scale = min((800 - 32) / 300, (600 - 32) / 400) = 1.42
    expect(viewport.panX).toBeCloseTo((800 - 300 * 1.42) / 2);
    expect(viewport.panY).toBeCloseTo((600 - 400 * 1.42) / 2);
  });

  it("shows selection outlines and transform handles for unlocked selections", () => {
    const engine = createTestEngine();
    act(() => {
      expect(engine.selectObjects(["shape-1", "locked-shape"]).ok).toBe(true);
    });

    const { container } = render(<EditorCanvas engine={engine} />);

    expect(
      container.querySelector('[data-konva="Rect"][data-stroke="#2563eb"]')
    ).not.toBeNull();
    expect(
      container.querySelector('[data-konva="Rect"][data-stroke="#d97706"]')
    ).not.toBeNull();

    // Eight resize hit areas and one rotation handle for the unlocked object.
    expect(
      container.querySelectorAll(
        '[data-konva="Rect"][data-fill="rgba(255,255,255,0.001)"]'
      )
    ).toHaveLength(8);
    expect(container.querySelectorAll('[data-konva="Circle"]')).toHaveLength(2);
  });

  it("sizes the transform overlay from movable objects in a mixed selection", () => {
    const engine = createTestEngine();
    act(() => {
      expect(engine.selectObjects(["shape-1", "locked-shape"]).ok).toBe(true);
    });

    const { container } = render(<EditorCanvas engine={engine} />);

    // The overlay frame is the only blue Rect that carries a rotation prop.
    const overlayBox = container.querySelector(
      '[data-konva="Rect"][data-stroke="#2563eb"][data-rotation="0"]'
    );
    expect(overlayBox).not.toBeNull();
    expect(overlayBox?.getAttribute("data-width")).toBe("80");
    expect(overlayBox?.getAttribute("data-height")).toBe("80");
  });

  it("hides transform handles when the whole selection is locked", () => {
    const engine = createTestEngine();
    act(() => {
      expect(engine.selectObjects(["locked-shape"]).ok).toBe(true);
    });

    const { container } = render(<EditorCanvas engine={engine} />);

    expect(
      container.querySelectorAll(
        '[data-konva="Rect"][data-fill="rgba(255,255,255,0.001)"]'
      )
    ).toHaveLength(0);
    expect(container.querySelectorAll('[data-konva="Circle"]')).toHaveLength(0);
  });

  it("re-fits after switching the active view", () => {
    const engine = createTestEngine();
    render(<EditorCanvas engine={engine} paddingPx={16} />);

    act(() => {
      engine.setActiveView("back");
    });

    const viewport = engine.getViewport();
    expect(viewport.zoom).toBe(1);
    expect(engine.getActiveViewId()).toBe("back");
  });

  it("re-fits after a parent-container resize while the viewport is still auto-fitted", () => {
    const engine = createTestEngine();
    render(<EditorCanvas engine={engine} paddingPx={16} />);

    expect(engine.getViewport().widthPx).toBe(800);
    expect(engine.getViewport().heightPx).toBe(600);

    resizeStage(600, 800);

    const viewport = engine.getViewport();
    const fitScale = Math.min((600 - 32) / 300, (800 - 32) / 400);

    expect(viewport.widthPx).toBe(600);
    expect(viewport.heightPx).toBe(800);
    expect(viewport.zoom).toBe(1);
    expect(viewport.panX).toBeCloseTo((600 - 300 * fitScale) / 2);
    expect(viewport.panY).toBeCloseTo((800 - 400 * fitScale) / 2);
  });

  it("re-fits when a parent ResizeObserver reports a new container size", () => {
    vi.stubGlobal("ResizeObserver", MockResizeObserver);
    MockResizeObserver.instances.length = 0;

    const engine = createTestEngine();
    render(<EditorCanvas engine={engine} paddingPx={16} />);

    expect(engine.getViewport().widthPx).toBe(800);

    const observer = MockResizeObserver.instances.at(-1);
    expect(observer).toBeDefined();

    act(() => {
      stageWidth = 500;
      stageHeight = 900;
      observer?.trigger();
    });

    const viewport = engine.getViewport();
    const fitScale = Math.min((500 - 32) / 300, (900 - 32) / 400);

    expect(viewport.widthPx).toBe(500);
    expect(viewport.heightPx).toBe(900);
    expect(viewport.zoom).toBe(1);
    expect(viewport.panX).toBeCloseTo((500 - 300 * fitScale) / 2);
    expect(viewport.panY).toBeCloseTo((900 - 400 * fitScale) / 2);
  });

  it("preserves a user-panned viewport across a parent-container resize", () => {
    const engine = createTestEngine();
    render(<EditorCanvas engine={engine} paddingPx={16} />);

    const fitted = engine.getViewport();
    act(() => {
      engine.setViewport({
        panX: fitted.panX + 40,
        panY: fitted.panY - 25
      });
    });

    resizeStage(600, 800);

    const viewport = engine.getViewport();
    expect(viewport.widthPx).toBe(600);
    expect(viewport.heightPx).toBe(800);
    expect(viewport.panX).toBeCloseTo(fitted.panX + 40);
    expect(viewport.panY).toBeCloseTo(fitted.panY - 25);
  });

  it("keeps the canvas usable after a narrow mobile resize and orientation change", () => {
    const engine = createTestEngine();
    const { container } = render(<EditorCanvas engine={engine} paddingPx={16} />);

    // Portrait phone width.
    resizeStage(360, 720);
    let stage = container.querySelector('[data-konva="Stage"]');
    expect(stage?.getAttribute("data-width")).toBe("360");
    expect(stage?.getAttribute("data-height")).toBe("720");
    expect(engine.getViewport().widthPx).toBe(360);
    expect(engine.getViewport().heightPx).toBe(720);
    expect(screen.getByText("Hello")).toBeTruthy();

    // Orientation change to landscape phone.
    resizeStage(720, 360);
    stage = container.querySelector('[data-konva="Stage"]');
    expect(stage?.getAttribute("data-width")).toBe("720");
    expect(stage?.getAttribute("data-height")).toBe("360");
    expect(engine.getViewport().widthPx).toBe(720);
    expect(engine.getViewport().heightPx).toBe(360);
    expect(screen.getByText("Hello")).toBeTruthy();
    expect(engine.isDisposed()).toBe(false);
  });

  it("never stores Konva nodes or viewport state in the serialized document", () => {
    const engine = createTestEngine();
    render(<EditorCanvas engine={engine} />);

    act(() => {
      engine.setViewport({ zoom: 2, panX: 50, panY: -20 });
      engine.selectObjects(["text-1"]);
    });

    const serialized = JSON.parse(engine.serializeDocument()) as Record<
      string,
      unknown
    >;
    const forbiddenKeys = [
      "attrs",
      "stage",
      "konva",
      "node",
      "viewport",
      "zoom",
      "panX",
      "panY",
      "selectedObjectIds",
      "activeViewId"
    ];

    for (const key of forbiddenKeys) {
      expect(Object.hasOwn(serialized, key)).toBe(false);
    }
    expect(JSON.stringify(serialized)).not.toContain("__konva");
  });

  it("resolves each image asset URL once across viewport re-renders", () => {
    const engine = createTestEngine();
    const resolveAssetUrl = vi.fn(() => undefined);

    render(
      <EditorCanvas engine={engine} resolveAssetUrl={resolveAssetUrl} />
    );

    expect(resolveAssetUrl).toHaveBeenCalledTimes(1);

    act(() => {
      engine.setViewport({ zoom: 1.5 });
    });

    expect(resolveAssetUrl).toHaveBeenCalledTimes(1);
  });

  it("keeps the consumer engine alive through StrictMode lifecycle replay", () => {
    const engine = createTestEngine();
    const { unmount } = render(
      <StrictMode>
        <EditorCanvas engine={engine} />
      </StrictMode>
    );

    expect(engine.isDisposed()).toBe(false);

    act(() => {
      expect(engine.setActiveView("back").ok).toBe(true);
    });
    expect(engine.getActiveViewId()).toBe("back");

    unmount();
    expect(engine.isDisposed()).toBe(false);
  });

  it("exposes an accessible, focusable canvas with keyboard instructions", () => {
    const engine = createTestEngine();
    render(<EditorCanvas engine={engine} />);

    const canvas = screen.getByRole("application");
    expect(canvas.getAttribute("tabindex")).toBe("0");
    expect(canvas.getAttribute("aria-keyshortcuts")).toContain("ArrowRight");

    const describedBy = canvas.getAttribute("aria-describedby");
    expect(describedBy).toBeTruthy();
    expect(document.getElementById(describedBy ?? "")?.textContent).toContain(
      "Arrow keys"
    );
  });

  it("nudges the selection with arrow keys as one undoable command per press", () => {
    const engine = createTestEngine();
    act(() => {
      engine.selectObjects(["shape-1"]);
    });
    render(<EditorCanvas engine={engine} />);

    const canvas = screen.getByRole("application");
    fireEvent.keyDown(canvas, { key: "ArrowRight" });

    expect(engine.getDocument().views[0]?.objects[0]).toMatchObject({
      xMm: 21,
      yMm: 100
    });
    expect(engine.getHistoryState().undoCount).toBe(1);

    fireEvent.keyDown(canvas, { key: "ArrowDown", shiftKey: true });

    expect(engine.getDocument().views[0]?.objects[0]).toMatchObject({
      xMm: 21,
      yMm: 110
    });
    expect(engine.getHistoryState().undoCount).toBe(2);
  });

  it("does not nudge locked objects or an empty selection", () => {
    const engine = createTestEngine();
    act(() => {
      engine.selectObjects(["locked-shape"]);
    });
    render(<EditorCanvas engine={engine} />);

    const canvas = screen.getByRole("application");
    fireEvent.keyDown(canvas, { key: "ArrowRight" });

    expect(engine.getHistoryState().undoCount).toBe(0);

    act(() => {
      engine.clearSelection();
    });
    fireEvent.keyDown(canvas, { key: "ArrowRight" });

    expect(engine.getHistoryState().undoCount).toBe(0);
  });

  it("unsubscribes from the engine when unmounted", () => {
    const engine = createTestEngine();
    const unsubscribeSpy = vi.fn();
    const originalSubscribe = engine.subscribe.bind(engine);

    vi.spyOn(engine, "subscribe").mockImplementation((listener) => {
      const unsubscribe = originalSubscribe(listener);

      return () => {
        unsubscribeSpy();
        unsubscribe();
      };
    });

    const { unmount } = render(<EditorCanvas engine={engine} />);
    expect(unsubscribeSpy).not.toHaveBeenCalled();

    unmount();
    expect(unsubscribeSpy).toHaveBeenCalled();
  });
});
