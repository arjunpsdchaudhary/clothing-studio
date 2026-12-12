# Playground

Development application for testing the editor as a consumer.

The playground must use public package interfaces. Core editor behavior belongs
in the packages, not in this application.

## Stack

- Vite + React 19.
- `@clothing-studio/editor-ui` `EditorRoot`.
- `@clothing-studio/canvas-core` `createEditorEngine`.
- `@clothing-studio/design-types` validated sample template and document.

## Run

The workspace packages are consumed through their built `dist` entry points, so
build them before starting the dev server:

```bash
pnpm -r build
pnpm --filter @clothing-studio/playground dev
```

Production build and type check:

```bash
pnpm --filter @clothing-studio/playground typecheck
pnpm --filter @clothing-studio/playground build
```

## What it demonstrates

- Creating an `EditorEngine` with a validated `DesignDocument` and
  `GarmentTemplate`.
- Rendering the reusable `EditorRoot` with a full-height responsive layout.
- Switching between front and back views.
- Selecting, dragging, zooming, and panning the sample design.
- Receiving engine command errors through `onCommandError`.
- Disposing the engine when the application unmounts.

The sample data lives only in the playground. It is not part of the reusable
editor packages.
