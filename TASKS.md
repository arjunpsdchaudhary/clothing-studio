# Task Ledger

This file tracks implementation work.

## Milestone 0 — Repository foundation

- [x] Inspect development environment.
- [x] Agree on pnpm workspace direction.
- [x] Establish initial directory structure.
- [ ] Create and verify repository documentation.
- [ ] Verify workspace configuration.
- [ ] Review architecture and decisions.
- [ ] Commit the initial foundation.

## Milestone 1 — design-types

- [x] Define canonical DesignDocument.
- [x] Define document versioning.
- [x] Define product configuration.
- [x] Define clothing views.
- [x] Define design object types.
- [x] Define asset references.
- [x] Define print-area constraints.
- [x] Define cross-reference validation.
- [x] Define migration boundaries.
- [x] Add schema tests.
- [x] Verify package runs in the intended environment.

## Milestone 2 — canvas-core

- [x] Define EditorEngine interface.
- [x] Define immutable document state transitions.
- [x] Define serializable command interface.
- [x] Implement command execution.
- [x] Implement undo and redo foundations.
- [x] Add deterministic Node.js tests.
- [x] Verify zero DOM, React and Konva dependencies.

## Milestone 3 — rendering foundation

- [x] Establish editor-ui package.
- [x] Integrate React-Konva.
- [x] Define document-to-renderer mapping.
- [x] Define renderer-to-command interaction flow.
- [x] Keep viewport state separate.
- [x] Test synchronization and lifecycle behavior.
- [x] Add reusable editor root, canvas, and toolbar components.
- [x] Render print areas, safe zones, and supported object types.
- [x] Implement selection, single-command dragging, and locked objects.
- [x] Implement mouse/touch zoom and pan.
- [x] Add responsive layout and playground integration.
- [x] Verify typecheck, tests, builds, exports, and framework boundaries.

## Milestone 4 — basic editor

- [x] Canvas navigation.
- [x] Object selection.
- [x] Add and edit text.
- [ ] Add and manipulate images.
- [x] Move, resize and rotate.
- [ ] Layer management.
- [ ] Alignment and snapping.
- [ ] Keyboard shortcuts.
- [x] Undo and redo integration.

### Milestone 4A — transform interactions

- [x] Add atomic `batch_update_objects` geometry command.
- [x] Pure transformation geometry (pointer conversion, resize, rotation, multi-selection boxes, multi-object transforms).
- [x] Anchor-preserving rotated-object resizing.
- [x] Selection box, eight resize handles, and rotation handle.
- [x] Move, resize, and rotate through one engine command per gesture.
- [x] Multi-selection through modifier clicks and a Shift + drag marquee.
- [x] Multi-object move, resize, and rotation committed as one atomic batch.
- [x] Locked-object exclusion and fully-locked selections without handles.
- [x] Gesture cancellation on Escape, pointer cancel, second touch, and external document/view/viewport changes.
- [x] Middle-button pan no longer starts object dragging (R-013).
- [x] Pinch gestures beginning over an object cancel the object interaction (R-012, automated coverage).
- [x] Regression tests for handles, rotated resizing, pivots, multi-selection, locking, invalid transforms, atomic rollback, undo/redo, pointer cancellation, touch arbitration, and viewport conversion.
- [x] Correct independent-audit findings F-01 to F-06 and F-09 with regression tests.
- [x] Correct re-audit finding AUD-H1 (mixed locked/unlocked transform geometry) with exact-geometry regression tests.
- [x] Resolve Low findings L1 (floating-point no-op history), L2 (Shift-snapped rotation overlay), and L3 (`useTransformInteraction` snapshot dependencies) with regression tests.
- [x] Increase transform hit areas and toolbar controls to 44 px and add keyboard nudging with instructions (F-07 partial, F-08).
- [ ] Full screen-reader and focus accessibility for canvas objects and transform handles.
- [ ] Real-device touch verification.


### Milestone 4B.1 — text creation and editing

- [x] Add a pure text object factory with injectable ID generation and safe-zone placement.
- [x] Add an Add text toolbar action dispatching one `add_object` command.
- [x] Select a new text object only after a successful command.
- [x] Add a responsive text properties panel with draft, Apply, and Cancel behavior.
- [x] Guard Apply against a changed selection.
- [x] Support the unlock-only flow for locked text.
- [x] Add single-object deletion through `remove_object`.
- [x] Clip overflowing text to the fixed canonical box and document the policy.
- [x] Keep panel input focus from triggering canvas keyboard nudging.
- [x] Add factory, action, panel, layout, focus, and clipping tests.
- [x] Verify typecheck, tests, build, and package boundaries.

## Milestone 5 — clothing functionality

- [ ] Front and back views.
- [ ] Product templates.
- [ ] Print areas.
- [ ] Safe zones.
- [ ] Product-specific constraints.
- [ ] Clothing previews.
- [ ] Export.

## Milestone 6 — AI subsystem

- [ ] Define provider-independent interfaces.
- [ ] Define structured AI operations.
- [ ] Validate proposed operations.
- [ ] Implement preview and approval flow.
- [ ] Implement prompt-to-design.
- [ ] Implement text and quote assistance.
- [ ] Implement layout suggestions.
- [ ] Add image-generation adapter where appropriate.
- [ ] Test invalid and malicious AI output.

## Milestone 7 — library readiness

- [ ] Define stable public APIs.
- [ ] Establish package builds.
- [ ] Generate TypeScript declarations.
- [ ] Test consumer integration.
- [ ] Write installation documentation.
- [ ] Establish versioning and changelog policy.
- [ ] Prepare npm publishing workflow.

## Milestone 8 — e-commerce integration

- [ ] Define commerce application architecture.
- [ ] Product catalog and variants.
- [ ] Authentication.
- [ ] Design persistence integration.
- [ ] Cart and checkout.
- [ ] Payments.
- [ ] Orders and order history.
- [ ] Admin dashboard.

## Milestone 9 — production readiness

- [ ] Security review.
- [ ] Performance testing.
- [ ] Accessibility review.
- [ ] Mobile usability testing.
- [ ] Export fidelity testing.
- [ ] CI/CD.
- [ ] Deployment documentation.
- [ ] Operational monitoring.

---

## Working rules

- Work on one task at a time.
- Do not mark tasks complete before verification.
- Record important blockers.
- Update this file after each milestone.
