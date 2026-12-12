// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { TransformOverlay } from "../src";

interface MockKonvaProps {
  readonly children?: ReactNode;
  readonly width?: number;
  readonly height?: number;
  readonly radius?: number;
  readonly x?: number;
  readonly y?: number;
  readonly fill?: string;
  readonly stroke?: string;
  readonly onMouseDown?: (event: unknown) => void;
  readonly onTouchStart?: (event: unknown) => void;
}

vi.mock("react-konva", async () => {
  const React = await import("react");

  const createMock = (name: string) => {
    const Component = React.forwardRef<HTMLDivElement, MockKonvaProps>(
      function MockNode(props, ref) {
        return React.createElement(
          "div",
          {
            ref,
            "data-konva": name,
            "data-width":
              typeof props.width === "number" ? props.width : undefined,
            "data-height":
              typeof props.height === "number" ? props.height : undefined,
            "data-radius":
              typeof props.radius === "number" ? props.radius : undefined,
            "data-x": typeof props.x === "number" ? props.x : undefined,
            "data-y": typeof props.y === "number" ? props.y : undefined,
            "data-fill": typeof props.fill === "string" ? props.fill : undefined,
            "data-stroke":
              typeof props.stroke === "string" ? props.stroke : undefined,
            onMouseDown: props.onMouseDown,
            onTouchStart: props.onTouchStart
          },
          props.children
        );
      }
    );

    Component.displayName = `MockKonva(${name})`;
    return Component;
  };

  return {
    Group: createMock("Group"),
    Rect: createMock("Rect"),
    Circle: createMock("Circle")
  };
});

afterEach(cleanup);

const box = {
  centerXMm: 100,
  centerYMm: 100,
  widthMm: 80,
  heightMm: 40,
  rotationDegrees: 0
};

const HIT_FILL = "rgba(255,255,255,0.001)";

describe("TransformOverlay", () => {
  it("renders eight 44px resize targets and a 44px rotation target", () => {
    const { container } = render(
      <TransformOverlay
        box={box}
        scalePxPerMm={1}
        showHandles
        locked={false}
      />
    );

    const hitTargets = container.querySelectorAll(
      `[data-konva="Rect"][data-fill="${HIT_FILL}"]`
    );
    expect(hitTargets).toHaveLength(8);
    for (const target of hitTargets) {
      expect(target.getAttribute("data-width")).toBe("44");
      expect(target.getAttribute("data-height")).toBe("44");
    }

    const rotationHit = container.querySelector(
      `[data-konva="Circle"][data-fill="${HIT_FILL}"]`
    );
    expect(rotationHit?.getAttribute("data-radius")).toBe("22");
  });

  it("positions handles on the box and reports the pressed handle", () => {
    const onResizeHandlePointerDown = vi.fn();
    const onRotateHandlePointerDown = vi.fn();
    const { container } = render(
      <TransformOverlay
        box={box}
        scalePxPerMm={1}
        showHandles
        locked={false}
        onResizeHandlePointerDown={onResizeHandlePointerDown}
        onRotateHandlePointerDown={onRotateHandlePointerDown}
      />
    );

    const handleGroups = container.querySelectorAll(
      '[data-konva="Group"][data-x]'
    );
    // RESIZE_HANDLES order: nw, n, ne, e, se, s, sw, w.
    expect(handleGroups[0]?.getAttribute("data-x")).toBe("60");
    expect(handleGroups[0]?.getAttribute("data-y")).toBe("80");

    const hitTargets = container.querySelectorAll(
      `[data-konva="Rect"][data-fill="${HIT_FILL}"]`
    );
    const seTarget = hitTargets[4];
    if (!seTarget) {
      throw new Error("Expected the SE handle");
    }
    fireEvent.mouseDown(seTarget);
    expect(onResizeHandlePointerDown).toHaveBeenCalledTimes(1);
    expect(onResizeHandlePointerDown.mock.calls[0]?.[0]).toBe("se");

    const rotationHit = container.querySelector(
      `[data-konva="Circle"][data-fill="${HIT_FILL}"]`
    );
    if (!rotationHit) {
      throw new Error("Expected the rotation handle");
    }
    fireEvent.mouseDown(rotationHit);
    expect(onRotateHandlePointerDown).toHaveBeenCalledTimes(1);
  });

  it("shows no interactive handles when locked or disabled", () => {
    const { container, rerender } = render(
      <TransformOverlay box={box} scalePxPerMm={1} showHandles locked />
    );

    expect(
      container.querySelectorAll(`[data-fill="${HIT_FILL}"]`)
    ).toHaveLength(0);

    rerender(
      <TransformOverlay box={box} scalePxPerMm={1} showHandles={false} locked={false} />
    );
    expect(
      container.querySelectorAll(`[data-fill="${HIT_FILL}"]`)
    ).toHaveLength(0);
  });
});
