import { useEffect, useState } from "react";

export type ImageLoadStatus = "idle" | "loading" | "loaded" | "error";

export interface LoadedImageState {
  readonly image: HTMLImageElement | undefined;
  readonly status: ImageLoadStatus;
}

/**
 * Loads an image URL in the browser for use by a Konva image node.
 * The effect is safe during server rendering because `Image` is only created
 * after mount, and stale loads are ignored on unmount or URL changes.
 */
export function useLoadedImage(url: string | undefined): LoadedImageState {
  const [state, setState] = useState<LoadedImageState>({
    image: undefined,
    status: "idle"
  });

  useEffect(() => {
    if (!url) {
      setState({ image: undefined, status: "idle" });
      return;
    }

    let cancelled = false;
    const element = new Image();

    const handleLoad = (): void => {
      if (!cancelled) {
        setState({ image: element, status: "loaded" });
      }
    };

    const handleError = (): void => {
      if (!cancelled) {
        setState({ image: undefined, status: "error" });
      }
    };

    element.addEventListener("load", handleLoad);
    element.addEventListener("error", handleError);
    setState({ image: undefined, status: "loading" });
    element.src = url;

    return () => {
      cancelled = true;
      element.removeEventListener("load", handleLoad);
      element.removeEventListener("error", handleError);
    };
  }, [url]);

  return state;
}
