# Bug and Risk Ledger

This file tracks confirmed bugs and potential engineering risks.

`packages/design-types` and `packages/canvas-core` have been implemented and verified (`DESIGN_DOCUMENT_SCHEMA_VERSION = 1`, `migrateDesignDocument`, `validateDesignAgainstGarment`, `EditorEngine`); discovered correctness bugs have been resolved and covered by regression tests in `packages/design-types/tests/` and `packages/canvas-core/tests/`. `packages/editor-ui` implements the Milestone 3 rendering foundation and the Milestone 4A transform interactions, and is covered by subscription, coordinate, render-plan, object-rendering/selection, transform, drag, locked-object, viewport/gesture, view-switch, responsive-layout, and toolbar lifecycle tests. `apps/playground` consumes the editor through public package exports. A production-readiness audit of `editor-ui` confirmed and fixed B-007 (`useEditorSnapshot` missed engine updates dispatched between render and subscription) and B-008 (`useCanvasGestures` left the panning flag stuck when the engine changed mid-pan). The Milestone 4A work added the atomic `batch_update_objects` command and a pointer transform layer; it confirmed and fixed B-009 (rotated resize anchor drift) and resolved R-013 while mitigating R-012. A second independent audit reported F-01 through F-09; their correction status is recorded below, and B-010 was found while adding their regression tests. The risks below track remaining integration and usability concerns.

## Resolved bugs

| ID | Title | Affected files | Status |
|---|---|---|---|
| B-001 | Out-of-bounds objects skipped `outside_safe_zone` diagnostics and invalid templates were skipped when the document was invalid | `packages/design-types/src/schemas/design-validation.ts` | Resolved |
| B-002 | Visible shape `strokeWidthMm` was omitted from `getObjectBoundingBoxMm` and boundary/safe-zone validation | `packages/design-types/src/schemas/design-validation.ts` | Resolved |
| B-003 | `PrintAreaSchema` safe-zone margin checks lacked floating-point tolerance (`10.1 + 20.2 < 30.3` in IEEE-754) | `packages/design-types/src/schemas/garment.schema.ts` | Resolved |
| B-004 | Standalone `applyCommandToDocument` crashed with `TypeError` on malformed input documents instead of returning `invalid_document` | `packages/canvas-core/src/commands.ts` | Resolved |
| B-005 | `isObjectWithinRectMm`, `doBoundingBoxesIntersectMm`, and `isPointInObjectMm` lacked complete finiteness, positive-dimension, and negative-epsilon ellipse guards | `packages/canvas-core/src/geometry.ts` | Resolved |
| B-006 | `createViewportState` retained `undefined` optional keys, accepted non-plain objects, and `mmToScreenPx`/`screenPxToMm` allowed non-finite overflow | `packages/canvas-core/src/viewport.ts` | Resolved |
| B-007 | `useEditorSnapshot` could keep a stale snapshot when the engine changed between render and store subscription, losing updates dispatched in that window | `packages/editor-ui/src/engine/useEditorSnapshot.ts` | Resolved |
| B-008 | `useCanvasGestures` left the parent panning flag stuck (`isPanning === true`, "grabbing" cursor) when the engine prop changed during an active mouse pan because the effect cleanup removed window listeners but never reset the flag | `packages/editor-ui/src/renderer/useCanvasGestures.ts` | Resolved |
| B-009 | `resizeTransform` kept the opposite handle fixed only in the object's local frame; for rotated objects the anchor drifted in view space (up to ~3 mm) because rotation pivots on the object centre | `packages/editor-ui/src/interaction/objectTransforms.ts` | Resolved |
| B-010 | `TransformOverlay` rendered interactive resize handles for a locked selection when a caller passed `showHandles` without also setting it to `false` for locked objects | `packages/editor-ui/src/renderer/TransformOverlay.tsx` | Resolved |
| AUD-H1 | Mixed locked/unlocked selection derived handle positions, resize math, rotation pivot, and overlay from the combined selection box while transforming only the unlocked objects | `packages/editor-ui/src/interaction/useTransformInteraction.ts`, `packages/editor-ui/src/interaction/transformSession.ts`, `packages/editor-ui/src/renderer/EditorCanvas.tsx` | Resolved |
| L1 | Rotated single-object zero-movement resize produced ~1e-14 mm floating-point differences that an exact equality check treated as a real change, creating a phantom history entry | `packages/editor-ui/src/interaction/useTransformInteraction.ts`, `packages/editor-ui/src/interaction/transformSession.ts` | Resolved: zero-delta resize/rotation returns initial geometry verbatim; no-op comparison uses a justified 1e-9 mm/degree tolerance, far above trig round-trip noise and far below a 1 px real change |
| L2 | Shift-snapped rotation preview used the snapped delta while the rotation overlay used the unsnapped pointer delta, so the control frame diverged from the applied rotation | `packages/editor-ui/src/interaction/useTransformInteraction.ts` | Resolved: the overlay follows the applied (snapped) delta tracked separately from the raw unwrap delta; preview, overlay, and committed rotation agree |
| L3 | `beginTransform` and `beginMarquee` in `useTransformInteraction` omitted captured `snapshot.document` (and, for marquee, `snapshot.state.activeViewId`) from their dependency arrays, risking stale gesture baselines | `packages/editor-ui/src/interaction/useTransformInteraction.ts` | Resolved: complete dependency arrays; covered by tests that cancel on document/view change and then commit fresh-baseline gestures |

## Milestone 4A independent audit findings

The independent audit of Milestone 4A reported F-01 through F-09 (plus informational F-10 through F-15). Each functional finding was reproduced, corrected, and covered by a regression test where practical.

| ID | Finding | Resolution | Regression coverage |
|---|---|---|---|
| F-01 | Missed pointer release could leave a transform session active, and a later unrelated pointerup could commit it | Resolved: a pointer move with no pressed buttons cancels the gesture, and a new pointer press cancels the previous session | `useTransformInteraction.test.tsx` (release without pointerup, new pointer press, at-most-once commit) |
| F-02 | Valid sub-millimetre objects could not be resized or rotated | Resolved: existing dimensions above zero are valid; the 1 mm policy floor applies per dimension only up to the existing size | `objectTransforms.test.ts` (0.5 mm and 0.25 mm resize/rotate) |
| F-03 | Extreme multi-selection shrinking left some objects unscaled, breaking relative geometry | Resolved: one shared effective scale, floored by the largest per-object requirement | `objectTransforms.test.ts` (mixed 80 mm/300 mm selection at 0.01) |
| F-04 | Marquee selection could only add, never replace | Resolved: Shift + drag adds, Ctrl/Cmd + drag replaces; plain drag keeps panning | `useCanvasGestures.test.tsx`, `useTransformInteraction.test.tsx` |
| F-05 | Invisible objects were marquee-selectable and affected handles | Resolved: invisible objects are excluded from marquee candidates, transform sets, and selection boxes | `useTransformInteraction.test.tsx` |
| F-06 | Multi-selection rotation handle drifted from the session pivot | Resolved: during rotation the overlay renders a control frame fixed to the session pivot and rotated with the gesture | `useTransformInteraction.test.tsx` |
| F-07 | Transform handles lacked keyboard and screen-reader access and were small | Partially resolved: 44 px hit areas, focusable canvas, keyboard instructions, arrow-key nudging; full screen-reader/focus access remains open (R-015) | `TransformOverlay.test.tsx`, `EditorCanvas.test.tsx` |
| F-08 | Toolbar controls were below touch-target guidance | Resolved: toolbar controls are at least 44 × 44 px | `EditorToolbar.test.tsx` |
| F-09 | One-pixel jitter could create a history entry | Resolved: 3 screen-px movement threshold for move gestures, converted through the current scale; resize and rotation stay threshold-free | `useTransformInteraction.test.tsx` |

Informational findings F-10 (large public API surface), F-11 (publication metadata), F-12 (stroke not included in selection boxes), F-13 (no editor error boundary), F-14 (concurrent typecheck/build race) and F-15 (mocked Konva/device verification) remain recorded without being marked resolved.

## Risks to monitor

| ID | Risk | Severity | Status |
|---|---|---|---|
| R-001 | Core accidentally depends on browser or UI libraries | High | Open |
| R-002 | Saved documents contain non-serializable runtime objects | High | Open |
| R-003 | Renderer and engine state become inconsistent | High | Open |
| R-004 | Invalid cross-references enter saved documents | High | Open |
| R-005 | AI-generated operations bypass validation | High | Open |
| R-006 | Mobile interactions become unusable | Medium | Open |
| R-007 | Public package APIs become tightly coupled to playground | Medium | Open |
| R-008 | Export output differs from canvas preview | Medium | Open |
| R-009 | Consumer engine disposal during React StrictMode effect replay can leave a disposed engine mounted; `editor-ui` itself never disposes consumer engines and its subscription cleanup is covered by tests | Medium | Open |
| R-010 | Viewport is not automatically re-centred after a significant container resize | Low | Mitigated |
| R-011 | Storage-backed image assets render placeholders until a consumer resolver is supplied | Low | Open |
| R-012 | A two-finger pinch that starts over a draggable object can also initiate that object's Konva drag; requires manual device verification and gesture gating | Medium | Mitigated |
| R-013 | A middle-button pan that starts over an object can also start a Konva object drag because `Konva.dragButtons` defaults to `[0, 1]`; left-drag on empty canvas is the tested pan path | Low | Resolved |
| R-014 | Multi-object resize uses a uniform scale because the design contract cannot represent shear; rotated objects in a non-uniformly scaled selection are approximated | Low | Open |
| R-015 | Transform handles are Konva shapes without keyboard or screen-reader access; the canvas now supports focus, arrow-key nudging, and 44 px targets, but object/handle focus semantics and screen-reader canvas access remain | Medium | Mitigated |
| R-016 | Touch interactions are covered by synthetic jsdom events only; real-device pinch, pan, and drag behavior is unverified | Medium | Open |
| R-017 | Text overflow is not measured: canonical bounds use the object box and rendering clips to it, so content can be cut off until the user resizes the box | Low | Open |

## Finding categories

- Confirmed bug: Reproducible incorrect behavior.
- Potential risk: A design or implementation weakness that could
  cause a bug.
- Improvement: A non-critical opportunity to improve quality.

## Bug report template

```text
ID:
Title:
Category:
Severity:
Affected files:
Reproduction steps:
Expected behavior:
Actual behavior:
Root cause:
Proposed fix:
Verification:
Status:
```

Do not label an unverified concern as a confirmed bug.
