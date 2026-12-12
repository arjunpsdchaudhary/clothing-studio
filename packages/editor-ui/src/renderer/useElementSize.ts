import { useCallback, useEffect, useState } from "react";
import type { StageSizePx } from "./transform";

export interface ElementSizeResult {
  readonly setElement: (element: HTMLElement | null) => void;
  readonly size: StageSizePx;
}

function readElementSize(element: HTMLElement): StageSizePx {
  const rect = element.getBoundingClientRect();
  const widthPx = rect.width > 0 ? rect.width : element.clientWidth;
  const heightPx = rect.height > 0 ? rect.height : element.clientHeight;

  return {
    widthPx: Number.isFinite(widthPx) ? Math.max(0, widthPx) : 0,
    heightPx: Number.isFinite(heightPx) ? Math.max(0, heightPx) : 0
  };
}

/**
 * Tracks an element's content size using `ResizeObserver` when available and a
 * window resize listener as a fallback (including test and older environments).
 */
export function useElementSize(): ElementSizeResult {
  const [element, setElement] = useState<HTMLElement | null>(null);
  const [size, setSize] = useState<StageSizePx>({
    widthPx: 0,
    heightPx: 0
  });

  const setElementRef = useCallback((next: HTMLElement | null): void => {
    setElement(next);
  }, []);

  useEffect(() => {
    if (!element) {
      return;
    }

    const updateSize = (): void => {
      const next = readElementSize(element);
      setSize((previous) =>
        previous.widthPx === next.widthPx && previous.heightPx === next.heightPx
          ? previous
          : next
      );
    };

    updateSize();

    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(updateSize);
      observer.observe(element);
      return () => {
        observer.disconnect();
      };
    }

    window.addEventListener("resize", updateSize);
    return () => {
      window.removeEventListener("resize", updateSize);
    };
  }, [element]);

  return { setElement: setElementRef, size };
}
