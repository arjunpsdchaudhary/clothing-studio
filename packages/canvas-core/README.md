# `@clothing-studio/canvas-core`

Framework-independent, deterministic editor engine for `@clothing-studio/design-types`.

## Responsibilities

- `EditorEngine` / `createEditorEngine` state management, validation, subscriptions, and disposal.
- Serializable `EditorCommand` union (`add_object`, `update_object`, `remove_object`, `move_object`, `resize_object`, `rotate_object`, `reorder_object`, `add_asset`, `remove_asset`, `add_view`, `remove_view`) and `applyCommandToDocument`.
- Snapshot-based undo/redo history (`EditorHistory`, `DEFAULT_HISTORY_LIMIT`).
- Pure millimetre geometry utilities (`geometry.ts`) reusing `@clothing-studio/design-types` bounding-box and tolerance conventions.
- Isolated runtime `ViewportState` and screen/millimetre coordinate conversions (`viewport.ts`).

## Hard Architectural Boundaries

- Runs in plain Node.js.
- Zero dependencies on DOM, browser APIs, React, Konva, React-Konva, Three.js, Next.js, databases, auth, commerce, or AI SDKs.
- Saved `DesignDocument` coordinates remain in millimetres and never include selection, history, or viewport state.
