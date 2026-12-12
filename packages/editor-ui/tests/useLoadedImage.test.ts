// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { useLoadedImage } from "../src/renderer/useLoadedImage";

class FakeImage {
  static readonly instances: FakeImage[] = [];

  src = "";

  naturalWidth = 0;

  naturalHeight = 0;

  width = 0;

  height = 0;

  private readonly listeners = new Map<string, Set<EventListener>>();

  constructor() {
    FakeImage.instances.push(this);
  }

  addEventListener(type: string, listener: EventListener): void {
    const listeners = this.listeners.get(type) ?? new Set<EventListener>();
    listeners.add(listener);
    this.listeners.set(type, listeners);
  }

  removeEventListener(type: string, listener: EventListener): void {
    this.listeners.get(type)?.delete(listener);
  }

  hasListeners(type: string): boolean {
    return (this.listeners.get(type)?.size ?? 0) > 0;
  }

  emit(type: string): void {
    const listeners = [...(this.listeners.get(type) ?? [])];
    const event = new Event(type);

    for (const listener of listeners) {
      listener(event);
    }
  }
}

beforeEach(() => {
  FakeImage.instances.length = 0;
  vi.stubGlobal("Image", FakeImage);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("useLoadedImage", () => {
  it("stays idle and never creates an image for an undefined URL", () => {
    const { result } = renderHook(() => useLoadedImage(undefined));

    expect(result.current.status).toBe("idle");
    expect(result.current.image).toBeUndefined();
    expect(FakeImage.instances).toHaveLength(0);
  });

  it("reports loading and then exposes the loaded image element", () => {
    const { result } = renderHook(() =>
      useLoadedImage("https://example.com/logo.png")
    );
    const instance = FakeImage.instances[0];

    if (!instance) {
      throw new Error("Expected an image element to be created");
    }

    expect(instance.src).toBe("https://example.com/logo.png");
    expect(result.current.status).toBe("loading");
    expect(result.current.image).toBeUndefined();

    act(() => {
      instance.emit("load");
    });

    expect(result.current.status).toBe("loaded");
    expect(result.current.image).toBeDefined();
  });

  it("reports a failed load without keeping a stale image", () => {
    const { result } = renderHook(() =>
      useLoadedImage("https://example.com/missing.png")
    );
    const instance = FakeImage.instances[0];

    if (!instance) {
      throw new Error("Expected an image element to be created");
    }

    act(() => {
      instance.emit("error");
    });

    expect(result.current.status).toBe("error");
    expect(result.current.image).toBeUndefined();
  });

  it("ignores stale loads and removes listeners when the URL changes", () => {
    const { result, rerender, unmount } = renderHook(
      ({ url }: { readonly url: string | undefined }) => useLoadedImage(url),
      { initialProps: { url: "https://example.com/first.png" } }
    );
    const first = FakeImage.instances[0];

    if (!first) {
      throw new Error("Expected the first image element");
    }

    expect(first.hasListeners("load")).toBe(true);
    expect(first.hasListeners("error")).toBe(true);

    rerender({ url: "https://example.com/second.png" });
    const second = FakeImage.instances[1];

    if (!second) {
      throw new Error("Expected a second image element");
    }

    expect(first.hasListeners("load")).toBe(false);
    expect(first.hasListeners("error")).toBe(false);
    expect(second.hasListeners("load")).toBe(true);
    expect(result.current.status).toBe("loading");

    act(() => {
      first.emit("load");
    });

    expect(result.current.status).toBe("loading");

    unmount();

    expect(second.hasListeners("load")).toBe(false);
    expect(second.hasListeners("error")).toBe(false);
  });

  it("removes listeners when the URL becomes undefined", () => {
    const initialProps: { readonly url: string | undefined } = {
      url: "https://example.com/first.png"
    };
    const { rerender } = renderHook(
      (props: { readonly url: string | undefined }) =>
        useLoadedImage(props.url),
      { initialProps }
    );
    const first = FakeImage.instances[0];

    if (!first) {
      throw new Error("Expected an image element");
    }

    rerender({ url: undefined });

    expect(first.hasListeners("load")).toBe(false);
    expect(first.hasListeners("error")).toBe(false);
  });
});
