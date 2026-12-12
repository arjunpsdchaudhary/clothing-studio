import { describe, expect, it } from "vitest";
import { createViewportState } from "@clothing-studio/canvas-core";
import {
  clampCanvasZoom,
  computeFitLayout,
  computeFitPxPerMm,
  createCanvasTransform,
  getCanvasScale,
  mmToStagePx,
  screenPxToStageMm,
  stagePxToMm
} from "../src";

describe("canvas fit layout", () => {
  it("fits a view with padding and centres it in the stage", () => {
    const frame = { widthMm: 200, heightMm: 400 };
    const stage = { widthPx: 440, heightPx: 840 };

    expect(computeFitPxPerMm(frame, stage, 20)).toBe(2);

    expect(computeFitLayout(frame, stage, 20)).toEqual({
      pxPerMm: 2,
      zoom: 1,
      panX: 20,
      panY: 20
    });
  });

  it("supports a fixed base scale and rejects unmeasurable stages", () => {
    expect(
      computeFitLayout({ widthMm: 200, heightMm: 400 }, { widthPx: 440, heightPx: 840 }, 20, 1)
    ).toEqual({
      pxPerMm: 1,
      zoom: 1,
      panX: 120,
      panY: 220
    });

    expect(
      computeFitLayout({ widthMm: 200, heightMm: 400 }, { widthPx: 0, heightPx: 0 }, 20)
    ).toBeUndefined();
    expect(
      computeFitLayout({ widthMm: 0, heightMm: 400 }, { widthPx: 200, heightPx: 200 }, 20)
    ).toBeUndefined();
  });

  it("falls back to a usable scale for invalid frames", () => {
    expect(
      computeFitPxPerMm({ widthMm: Number.NaN, heightMm: 100 }, { widthPx: 200, heightPx: 200 }, 0)
    ).toBe(1);
    expect(
      computeFitPxPerMm({ widthMm: 100, heightMm: 100 }, { widthPx: 10, heightPx: 10 }, 20)
    ).toBe(1);
  });
});

describe("millimetre and stage coordinate conversion", () => {
  it("applies zoom and pan when converting to stage pixels and back", () => {
    const viewport = createViewportState({ zoom: 2, panX: 10, panY: 20 });
    const transform = createCanvasTransform(viewport, 3);

    expect(getCanvasScale(transform)).toBe(6);
    expect(mmToStagePx({ xMm: 10, yMm: 20 }, transform)).toEqual({
      xPx: 70,
      yPx: 140
    });

    const roundTrip = stagePxToMm({ xPx: 70, yPx: 140 }, transform);
    expect(roundTrip.xMm).toBeCloseTo(10);
    expect(roundTrip.yMm).toBeCloseTo(20);
  });

  it("keeps overlay lengths in constant screen pixels", () => {
    expect(screenPxToStageMm(2, 4)).toBe(0.5);
    expect(() => screenPxToStageMm(2, 0)).toThrow();
  });

  it("rejects an invalid base scale", () => {
    expect(() => createCanvasTransform(createViewportState(), 0)).toThrow();
    expect(() => createCanvasTransform(createViewportState(), Number.NaN)).toThrow();
  });
});

describe("canvas zoom clamping", () => {
  it("clamps to the supported zoom range and recovers from invalid input", () => {
    expect(clampCanvasZoom(0.01)).toBe(0.1);
    expect(clampCanvasZoom(100)).toBe(8);
    expect(clampCanvasZoom(2.5)).toBe(2.5);
    expect(clampCanvasZoom(Number.NaN)).toBe(1);
    expect(clampCanvasZoom(Number.POSITIVE_INFINITY)).toBe(8);
    expect(clampCanvasZoom(Number.NEGATIVE_INFINITY)).toBe(0.1);
  });
});
