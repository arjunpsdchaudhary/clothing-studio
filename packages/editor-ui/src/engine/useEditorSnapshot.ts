import { useCallback, useRef, useSyncExternalStore } from "react";
import type {
  EditorChangeEvent,
  EditorEngine,
  EditorSnapshot
} from "@clothing-studio/canvas-core";

interface SnapshotCache {
  readonly engine: EditorEngine;
  readonly snapshot: EditorSnapshot;
}

const DOCUMENT_STABLE_REASONS: ReadonlySet<EditorChangeEvent["reason"]> =
  new Set(["selection", "view", "viewport"]);

/**
 * Builds the next UI snapshot from an engine event.
 *
 * Selection, view and viewport changes do not modify the canonical document,
 * so the previous document and validation references are retained. This keeps
 * renderer memoization stable while the user pans, zooms, or selects objects.
 */
function eventToSnapshot(
  event: EditorChangeEvent,
  previous: EditorSnapshot
): EditorSnapshot {
  const documentStable = DOCUMENT_STABLE_REASONS.has(event.reason);

  return {
    document: documentStable ? previous.document : event.document,
    state: event.state,
    viewport: event.viewport,
    validation: documentStable ? previous.validation : event.validation
  };
}

/**
 * Subscribes a React component to an existing `EditorEngine`.
 *
 * The caller owns the engine lifecycle. This hook only unsubscribes from the
 * engine when the component unmounts or the engine prop changes; it never
 * disposes the engine.
 */
export function useEditorSnapshot(engine: EditorEngine): EditorSnapshot {
  const cacheRef = useRef<SnapshotCache | null>(null);

  const getSnapshot = useCallback((): EditorSnapshot => {
    const cached = cacheRef.current;

    if (cached && cached.engine === engine) {
      return cached.snapshot;
    }

    const snapshot = engine.getSnapshot();
    cacheRef.current = { engine, snapshot };
    return snapshot;
  }, [engine]);

  const subscribe = useCallback(
    (onStoreChange: () => void): (() => void) => {
      // Reconcile before subscribing. Engine changes that happen between the
      // render that produced the cached snapshot and this subscription are not
      // delivered as change events. React re-checks `getSnapshot` after
      // subscribing, so the cache must reflect the engine's current value.
      cacheRef.current = { engine, snapshot: engine.getSnapshot() };

      const unsubscribe = engine.subscribe((event) => {
        const cached = cacheRef.current;
        const previous =
          cached && cached.engine === engine
            ? cached.snapshot
            : engine.getSnapshot();

        cacheRef.current = {
          engine,
          snapshot: eventToSnapshot(event, previous)
        };
        onStoreChange();
      });

      return unsubscribe;
    },
    [engine]
  );

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
