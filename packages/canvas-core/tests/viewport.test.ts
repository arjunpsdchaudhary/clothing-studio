import { describe, expect, it } from "vitest";
import {
  DEFAULT_VIEWPORT_STATE,
  createViewportState,
  mmToScreenPx,
  panViewport,
  screenPxToMm,
  updateViewportState,
  zoomViewport
} from "../src";

describe("viewport state utilities", () => {
  it("creates, pans, and updates viewport state cleanly", () => {
    const initial = createViewportState();
    expect(initial).toEqual(DEFAULT_VIEWPORT_STATE);

    const panned = panViewport(initial, 40, -15);
    expect(panned).toEqual({ zoom: 1, panX: 40, panY: -15 });

    const resized = updateViewportState(panned, {
      widthPx: 1200,
      heightPx: 900
    });
    expect(resized).toEqual({
      zoom: 1,
      panX: 40,
      panY: -15,
      widthPx: 1200,
      heightPx: 900
    });
  });

  it("zooms around a screen anchor point without shifting the underlying mm point", () => {
    const viewport = createViewportState({ zoom: 1, panX: 100, panY: 50 });
    const anchor = { xPx: 300, yPx: 250 };
    const pxPerMm = 4;

    const mmBefore = screenPxToMm(anchor, viewport, pxPerMm);
    const zoomed = zoomViewport(viewport, 2.5, anchor);
    const mmAfter = screenPxToMm(anchor, zoomed, pxPerMm);

    expect(mmAfter.xMm).toBeCloseTo(mmBefore.xMm);
    expect(mmAfter.yMm).toBeCloseTo(mmBefore.yMm);

    const backToPx = mmToScreenPx(mmBefore, zoomed, pxPerMm);
    expect(backToPx.xPx).toBeCloseTo(anchor.xPx);
    expect(backToPx.yPx).toBeCloseTo(anchor.yPx);
  });

  it("rejects invalid zoom, pan, scale, or overflowing conversions and normalizes undefined optional dimensions", () => {
    const viewport = createViewportState();

    expect(() => createViewportState({ zoom: 0 })).toThrow();
    expect(() => createViewportState({ zoom: -1 })).toThrow();
    expect(() => createViewportState(null as unknown as Record<string, unknown>)).toThrow();
    expect(() => updateViewportState(viewport, null as unknown as Record<string, unknown>)).toThrow();
    expect(() => panViewport(viewport, Number.NaN, 0)).toThrow();
    expect(() => zoomViewport(viewport, Number.POSITIVE_INFINITY)).toThrow();
    expect(() => mmToScreenPx({ xMm: 10, yMm: 10 }, viewport, 0)).toThrow();
    expect(() => screenPxToMm({ xPx: 10, yPx: 10 }, viewport, -2)).toThrow();
    expect(() =>
      mmToScreenPx({ xMm: Number.MAX_VALUE, yMm: 0 }, createViewportState({ zoom: 2 }), 1)
    ).toThrow();
    expect(() =>
      screenPxToMm({ xPx: Number.MAX_VALUE, yPx: 0 }, createViewportState({ zoom: 0.5 }), 1)
    ).toThrow();

    const normalized = createViewportState({
      zoom: 2,
      widthPx: undefined,
      heightPx: undefined
    });
    expect(normalized).toEqual({ zoom: 2, panX: 0, panY: 0 });
    expect(Object.hasOwn(normalized, "widthPx")).toBe(false);
    expect(Object.hasOwn(normalized, "heightPx")).toBe(false);
  });
});
