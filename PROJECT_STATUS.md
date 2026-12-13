# Project Status

Last updated: 2026-12-13

## Current stage

<strong>Milestone 4B.1 baseline + editor shell redesign (engineering milestone 4C)</strong>

The production-quality editor shell is implemented on top of the 4B.1 baseline:
navigation rail, contextual resource panels (Design, Elements, Text, Uploads,
Library, plus honest planned panels for Draw and Templates), a print-area
artboard with millimetre rulers, a grouped inspector with a layers tab, and a
compact top toolbar. Responsive behaviour is container-driven: four columns on
desktop, rail + canvas with sheet panels on tablet, canvas-first with a bottom
bar on phones.

Two additive engine changes were required by the new UI, both covered by tests:

- `batch_apply_operations` — atomic multi-object edits (duplicate/delete/reorder
  several objects as one undoable step);
- `rename_document` and an optional `name` field on design objects — real,
  undoable renames instead of local-only labels.

DesignDocument schema version is now **2**. The optional object `name` shipped
with a real version bump plus a deterministic `1 -> 2` migration, so existing
v1 documents migrate forward on load instead of being rejected. Rationale and
guarantees are recorded in `DECISIONS.md` (D-015).

CI now exists (`.github/workflows/verify.yml`) and runs install, typecheck,
tests and build serially. Typecheck and tests resolve workspace packages from
source rather than built output, so both pass on a clean checkout.

The playground dev/preview servers enforce a host allowlist
(`.e2b.app` plus `PLAYGROUND_ALLOWED_HOSTS`) rather than accepting every host,
so Arena previews keep working without disabling host-header protection.

Rewind to the previous behaviour is a normal undo; no history or schema
architecture was rewritten. Persistence, uploads, export, freehand drawing and
templates remain deliberately unimplemented and are surfaced honestly in the UI.

### Previous stage: Milestone 4B.1 — text creation and editing complete

`@clothing-studio/editor-ui` now provides a tested text object factory with safe-zone placement and injectable IDs, an Add text toolbar action that dispatches one `add_object` command and selects only after success, a reusable responsive text properties panel (side panel on wide containers, bounded bottom sheet on narrow ones), an unlock-only flow for locked text, single-object delete through `remove_object`, and fixed-box text clipping. Text drafts stay local until Apply; Cancel discards them, and Apply refuses to run when the engine selection no longer matches the object the draft was opened for. No schema or engine command changes were required.

## Environment

- OS: Arch Linux.
- Editor: VS Code.
- Node.js: v26.11.1.
- pnpm: 12.14.0.
- Git: Installed.
- GitHub CLI: Installed and authenticated.
- Antigravity: Installed.
- OpenCode: Installed.

Tool availability does not imply that external AI quotas, free tiers
or commercial-use permissions have been verified.

## Architecture decisions already agreed

- Use a pnpm workspace monorepo.
- Keep the editor independent from commerce.
- Keep `canvas-core` framework-independent.
- Use a canonical, versioned DesignDocument.
- Use Konva.js with React-Konva for initial 2D canvas rendering.
- Use a separate Three.js package for 3D garment previews.
- Keep Konva runtime objects out of saved documents.
- Keep AI optional and provider-independent.
- Validate AI operations and apply them through engine commands.
- Build mobile-first.

See `DECISIONS.md` for details.

## Progress

| Area | Status |
|---|---|
| Environment inspection | Completed |
| Initial repository structure | Created |
| Workspace configuration | Created |
| Engineering instructions | Pending verification |
| Architecture documentation | Pending verification |
| Design-types | Completed |
| Canvas core | Completed (plus atomic geometry batches) |
| Editor UI | Completed through Milestone 4B.1 text editing |
| Playground consumer app | Completed (Milestone 3 foundation) |
| AI subsystem | Not started |
| E-commerce application | Not started |
| 3D garment preview | Not started |

## Current implementation

- `@clothing-studio/design-types` implements Zod schemas for `DesignDocument` (`DESIGN_DOCUMENT_SCHEMA_VERSION = 1`), `DesignObject` (`text`, `image`, `shape`), `Asset` (`image`), and `GarmentTemplate` (`GarmentView`, `PrintArea`, `UvMapping`), plus `migrateDesignDocument`, `createDesignDocumentMigrator`, `validateDesignAgainstGarment`, and `getObjectBoundingBoxMm`.
- `@clothing-studio/canvas-core` implements `EditorEngine`, `createEditorEngine`, `EditorCommandSchema` / `applyCommandToDocument`, snapshot undo/redo `EditorHistory`, pure millimetre geometry helpers, and isolated `ViewportState` utilities. It remains free of React, Konva, DOM, browser, database, AI, and commerce dependencies. Its `batch_update_objects` command applies several geometry operations atomically, rejects duplicate object IDs, reuses single-command validation for locking and geometry, and records one undo entry.
- `@clothing-studio/editor-ui` implements:
  - `EditorRoot`, `EditorCanvas`, and `EditorToolbar` React components.
  - `useEditorSnapshot` engine subscription with unmount/engine-change cleanup and pre-subscription reconciliation so lifecycle-window updates are not lost.
  - Pure render planning from `DesignDocument` + `GarmentTemplate` to print-area groups and object nodes.
  - Konva rendering for `text`, `image`, and `shape` objects, print-area boundaries, safe zones, and selection outlines.
  - Centre-based rotation mapping, rotated selection visualization, and constant-screen-weight overlays.
  - Drag-to-move via one validated `move_object` command on drag end, with pre-drag position restoration and `onCommandError` reporting on failure.
  - Locked-object handling (selectable, not draggable).
  - Mouse wheel zoom, toolbar zoom, background mouse pan, touch pan, and pinch zoom (with pointer/touch cancellation cleanup).
  - View switching through the engine with automatic re-fit.
  - Parent-container resize handling that re-fits an untouched viewport and preserves a user-panned or zoomed viewport; engine changes mid-pan reset the panning flag.
  - Responsive, touch-friendly toolbar and canvas layout with no required stylesheet.
  - Image asset URL resolution, load/error handling, listener cleanup, and a selectable placeholder for unresolved storage assets.
  - Pure transform geometry: pointer-to-local conversion, anchor-preserving resize for rotated objects, rotation deltas, oriented/AABB selection boxes, multi-object scaling and rotation about a pivot, and marquee hit-testing.
  - Transform overlay with an oriented selection box, eight resize handles, and a rotation handle.
  - Pointer interaction layer that previews move/resize/rotate/marquee gestures and commits one command on release (`update_object` for one object, atomic `batch_update_objects` for several).
  - Multi-selection via Shift/Ctrl/Cmd clicks and marquee selection (Shift adds, Ctrl/Cmd replaces).
  - Gesture arbitration: middle-button panning never drags objects, a second touch cancels object interaction, a lost pointer release or new pointer press cancels the session, and Escape/pointer cancel/external engine changes discard previews.
  - Sub-millimetre object transforms and a shared uniform scale floor for multi-object shrinking.
  - A 3 screen-pixel move threshold, independent of zoom, while resize and rotation remain threshold-free.
  - A rotation control frame that stays on the session pivot, plus 44 px transform hit areas and toolbar controls.
  - A focusable canvas with arrow-key nudging (1 mm, Shift 10 mm) and a hidden keyboard instruction description.
  - Text creation and editing: a pure `createTextObject` factory with injectable ID generation and safe-zone placement, an Add text toolbar action, a responsive `TextPropertiesPanel` with draft/Apply/Cancel semantics, unlock-only handling for locked text, single-object deletion, and clipping of overflowing text to the fixed canonical box.
- `apps/playground` is a minimal Vite React application that creates an engine, renders `EditorRoot`, reports command errors, and disposes the engine on unmount. It consumes workspace packages through their public entry points.
- Tests:
  - `design-types`: 49 tests.
  - `canvas-core`: 35 tests.
  - `editor-ui`: 213 tests.
  - Total: 297 tests across 30 test files.

## Verification

Executed successfully on 2026-12-12 (Milestone 4B.1 state), serially:

- `pnpm -r typecheck` — all 4 applicable workspace projects, 0 errors.
- `pnpm -r test` — 297 tests passing across 30 test files (`design-types` 49, `canvas-core` 35, `editor-ui` 213).
- `pnpm -r build` — ESM/CJS/DTS builds for all three packages plus a production Vite playground build. Vite emitted a non-fatal chunk-size warning and two non-fatal Rollup annotation notices from zod.
- `rg -n "\\bany\\b" packages/editor-ui/src apps/playground/src` — no matches.
- Precise `rg` audit of `packages/canvas-core/src` — no React, Konva, Three.js, Next.js, DOM, browser-global, database, or AI imports.
- `design-types` was not changed in this milestone; `DESIGN_DOCUMENT_SCHEMA_VERSION` remains `1`.
- New text tests cover factory validity, ID injection, safe-zone placement, invalid context, input immutability, one-command add/update/delete, selection guards, locked unlock flow, responsive panel layout, fixed-box clipping, and the canvas-nudging focus boundary.
- Touch behavior remains covered by synthetic jsdom events only; real-device touch verification is still pending.
- Concurrent typecheck/build execution can produce transient declaration errors while `design-types/dist` is rewritten; serial execution is required and passes.

## Known limitations

- Text editing uses a fixed canonical box. Overflow is clipped, not measured: the panel states the clipping policy, but it cannot yet warn precisely that specific content overflows.
- No image editing flow, layer panel, alignment guides, object snapping, or general keyboard shortcuts yet (arrow-key nudging and Escape are available).
- Text editing is panel-based; there is no inline canvas text editor.
- Font handling relies on fonts already available to the consumer's page; there is no font asset type or font loading.
- Multi-object resize is uniform (aspect-preserving); the design contract cannot represent shear.
- Auto-fit runs on first measurement, on view switch, and on parent-container resize while the viewport is still at the previously fitted position. A user-panned or zoomed viewport is preserved across resizes, so use `Fit` to re-centre.
- Storage-backed image assets require a consumer-provided resolver.
- Konva rendering is browser-only; no server-side canvas rendering.
- Consumer engine disposal must account for React StrictMode effect replay.
- Touch behavior is covered by synthetic jsdom events only; real-device verification remains pending.
- Transform handles are Konva shapes: they now have 44 px hit areas and arrow-key nudging exists on the focusable canvas, but per-object focus semantics, screen-reader canvas access, and a DOM object list remain a dedicated accessibility follow-up.
- No real-Konva integration test exists yet; canvas tests mock `react-konva`.

## Next milestone

**Milestone 4B.2 — image insertion and editing**

Add and manipulate images through a consumer-provided asset interface. Do not begin without approval.
