// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { act, cleanup, render } from "@testing-library/react";
import type { KonvaEventObject } from "konva/lib/Node";
import type { EditorEngine } from "@clothing-studio/canvas-core";
import type { DesignObject, ImageAsset } from "@clothing-studio/design-types";
import { getObjectNodeTransformMm } from "../src";
import {
  DesignObjectNode,
  type ObjectPointerEvent
} from "../src/renderer/DesignObjectNode";
import type { ObjectTransformMm } from "../src/interaction/objectTransforms";
import { createTestEngine } from "./fixtures";

type PointerHandler = (event: ObjectPointerEvent) => void;

interface MockKonvaProps {
  readonly children?: ReactNode;
  readonly text?: string;
  readonly width?: number;
  readonly clipWidth?: number;
  readonly clipHeight?: number;
  readonly onMouseDown?: PointerHandler;
  readonly onTouchStart?: PointerHandler;
}

const captured: {
  onMouseDown: PointerHandler | undefined;
  onTouchStart: PointerHandler | undefined;
} = {
  onMouseDown: undefined,
  onTouchStart: undefined
};

vi.mock("react-konva", async () => {
  const React = await import("react");

  const createMock = (name: string) => {
    const Component = React.forwardRef<HTMLDivElement, MockKonvaProps>(
      function MockNode(props, ref) {
        if (name === "Group" && props.onMouseDown) {
          captured.onMouseDown = props.onMouseDown;
          captured.onTouchStart = props.onTouchStart;
        }

        const content: ReactNode =
          name === "Text" && typeof props.text === "string"
            ? props.text
            : props.children;

        return React.createElement(
          "div",
          {
            ref,
            "data-konva": name,
            "data-width":
              typeof props.width === "number" ? props.width : undefined,
            "data-clip-width":
              typeof props.clipWidth === "number"
                ? String(props.clipWidth)
                : undefined,
            "data-clip-height":
              typeof props.clipHeight === "number"
                ? String(props.clipHeight)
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
    Group: createMock("Group"),
    Rect: createMock("Rect"),
    Text: createMock("Text"),
    Ellipse: createMock("Ellipse"),
    Image: createMock("Image")
  };
});

function findObject(engine: EditorEngine, objectId: string): DesignObject {
  const object = engine
    .getDocument()
    .views.flatMap((view) => view.objects)
    .find((candidate) => candidate.id === objectId);

  if (!object) {
    throw new Error(`Expected fixture object "${objectId}"`);
  }

  return object;
}

function pointerEvent(
  button = 0,
  touches: readonly { readonly clientX: number; readonly clientY: number }[] = []
): ObjectPointerEvent {
  return {
    evt: { button, clientX: 10, clientY: 20, touches, preventDefault: vi.fn() },
    target: {},
    cancelBubble: false
  } as unknown as ObjectPointerEvent;
}

function renderNode(
  engine: EditorEngine,
  object: DesignObject,
  options: {
    readonly previewTransform?: ObjectTransformMm;
    readonly onObjectPointerDown?: (
      event: ObjectPointerEvent,
      objectId: string
    ) => void;
  } = {}
) {
  return render(
    <DesignObjectNode
      engine={engine}
      object={object}
      node={getObjectNodeTransformMm(object)}
      selected={false}
      scalePxPerMm={1}
      assetsById={new Map<string, ImageAsset>()}
      previewTransform={options.previewTransform}
      onObjectPointerDown={options.onObjectPointerDown}
    />
  );
}

beforeEach(() => {
  captured.onMouseDown = undefined;
  captured.onTouchStart = undefined;
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("DesignObjectNode pointer forwarding", () => {
  it("forwards left-button and touch pointer downs with the object ID", () => {
    const engine = createTestEngine();
    const onObjectPointerDown = vi.fn();
    renderNode(engine, findObject(engine, "shape-1"), {
      onObjectPointerDown
    });

    act(() => {
      captured.onMouseDown?.(pointerEvent(0));
    });

    expect(onObjectPointerDown).toHaveBeenCalledTimes(1);
    expect(onObjectPointerDown.mock.calls[0]?.[1]).toBe("shape-1");

    act(() => {
      captured.onTouchStart?.(pointerEvent(0, [{ clientX: 5, clientY: 6 }]));
    });
    expect(onObjectPointerDown).toHaveBeenCalledTimes(2);
  });

  it("ignores the middle mouse button so the stage can pan instead", () => {
    const engine = createTestEngine();
    const onObjectPointerDown = vi.fn();
    renderNode(engine, findObject(engine, "shape-1"), {
      onObjectPointerDown
    });

    act(() => {
      captured.onMouseDown?.(pointerEvent(1));
    });

    expect(onObjectPointerDown).not.toHaveBeenCalled();
  });

  it("does not forward events after the engine is disposed", () => {
    const engine = createTestEngine();
    const onObjectPointerDown = vi.fn();
    renderNode(engine, findObject(engine, "shape-1"), {
      onObjectPointerDown
    });
    engine.dispose();

    act(() => {
      captured.onMouseDown?.(pointerEvent(0));
    });

    expect(onObjectPointerDown).not.toHaveBeenCalled();
  });

  it("renders preview geometry without touching the canonical object", () => {
    const engine = createTestEngine();
    const object = findObject(engine, "text-1");
    const preview: ObjectTransformMm = {
      objectId: object.id,
      printAreaId: object.printAreaId,
      xMm: 40,
      yMm: 50,
      widthMm: 120,
      heightMm: 30,
      rotationDegrees: 45
    };
    const { container } = renderNode(engine, object, {
      previewTransform: preview
    });

    expect(container.querySelector('[data-konva="Text"]')).not.toBeNull();
    expect(container.querySelector('[data-konva="Text"]')?.getAttribute("data-width")).toBe("120");

    const unchanged = findObject(engine, "text-1");
    expect(unchanged.widthMm).toBe(160);
    expect(unchanged.rotationDegrees).toBe(12);
  });

  it("clips text to its fixed canonical box", () => {
    const engine = createTestEngine();
    const object = findObject(engine, "text-1");
    const { container } = renderNode(engine, object);

    const clippingGroup = container.querySelector(
      '[data-konva="Group"][data-clip-width="160"]'
    );
    expect(clippingGroup).not.toBeNull();
    expect(clippingGroup?.getAttribute("data-clip-height")).toBe("40");
    expect(clippingGroup?.querySelector('[data-konva="Text"]')).not.toBeNull();
  });
});
