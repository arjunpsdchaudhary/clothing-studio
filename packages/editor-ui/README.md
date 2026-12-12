# `@clothing-studio/editor-ui`

Reusable React + Konva interface for the framework-independent
`@clothing-studio/canvas-core` editor engine.

## Responsibilities

- React editor shell, toolbar, and responsive canvas layout.
- React-Konva rendering of canonical `DesignDocument` objects.
- Print-area and safe-zone visualization.
- Selection, multi-selection, object move/resize/rotate, viewport zoom/pan, and view switching.
- Text creation through the toolbar and text property editing through a responsive panel.
- Translation of user interactions into validated `EditorEngine` commands.
- Subscription to engine snapshots without owning the engine lifecycle.

## Hard boundaries

- Konva nodes are temporary runtime objects and are never stored in the
  canonical design document.
- Saved design coordinates remain in millimetres.
- Viewport state stays in `canvas-core`'s `ViewportState`, separate from
  `DesignDocument`.
- This package does not depend on Next.js, commerce, authentication, a database,
  AI providers, or Three.js.
- The consumer owns and disposes every `EditorEngine` instance.

## Installation

The package currently uses workspace dependencies. A consuming application
must install the peer dependencies as well:

```bash
pnpm add @clothing-studio/editor-ui react react-dom konva react-konva
```

Peer dependencies:

- `react` / `react-dom` `^19.3.0`
- `konva` `^10.0.0`
- `react-konva` `^19.3.0`

No stylesheet import is required. Layout and control styles are inline, with
`className` / `style` hooks for application theming.

## Basic usage

```tsx
import { useEffect, useState } from "react";
import { createEditorEngine } from "@clothing-studio/canvas-core";
import { EditorRoot } from "@clothing-studio/editor-ui";
import type { DesignDocument, GarmentTemplate } from "@clothing-studio/design-types";

interface EditorProps {
  document: DesignDocument;
  garmentTemplate: GarmentTemplate;
}

export function Editor({ document, garmentTemplate }: EditorProps) {
  const [engine] = useState(() =>
    createEditorEngine(document, { garmentTemplate })
  );

  useEffect(() => {
    return () => {
      engine.dispose();
    };
  }, [engine]);

  return (
    <EditorRoot
      engine={engine}
      style={{ height: "100vh" }}
      onCommandError={(error) => {
        console.error(error.code, error.message);
      }}
    />
  );
}
```

The supplied garment template is required to render print areas and map object
coordinates into their garment view. Without one, the canvas falls back to an
object-derived view frame and renders all objects as unassigned.

> React StrictMode replays effect cleanup during development. If you dispose the
> engine in an effect, either recreate the engine on each effect setup or keep
> engine ownership outside the StrictMode-replayed component.

## Engine integration

`EditorRoot`, `EditorCanvas`, and `EditorToolbar` accept an existing
`EditorEngine`. They:

1. Read engine snapshots through `useEditorSnapshot`.
2. Subscribe to engine change events and unsubscribe on unmount or engine change.
3. Send selection, drag, view, zoom, pan, undo, and redo interactions back as
   engine calls.
4. Never dispose the engine or mutate the canonical document directly.

Selection, view, and viewport events retain the previous document reference so
renderer memoization stays stable while navigating. Commands, undo, and redo
produce a fresh document snapshot.

## Coordinate model

- `DesignObject.xMm` / `yMm` are print-area-local millimetres.
- `PrintArea.xMm` / `yMm` are relative to the garment view.
- Runtime zoom and pan live in `ViewportState`.
- `createCanvasTransform`, `mmToStagePx`, and `stagePxToMm` are the only
  millimetre/stage-pixel conversion boundary.
- `viewPointToObjectLocalMm` and `objectLocalToViewPointMm` convert between
  view-space millimetres and an object's unrotated local frame.
- Objects are positioned at their centre with a half-size Konva offset so the
  design contract's centre-based rotation matches Konva's origin-based rotation.

At zoom `1`, the renderer fits the active garment view into the measured stage
with the configured padding. Objects are positioned inside print-area groups, so
saved coordinates never include viewport transforms.

## Public API

Components:

- `EditorRoot` — toolbar + responsive canvas/panel shell.
- `EditorCanvas` — standalone interactive canvas; exposes `fitToView()` through
  an imperative ref.
- `EditorToolbar` — standalone controls for history, add text, zoom, fit, and views.
- `EditorWorkspace` — responsive canvas/panel layout.
- `TextPropertiesPanel` — draft/Apply/Cancel editor for one selected text object.
- `TransformOverlay` — selection box, eight resize handles, and rotation handle.

Hooks and engine integration:

- `useEditorSnapshot(engine)`.
- `addTextObject(engine, template, options?)`, `resolveActivePrintArea(engine, template)`,
  `createTextObject(options)`, `createDesignObjectId()`.
- `useTransformInteraction(...)` — transient move/resize/rotate/marquee gestures
  that commit exactly one engine command.
- `commitTransforms`, `createTransformSession`, `updateTransformSession`,
  `getSelectionBoxForTransforms`, `transformsById`.
- `commitObjectMove`, `canDragObject`, `nodeCenterToObjectPositionMm`.
- `switchEditorView`, `zoomEditorAt`, `zoomEditorBy`, `panEditorBy`,
  `getViewportCenterAnchor`.

Rendering and coordinate helpers (useful for custom renderers and tests):

- `createRenderPlan`, `getObjectNodeTransformMm`, `sortObjectPlans`,
  `getActiveGarmentView`.
- `getTextRenderProps`, `getShapeRenderGeometry`, `computeImageFitLayout`.
- `computeFitLayout`, `computeFitPxPerMm`, `createCanvasTransform`,
  `mmToStagePx`, `stagePxToMm`, `screenPxToStageMm`, `clampCanvasZoom`.
- `getObjectTransform`, `getObjectTransforms`, `translateTransform`,
  `translateTransforms`, `resizeTransform`, `rotateTransform`,
  `viewPointToObjectLocalMm`, `objectLocalToViewPointMm`.
- `getSelectionBoxMm`, `getSelectionBoxForTransform`, `getSelectionOffsets`,
  `getSelectionHandlePointMm`, `getRotationHandlePointMm`,
  `getOppositeHandle`, `getUniformScaleForHandle`,
  `scaleTransformsAboutPivot`, `rotateTransformsAboutPivot`,
  `getTransformBoundsMm`, `getTransformIdsInRect`, `getMarqueeRectMm`,
  `rectsIntersectMm`, `getRotationDeltaDegrees`, `unwrapRotationDelta`,
  `normalizeDegrees`, `toBatchOperations`.
- `resolveImageAssetUrl`, `findImageAsset`.

## Interaction behavior

- Click/tap an object to select it; click/tap empty canvas to clear selection.
- Shift/Ctrl/Cmd click toggles an object in the selection.
- Shift + left-drag on empty canvas draws an additive selection rectangle;
  Ctrl/Cmd + left-drag draws a replacement rectangle.
- Drag a selected object to move the whole selection. Movement is visual-only
  during the gesture and becomes one engine command on release, producing one
  undo entry. Moves shorter than 3 screen pixels are ignored.
- Eight resize handles and a rotation handle appear on the selection. Handles
  resize from the opposite anchor; rotation pivots on the selection centre and
  the overlay control frame follows that pivot.
- Multi-object transforms commit through one atomic `batch_update_objects`
  command. Multi-object resize is uniform (aspect-preserving) because the
  document schema cannot represent shear.
- Failed transforms (for example, a garment-validation failure) discard the
  preview and call `onCommandError`; the document and history stay unchanged.
- Escape, pointer cancellation, a lost pointer release, a new pointer press, a
  second touch, or an external document/view/viewport change cancels an
  in-progress transform without committing.
- Locked objects remain selectable but are excluded from move/resize/rotate.
  In a mixed selection, the transform box, handle positions, resize math, and
  rotation pivot use the unlocked objects only. A fully locked selection keeps
  its locked box and shows no interactive handles.
- Wheel zoom is anchored at the pointer. Toolbar zoom is anchored at the
  viewport centre.
- Drag empty canvas with the left or middle mouse button to pan.
- Touch: one finger on empty canvas pans; two fingers pinch-zoom and pan;
  one finger on an object moves it, and a second finger cancels that move.
- The canvas is focusable: arrow keys move the selection by 1 mm (Shift: 10 mm).
  Handle and toolbar targets are at least 44 px.
- The toolbar's Add text action creates one text object in the selected object's
  print area or the active view's first print area, dispatches one `add_object`
  command, and selects it only after success.
- Selecting exactly one text object opens the properties panel. Draft changes
  stay local until Apply (one `update_object` command); Cancel discards them.
  Apply refuses to run if the engine selection changed or the object is locked.
- Locked text is read-only and exposes an Unlock action that uses the
  unlock-only `update_object` patch. Delete uses one `remove_object` command.
- The properties panel sits beside the canvas in wide containers and stacks as a
  bounded bottom sheet in narrow ones, using the container width, not the window.
- Text is clipped to its canonical object box; the box is never resized
  automatically when content changes.
- View buttons switch the active garment view through the engine and re-fit the
  canvas.
- The toolbar wraps and scrolls horizontally on narrow screens; controls use
  touch-sized targets.

## Image assets

`image` objects resolve URL-backed assets automatically. Storage-backed assets
need an application resolver:

```tsx
<EditorRoot
  engine={engine}
  resolveAssetUrl={(asset) => myStorage.publicUrl(asset.source)}
/>
```

Unresolved image assets render a selectable placeholder.

## Testing

```bash
pnpm --filter @clothing-studio/editor-ui typecheck
pnpm --filter @clothing-studio/editor-ui test
pnpm --filter @clothing-studio/editor-ui build
```

The suite covers engine subscription/cleanup, coordinate conversion, render-plan
construction, text/shape/image mapping, text object creation and placement,
toolbar text creation, the text properties draft/apply/cancel and locking flows,
responsive workspace layout, panel/canvas focus separation, fixed-box text
clipping, transform geometry (all resize handles, rotated resizing, pivots,
marquee hit-testing), transform sessions and commits, multi-selection, gesture
arbitration and cancellation, locked objects, view switching, viewport updates,
and toolbar lifecycle.

## Known limitations (Milestone 4B.1)

- Text uses a fixed canonical box. Overflowing text is clipped, but precise
  text-fit measurement and an overflow warning are not implemented.
- No image editing flow, layer panel, alignment guides, snapping, or general
  keyboard shortcuts yet (arrow-key nudging and Escape are available).
- Text editing is panel-based; there is no inline canvas text editor.
- Fonts must already be available to the consuming page; there is no font asset
  type or font-loading pipeline.
- Multi-object resize uses a uniform scale; per-axis or sheared scaling is not
  representable in the current design contract.
- Auto-fit runs when a view first becomes measurable, when views change, and
  after a container resize while the viewport is still at the previous fitted
  position. A viewport the user has panned or zoomed is preserved across
  resizes; use the `Fit` control to re-centre.
- Storage-backed images require a consumer resolver.
- The renderer is browser-only; server-side rendering of the Konva canvas is not
  supported.
- Touch behavior is covered by jsdom tests with synthetic events; real-device
  touch verification is still pending.
- Pointer capture is not used. Window-level listeners handle pointer movement
  outside the canvas, a lost release cancels the gesture, `pointercancel`
  discards it, and `buttons === 0` on a move also cancels it.
- Transform handles are Konva shapes. The canvas is focusable and supports
  arrow-key nudging, but per-object focus semantics, screen-reader access to
  canvas content, and a DOM object list remain a dedicated accessibility
  follow-up.
- Canvas tests mock `react-konva`; there is no real-Konva integration test yet.
- A two-finger pinch that begins over a draggable object can also initiate that
  object's Konva drag. Keep pinch gestures on empty canvas until gesture gating
  is implemented.
- A middle-button drag that begins over an object can also start a Konva object
  drag because Konva's default drag buttons include the middle button. Panning
  with a left drag on empty canvas is the fully tested path.
