# Architecture Decision Records

This file records important architectural decisions.

## D-001 — Use a pnpm workspace monorepo

Status: ACCEPTED

Decision:

Use a pnpm workspace to organize the editor packages and
development applications in one repository.

Reasoning:

- Shared development and testing.
- Easier integration between packages.
- A single place for architecture and engineering rules.
- Supports eventual independent package publishing.

Revisit if the repository becomes difficult to maintain.

## D-002 — Keep canvas-core framework-independent

Status: ACCEPTED

Decision:

`canvas-core` must run in plain Node.js without DOM, React,
React-Konva, Konva, Next.js, database or AI dependencies.

Reasoning:

- Deterministic testing.
- Reusability across different UI frameworks.
- Separation of editing behavior from rendering.
- Easier maintenance and independent integration.

This is a hard architectural constraint.

## D-003 — Use a canonical, versioned DesignDocument

Status: ACCEPTED

Decision:

Establish one canonical, serializable and validated design document.

Reasoning:

- Persistence must not depend on rendering objects.
- Designs need versioning and migration support.
- Multiple renderers and applications should consume the same contract.
- Validation must detect invalid references and constraints.

The exact schema remains to be designed.

## D-004 — Use Konva.js for canvas rendering

Status: ACCEPTED

Decision:

Use Konva.js with React-Konva for the initial interactive canvas renderer.

Reasoning:

- The project owner has already learned Konva.js.
- Konva provides an interactive canvas abstraction suitable for
  design objects and transformations.
- React-Konva integrates rendering with the React editor UI.

Hard constraints:

- `canvas-core` must remain independent of Konva, React and browser APIs.
- Konva nodes and Stage instances are runtime rendering objects only.
- The canonical DesignDocument is the source of truth.
- User interactions must update the document through engine commands.
- Rendering must be replaceable without rewriting the core.

Validation:

Test interaction synchronization, undo/redo, text behavior,
image handling, performance, export fidelity, accessibility
and mobile usability.

## D-005 — Keep AI optional and provider-independent

Status: ACCEPTED

Decision:

AI functionality must be implemented as a separate subsystem.

Reasoning:

- Consumers should be able to use the editor without AI.
- Providers may change.
- AI output must be validated.
- Provider credentials must not be exposed to browser code.

AI-generated operations must be applied through the EditorEngine.

## D-006 — Keep commerce independent

Status: ACCEPTED

Decision:

The e-commerce application consumes the editor through public
interfaces. The editor must not depend on commerce infrastructure.

Reasoning:

The editor should be usable by other developers and applications.

## D-007 — Do not split packages without a reason

Status: ACCEPTED

Decision:

Start with clear internal package boundaries. Publish separate
packages only when their independent value and maintenance costs
justify doing so.

Reasoning:

More packages introduce additional build, versioning, testing
and compatibility responsibilities.

## D-008 — Use mobile-first editor design

Status: ACCEPTED

Decision:

Design editor interactions and layouts for mobile from the beginning.

Reasoning:

A desktop interface that merely shrinks is not sufficient for
touch-based canvas editing.


## D-009 — Separate Three.js garment preview

Status: ACCEPTED

Decision:

Create a separate `garment-preview-3d` package using Three.js.

It applies designs from the canonical DesignDocument onto 3D
garment models for visual preview.

Reasoning:

- Customers should see an approximation of the printed garment.
- 3D rendering is separate from 2D design editing.
- The preview should be reusable by different commerce applications.
- The editor engine must remain independent of rendering frameworks.

Hard constraints:

- No Three.js dependency in canvas-core.
- Consume canonical design data.
- Keep Three.js runtime objects out of saved documents.
- Use explicit garment model and UV mapping metadata.
- Do not treat a 3D preview as a production-ready print export.

Validation:

Test garment mapping, print placement, front/back views, texture
resolution, visual fidelity and performance.

## D-010 — Commit transforms through one engine command per gesture

Status: ACCEPTED

Decision:

Object move, resize, and rotation gestures are handled by an editor-UI
pointer interaction layer. During a gesture, geometry is previewed in
React state only. On release, the final geometry is committed through
exactly one engine command: `update_object` for a single object and the
atomic `batch_update_objects` command for several.

Reasoning:

- The canonical `DesignDocument` stays the source of truth.
- One gesture produces exactly one undo entry.
- Atomic batches cannot leave partial geometry after a failure.
- Konva nodes remain temporary render objects; the interaction layer does
  not depend on Konva's internal drag-and-drop state.
- Cancellation (Escape, pointer cancel, a second touch, an external
  document/view/viewport change) discards the preview without touching
  the document or history.

Multi-selection is editor state in `EditorEngine`; no group object is
added to the document. Multi-object resize uses a uniform scale because
the design contract has no shear representation.

## D-011 — Marquee modifiers and background panning

Status: ACCEPTED (revised in Milestone 4A audit corrections)

Decision:

Plain left-drag on empty canvas pans. Shift + left-drag starts an
additive selection rectangle. Ctrl/Cmd + left-drag starts a replacement
selection rectangle. Middle-button drag pans from anywhere. Single-finger
touch on empty canvas pans; two-finger touch pinch-zooms.

Reasoning:

- Preserves the existing, tested left-drag pan behavior.
- Provides both replacement and additive rectangle selection without a
  tool-mode switcher.
- Shift-to-add matches conventional modifier selection; Ctrl/Cmd replaces.
- Keeps touch navigation unambiguous.

## D-012 — One shared scale floor for multi-object resizing

Status: ACCEPTED

Decision:

Multi-object resize computes one effective uniform scale for the whole
selection. The floor is the largest per-object requirement derived from
`min(policyMinimum, currentDimension)`, so no object is clamped
independently and no object is forced to grow by a shrink gesture.

Reasoning:

- Independent clamping broke relative sizes and positions.
- A shared scale preserves relative geometry exactly.
- Objects already below the 1 mm policy minimum remain transformable
  without jumping larger.

## D-013 — Rotation overlay follows the session pivot

Status: ACCEPTED

Decision:

During a rotation gesture, the overlay renders a control frame fixed to
the session's pivot and rotated by the accumulated gesture delta. It does
not recompute an axis-aligned box from rotated previews while the gesture
is active.

Reasoning:

- The pivot used for the transform is the session box centre.
- Recomputing the AABB mid-gesture moved the rotation handle away from
  that pivot (measured up to ~5 mm for a 45-degree multi-selection
  rotation).
- A rotating control frame keeps handles stable and matches the actual
  transform.

## D-014 — Keyboard access is a minimal path, not full canvas accessibility

Status: ACCEPTED (with follow-up)

Decision:

The canvas container is focusable and exposes arrow-key nudging (1 mm,
Shift 10 mm) plus a visually hidden instruction description. Transform
handles keep 44 px hit areas and toolbar controls are at least 44 px.

Full screen-reader access, focusable per-object controls, and a DOM
object list remain a dedicated accessibility follow-up. Canvas-drawn
handles cannot provide those semantics by themselves.

Reasoning:

- Low-risk improvements were possible without destabilizing the
  transform system.
- Claiming screen-reader accessibility from ARIA labels alone would be
  incorrect.

## D-015 — Optional object `name` shipped as DesignDocument schema version 2

Status: ACCEPTED (supersedes the earlier "additive within v1" decision)

Decision:

Add an optional `name` string (trimmed, 1–80 characters) to every design
object **and** bump `DESIGN_DOCUMENT_SCHEMA_VERSION` from 1 to 2, with an
explicit, deterministic `1 -> 2` migration step.

Reasoning:

- Object schemas use strict validation so that typos and unrecognised keys fail
  loudly instead of being silently dropped. Under that rule, adding a property
  to a version is not backward compatible: a reader pinned to version 1 rejects
  a document that contains `name`, even though the document declares version 1.
  Shipping it without a bump would have made the version number meaningless.
- A real version number makes the failure mode correct and recoverable: an old
  document is migrated forward on load rather than rejected, and a reader that
  only understands v1 can detect a v2 document instead of half-reading it.
- Persistence and a public npm release have not happened yet, so fixing the
  contract now is still cheap. After publication it would not be.

Migration (`DESIGN_DOCUMENT_MIGRATIONS`):

- The `1 -> 2` step changes exactly one key, `schemaVersion`. Nothing else is
  read, written, renamed or reordered.
- `name` is optional, so a v1 object is already a valid v2 object. The step
  never invents names; absent stays absent.
- A v1 document that already carried `name` (written by the interim build
  before this contract existed) keeps its value.
- The step is a pure function of its input: the input is not mutated, and
  migrating the same document twice yields identical output.

Guarantees:

- **Existing v1 documents keep loading.** `EditorEngine` runs
  `migrateDesignDocument` on its initial document, so a v1 payload is migrated
  to v2 rather than throwing `invalid_document`. Covered by
  `packages/canvas-core/tests/batchApply.test.ts`.
- **No field changes meaning.** Rotation, coordinates, references and validity
  rules are untouched by this bump.
- **Future versions must ship both**, a bump and a step. A version number
  without a migration is a breaking read, and the migrator enforces that every
  step is integer-valued, forward-only, unique per source version, and targets
  no version beyond the current one.

Test coverage: `packages/design-types/tests/object-name-compat.test.ts`
(version constants, v1 -> v2 migration determinism, payload preservation,
interim-name retention, strict-mode rejection of unknown keys),
`packages/design-types/tests/design-migration.test.ts` (migrator invariants and
failure modes), and the engine-level versioning tests in `canvas-core`.
