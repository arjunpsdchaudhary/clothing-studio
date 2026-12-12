// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest";
import type Konva from "konva";
import type { KonvaEventObject } from "konva/lib/Node";
import { act, cleanup, renderHook } from "@testing-library/react";
import { screenPxToMm } from "@clothing-studio/canvas-core";
import { useCanvasGestures } from "../src/renderer/useCanvasGestures";
import { createTestEngine } from "./fixtures";

afterEach(cleanup);

interface FakeStage {
  readonly getPointerPosition: () => { readonly x: number; readonly y: number } | null;
  readonly container: () => {
    readonly getBoundingClientRect: () => DOMRect;
  };
}

function createFakeStage(pointer: { readonly x: number; readonly y: number } | null = null): FakeStage {
  return {
    getPointerPosition: () => pointer,
    container: () => ({
      getBoundingClientRect: () => new DOMRect(0, 0, 800, 600)
    })
  };
}

function stageRefFor(stage: FakeStage): { current: Konva.Stage } {
  return { current: stage as unknown as Konva.Stage };
}

function wheelEvent(deltaY: number): KonvaEventObject<WheelEvent> {
  return {
    evt: { deltaY, preventDefault: vi.fn() },
    cancelBubble: false
  } as unknown as KonvaEventObject<WheelEvent>;
}

function mouseEvent(
  target: unknown,
  button: number,
  clientX: number,
  clientY: number
): KonvaEventObject<MouseEvent> {
  return {
    target,
    evt: { button, clientX, clientY, preventDefault: vi.fn() },
    cancelBubble: false
  } as unknown as KonvaEventObject<MouseEvent>;
}

interface FakeTouch {
  readonly clientX: number;
  readonly clientY: number;
}

function touchEvent(
  target: unknown,
  touches: readonly FakeTouch[]
): KonvaEventObject<TouchEvent> {
  return {
    target,
    evt: { touches, preventDefault: vi.fn() },
    cancelBubble: false
  } as unknown as KonvaEventObject<TouchEvent>;
}

function dispatchPointer(type: string, clientX: number, clientY: number): void {
  act(() => {
    window.dispatchEvent(new MouseEvent(type, { clientX, clientY }));
  });
}

describe("canvas wheel zoom", () => {
  it("zooms around the pointer without moving the underlying millimetre point", () => {
    const engine = createTestEngine();
    engine.setViewport({ zoom: 1, panX: 0, panY: 0 });
    const anchorPx = { xPx: 200, yPx: 150 };
    const before = screenPxToMm(anchorPx, engine.getViewport(), 1);
    const stage = createFakeStage({ x: anchorPx.xPx, y: anchorPx.yPx });

    const { result } = renderHook(() =>
      useCanvasGestures({ engine, stageRef: stageRefFor(stage) })
    );

    act(() => {
      result.current.onWheel(wheelEvent(-100));
    });

    const viewport = engine.getViewport();
    expect(viewport.zoom).toBeGreaterThan(1);
    const after = screenPxToMm(anchorPx, viewport, 1);
    expect(after.xMm).toBeCloseTo(before.xMm);
    expect(after.yMm).toBeCloseTo(before.yMm);
  });

  it("clamps zoom to the supported range and ignores invalid or disposed input", () => {
    const engine = createTestEngine();
    engine.setViewport({ zoom: 1, panX: 0, panY: 0 });
    const stage = createFakeStage({ x: 100, y: 100 });

    const { result } = renderHook(() =>
      useCanvasGestures({ engine, stageRef: stageRefFor(stage) })
    );

    act(() => {
      result.current.onWheel(wheelEvent(-100000));
    });
    expect(engine.getViewport().zoom).toBe(8);

    act(() => {
      result.current.onWheel(wheelEvent(100000));
    });
    expect(engine.getViewport().zoom).toBe(0.1);

    const zoomBefore = engine.getViewport().zoom;
    act(() => {
      result.current.onWheel(wheelEvent(0));
    });
    expect(engine.getViewport().zoom).toBe(zoomBefore);

    engine.dispose();
    act(() => {
      result.current.onWheel(wheelEvent(-100));
    });
    expect(engine.getViewport().zoom).toBe(zoomBefore);
  });
});

describe("mouse panning", () => {
  it("pans by pointer deltas on a background left-drag and stops on pointerup", () => {
    const engine = createTestEngine();
    const stage = createFakeStage();

    const { result } = renderHook(() =>
      useCanvasGestures({ engine, stageRef: stageRefFor(stage) })
    );

    act(() => {
      result.current.onMouseDown(mouseEvent(stage, 0, 100, 100));
    });

    dispatchPointer("pointermove", 140, 80);
    const panned = engine.getViewport();
    expect(panned.panX).toBe(40);
    expect(panned.panY).toBe(-20);

    act(() => {
      window.dispatchEvent(new MouseEvent("pointerup"));
    });
    dispatchPointer("pointermove", 200, 200);
    expect(engine.getViewport().panX).toBe(40);
    expect(engine.getViewport().panY).toBe(-20);
  });

  it("starts a middle-button pan even when the target is an object", () => {
    const engine = createTestEngine();
    const stage = createFakeStage();
    const objectTarget = { name: "object" };

    const { result } = renderHook(() =>
      useCanvasGestures({ engine, stageRef: stageRefFor(stage) })
    );

    act(() => {
      result.current.onMouseDown(mouseEvent(objectTarget, 1, 50, 50));
    });
    dispatchPointer("pointermove", 70, 65);
    expect(engine.getViewport().panX).toBe(20);
    expect(engine.getViewport().panY).toBe(15);

    act(() => {
      window.dispatchEvent(new MouseEvent("pointercancel"));
    });
    dispatchPointer("pointermove", 300, 300);
    expect(engine.getViewport().panX).toBe(20);
  });

  it("clears the panning flag when the engine changes mid-pan", () => {
    const firstEngine = createTestEngine();
    const secondEngine = createTestEngine();
    const stage = createFakeStage();
    const onPanningChange = vi.fn();

    const { result, rerender } = renderHook(
      ({ engine }: { engine: ReturnType<typeof createTestEngine> }) =>
        useCanvasGestures({
          engine,
          stageRef: stageRefFor(stage),
          onPanningChange
        }),
      { initialProps: { engine: firstEngine } }
    );

    act(() => {
      result.current.onMouseDown(mouseEvent(stage, 0, 50, 50));
    });
    expect(onPanningChange).toHaveBeenCalledWith(true);

    act(() => {
      rerender({ engine: secondEngine });
    });

    expect(onPanningChange).toHaveBeenCalledWith(false);
  });

  it("starts a marquee on shift + left background drag instead of panning", () => {
    const engine = createTestEngine();
    const stage = createFakeStage();
    const onBackgroundMarqueeStart = vi.fn();
    const onBackgroundPointerDown = vi.fn();

    const { result } = renderHook(() =>
      useCanvasGestures({
        engine,
        stageRef: stageRefFor(stage),
        onBackgroundPointerDown,
        onBackgroundMarqueeStart
      })
    );

    act(() => {
      const event = mouseEvent(stage, 0, 50, 50);
      (event.evt as MouseEvent & { shiftKey: boolean }).shiftKey = true;
      result.current.onMouseDown(event);
    });

    expect(onBackgroundMarqueeStart).toHaveBeenCalledTimes(1);
    expect(onBackgroundPointerDown).not.toHaveBeenCalled();

    dispatchPointer("pointermove", 90, 90);
    expect(engine.getViewport().panX).toBe(0);
    expect(engine.getViewport().panY).toBe(0);
  });

  it("starts a marquee on ctrl + left background drag", () => {
    const engine = createTestEngine();
    const stage = createFakeStage();
    const onBackgroundMarqueeStart = vi.fn();
    const onBackgroundPointerDown = vi.fn();

    const { result } = renderHook(() =>
      useCanvasGestures({
        engine,
        stageRef: stageRefFor(stage),
        onBackgroundPointerDown,
        onBackgroundMarqueeStart
      })
    );

    act(() => {
      const event = mouseEvent(stage, 0, 50, 50);
      (event.evt as MouseEvent & { ctrlKey: boolean }).ctrlKey = true;
      result.current.onMouseDown(event);
    });

    expect(onBackgroundMarqueeStart).toHaveBeenCalledTimes(1);
    expect(onBackgroundPointerDown).not.toHaveBeenCalled();

    dispatchPointer("pointermove", 90, 90);
    expect(engine.getViewport().panX).toBe(0);
    expect(engine.getViewport().panY).toBe(0);
  });

  it("does not clear selection when middle-button panning starts", () => {
    const engine = createTestEngine();
    const stage = createFakeStage();
    const onBackgroundPointerDown = vi.fn();

    const { result } = renderHook(() =>
      useCanvasGestures({
        engine,
        stageRef: stageRefFor(stage),
        onBackgroundPointerDown
      })
    );

    act(() => {
      result.current.onMouseDown(mouseEvent(stage, 1, 50, 50));
    });

    expect(onBackgroundPointerDown).not.toHaveBeenCalled();

    act(() => {
      window.dispatchEvent(new MouseEvent("pointerup"));
    });
  });

  it("does not pan on a left-drag that starts over an object, and cleans up on unmount", () => {
    const engine = createTestEngine();
    const stage = createFakeStage();
    const objectTarget = { name: "object" };
    const onBackgroundPointerDown = vi.fn();
    const onPanningChange = vi.fn();

    const { result, unmount } = renderHook(() =>
      useCanvasGestures({
        engine,
        stageRef: stageRefFor(stage),
        onBackgroundPointerDown,
        onPanningChange
      })
    );

    act(() => {
      result.current.onMouseDown(mouseEvent(objectTarget, 0, 50, 50));
    });
    dispatchPointer("pointermove", 90, 90);
    expect(engine.getViewport().panX).toBe(0);
    expect(onBackgroundPointerDown).not.toHaveBeenCalled();
    expect(onPanningChange).not.toHaveBeenCalled();

    act(() => {
      result.current.onMouseDown(mouseEvent(stage, 0, 10, 10));
    });
    expect(onBackgroundPointerDown).toHaveBeenCalledTimes(1);

    unmount();
    dispatchPointer("pointermove", 400, 400);
    expect(engine.getViewport().panX).toBe(0);
  });
});

describe("touch navigation", () => {
  it("pans with one finger and clears the gesture on touch cancel", () => {
    const engine = createTestEngine();
    const stage = createFakeStage();

    const { result } = renderHook(() =>
      useCanvasGestures({
        engine,
        stageRef: stageRefFor(stage),
        onBackgroundPointerDown: vi.fn()
      })
    );

    act(() => {
      result.current.onTouchStart(touchEvent(stage, [{ clientX: 100, clientY: 100 }]));
    });
    act(() => {
      result.current.onTouchMove(touchEvent(stage, [{ clientX: 130, clientY: 115 }]));
    });
    expect(engine.getViewport().panX).toBe(30);
    expect(engine.getViewport().panY).toBe(15);

    act(() => {
      result.current.onTouchCancel(touchEvent(stage, []));
    });
    act(() => {
      result.current.onTouchMove(touchEvent(stage, [{ clientX: 400, clientY: 400 }]));
    });
    expect(engine.getViewport().panX).toBe(30);
  });

  it("pinch-zooms around the touch midpoint with a clamped zoom", () => {
    const engine = createTestEngine();
    engine.setViewport({ zoom: 1, panX: 0, panY: 0 });
    const stage = createFakeStage();

    const { result } = renderHook(() =>
      useCanvasGestures({ engine, stageRef: stageRefFor(stage) })
    );

    const startMid = { xPx: 200, yPx: 150 };
    act(() => {
      result.current.onTouchStart(
        touchEvent(stage, [
          { clientX: 150, clientY: 150 },
          { clientX: 250, clientY: 150 }
        ])
      );
    });

    act(() => {
      result.current.onTouchMove(
        touchEvent(stage, [
          { clientX: 100, clientY: 150 },
          { clientX: 300, clientY: 150 }
        ])
      );
    });

    const viewport = engine.getViewport();
    expect(viewport.zoom).toBeCloseTo(2);
    const beforePinch = screenPxToMm(startMid, { zoom: 1, panX: 0, panY: 0 }, 1);
    const afterPinch = screenPxToMm(startMid, viewport, 1);
    expect(afterPinch.xMm).toBeCloseTo(beforePinch.xMm);
    expect(afterPinch.yMm).toBeCloseTo(beforePinch.yMm);

    act(() => {
      result.current.onTouchEnd(touchEvent(stage, []));
    });
  });

  it("keeps navigation out of the canonical document and undo history", () => {
    const engine = createTestEngine();
    const documentBefore = engine.getDocument();
    const historyBefore = engine.getHistoryState();
    const stage = createFakeStage({ x: 100, y: 100 });

    const { result } = renderHook(() =>
      useCanvasGestures({ engine, stageRef: stageRefFor(stage) })
    );

    act(() => {
      result.current.onWheel(wheelEvent(-200));
    });
    const panXAfterZoom = engine.getViewport().panX;
    act(() => {
      result.current.onMouseDown(mouseEvent(stage, 0, 50, 50));
    });
    dispatchPointer("pointermove", 80, 70);
    act(() => {
      window.dispatchEvent(new MouseEvent("pointerup"));
    });

    expect(engine.getViewport().zoom).toBeGreaterThan(1);
    expect(engine.getViewport().panX).toBeCloseTo(panXAfterZoom + 30);
    expect(engine.getDocument()).toEqual(documentBefore);
    expect(engine.getHistoryState()).toEqual(historyBefore);
  });
});
