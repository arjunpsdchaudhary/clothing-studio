# Architecture

## 1. Product boundaries

This repository contains two independently maintainable products.

### Product A: Design Editor

A reusable clothing design editor intended to work in different
applications and eventually be published as npm packages.

### Product B: E-commerce Platform

An application that integrates the editor and provides commerce
functionality such as products, accounts, carts, payments and orders.

The editor must never depend on the commerce application.

## 2. Initial repository structure

```text
clothing-studio/
├── apps/
│   └── playground/
├── packages/
│   ├── design-types/
│   ├── canvas-core/
│   └── editor-ui/
├── docs/
│   ├── architecture/
│   └── decisions/
├── AGENTS.md
├── ARCHITECTURE.md
├── BUGS.md
├── DECISIONS.md
├── PROJECT_STATUS.md
├── README.md
├── TASKS.md
├── package.json
├── pnpm-workspace.yaml
└── tsconfig.base.json
```

These directories are initial boundaries. They do not mean that
every package must eventually become a separately published npm package.

## 3. Package responsibilities

### design-types

Owns the canonical design contract.

Responsibilities:

- DesignDocument types.
- Zod validation schemas.
- Design object types.
- Asset references.
- Product and print-area definitions.
- Document versioning.
- Migration boundaries.
- Cross-reference validation.

It must not contain UI or rendering logic.

### canvas-core

Owns deterministic editor behavior.

Responsibilities:

- EditorEngine.
- Serializable commands.
- Undo and redo history.
- Document operations.
- Object selection state where appropriate.
- Validation and business rules for editing.
- Framework-independent editor logic.

Hard boundary:

`canvas-core` must run in plain Node.js.

It must not depend on:

- DOM or browser APIs.
- React.
- React-Konva.
- Konva.
- Next.js.
- Database clients.
- Authentication.
- E-commerce.
- AI provider SDKs.

### editor-ui

Owns the interactive editor interface.

Responsibilities:

- React components.
- React-Konva integration.
- Canvas rendering.
- Toolbar and panels.
- Object manipulation interactions.
- Responsive layouts.
- Keyboard and pointer interaction.
- Translation of user interactions into engine commands.

This package may depend on React, Konva and browser APIs.

### playground

A development application used to test the editor as a consumer
would use it.

It must consume the editor through its intended public interfaces,
rather than becoming the place where core editor logic lives.

## 4. Dependency direction

Intended dependency direction:

```text
design-types
     ↑
canvas-core
     ↑
editor-ui
     ↑
playground
```

More precisely:

- `canvas-core` may depend on `design-types`.
- `editor-ui` may depend on `canvas-core` and `design-types`.
- `playground` may depend on the editor packages.
- `design-types` must not depend on the other packages.
- The commerce application will consume the editor, not be consumed
  by the editor.

## 5. Rendering strategy

Initial rendering technology: **Konva.js with React-Konva**.

Responsibilities:

- React-Konva integrates Konva rendering with the React editor UI.
- Konva handles interactive canvas rendering, shapes, layers and
  transformations.
- The renderer translates between the canonical design document
  and temporary Konva objects.
- User interactions are translated into engine commands.

Hard constraints:

- `canvas-core` must not import Konva, React-Konva, React or browser APIs.
- Konva nodes and Stage instances are temporary runtime objects.
- Never persist Konva nodes or Stage instances in a design document.
- The canonical design document remains the source of truth.
- Viewport state remains separate from saved design coordinates.
- The renderer must be replaceable without rewriting the core engine.

Areas requiring dedicated testing:

- Synchronization between engine state and Konva interactions.
- Undo and redo.
- Text rendering and typography.
- Image handling.
- Export fidelity.
- Performance.
- Accessibility.
- Mobile interactions.

## 3D garment preview

Initial rendering technology: Three.js.

A separate `garment-preview-3d` package will render designs on
3D clothing models.

Responsibilities:

- Load supported garment 3D models.
- Read garment material and UV mapping information.
- Map design artwork onto appropriate garment print areas.
- Support front and back garment views.
- Display a visual approximation of the printed result.
- Provide a reusable preview interface for consuming applications.

Hard constraints:

- This package must not become a dependency of `canvas-core`.
- It consumes the canonical DesignDocument contract.
- Three.js runtime objects must never be stored in DesignDocument.
- Garment model and UV mapping metadata must be explicit.
- 3D preview rendering must not modify the saved design.
- E-commerce may integrate this package independently of the editor UI.

Data flow:

```text
DesignDocument
     |
     v
Design artwork and print-area data
     |
     v
Garment model + UV mapping
     |
     v
Three.js materials and textures
     |
     v
Interactive 3D garment preview
```

The preview is a visualization, not the authoritative print-production
file. Production exports require separate resolution, dimensions,
color and manufacturing validation.

The exact model format, texture pipeline, UV conventions and
material strategy will be decided during implementation.

## 7. Canonical design document

The saved design document is the source of truth.

It must be:

- Serializable.
- Versioned.
- Validated.
- Independent of rendering-library objects.
- Suitable for persistence and migration.
- Usable by different applications.

The schema will define:

- Document identity and version.
- Product configuration.
- Clothing views.
- Design objects.
- Asset references.
- Print areas.
- Object relationships and references.
- Relevant constraints.

Cross-reference validation must detect invalid references, such as
objects referring to missing assets or views.

The exact schema will be designed in the design-types milestone.

## 7. Coordinate systems

Keep these concepts separate:

1. Saved design coordinates.
2. Product and print-area coordinates.
3. Runtime viewport coordinates.

Zoom, pan and screen dimensions must not silently change the saved
design geometry.

Coordinate conversion belongs at the rendering and interaction boundary.

## 8. Editor engine and commands

The EditorEngine is framework-independent.

Document changes should happen through explicit, serializable commands.

Commands must support:

- Validation.
- Deterministic execution.
- Undo and redo where applicable.
- Testing without a browser.
- Reliable state transitions.

The UI must not directly mutate the canonical document.

## 9. AI subsystem

AI is an optional subsystem, not a dependency of the core engine.

Planned capabilities:

- Prompt-to-design generation.
- Quote and slogan generation.
- Text editing.
- Layout and alignment improvements.
- Design editing through natural language.
- Image-generation provider integration where useful.

Planned flow:

```text
User prompt
    ↓
AI provider adapter
    ↓
Structured proposed operations
    ↓
Validation against design contract
    ↓
Preview and user approval
    ↓
EditorEngine commands
    ↓
Updated DesignDocument
```

AI must not directly mutate the document or Konva objects.

Provider credentials must remain server-side.

AI-generated output must be treated as untrusted input.

## 10. Mobile-first interface

The editor must be designed for mobile from the beginning.

This includes:

- Touch-friendly controls.
- Responsive toolbars and panels.
- Usable selection and transformation handles.
- Appropriate mobile canvas navigation.
- Device-specific interaction patterns.

The desktop interface must not simply be scaled down for mobile.

## 11. npm publishing strategy

The architecture should support eventual npm publishing.

Before publishing, establish:

- Stable public APIs.
- Package exports.
- ESM and TypeScript declarations.
- Peer dependencies where appropriate.
- Build and test pipelines.
- Versioning and changelog policy.
- Integration documentation.
- Compatibility and migration policy.

Do not split every internal directory into a published package
without a demonstrated need.

## 12. Testing strategy

- Unit tests for design-types and validation.
- Node-based tests for canvas-core.
- Command and history tests.
- Renderer integration tests.
- UI interaction tests.
- Mobile interaction tests.
- Export fidelity tests.
- AI validation and adapter tests.
- Consumer integration tests.

## 13. E-commerce integration

The commerce application will eventually handle:

- Authentication.
- Products and variants.
- Customer designs.
- Cart and checkout.
- Payments.
- Orders.
- Inventory.
- Administration.

It must use the editor through public interfaces.

The editor must not require a specific database, authentication
provider, storage provider or commerce backend.

## 14. Open decisions

Decisions still requiring investigation include:

- Exact public package boundaries.
- Design document coordinate units.
- Asset storage interface.
- Export architecture.
- AI provider and deployment strategy.
- Testing and build tooling.
- Product preview strategy.
