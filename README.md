# Clothing Studio

A production-oriented, reusable, AI-powered clothing design editor.

The project has two independent products:

1. **Design Editor** — a reusable editor library intended for integration
   into different applications and eventual npm publication.
2. **E-commerce Platform** — an application that consumes the editor
   without becoming a dependency of the editor itself.

## Main goals

- Build a reusable clothing design editor.
- Support editable text, images, graphics, layers and transformations.
- Support clothing-specific print areas, safe zones and product views.
- Provide undo/redo and reliable design persistence.
- Add AI-assisted design generation and editing.
- Support mobile-first responsive interfaces.
- Maintain independent package boundaries.
- Eventually publish stable packages to npm.

## Architecture

| Area | Responsibility |
|---|---|
| `design-types` | Canonical design document, schemas and shared types |
| `canvas-core` | Framework-independent editor engine and commands |
| `editor-ui` | React interface and Konva rendering integration |
| `playground` | Application used to develop and test the editor |

The editor engine must not depend on React, Konva, browser APIs,
Next.js, databases, authentication or commerce infrastructure.

## Technology direction

- TypeScript
- pnpm workspaces
- Zod for runtime validation
- React for the editor interface
- Konva.js and React-Konva for interactive canvas rendering
- AI provider adapters for optional AI functionality

These are architectural choices, not a claim that all dependencies
or functionality have already been implemented.

## Getting started

Install workspace dependencies:

```bash
pnpm install
```

Verify all packages and the playground:

```bash
pnpm -r typecheck
pnpm -r test
pnpm -r build
```

Run the playground (after building workspace packages):

```bash
pnpm -r build
pnpm --filter @clothing-studio/playground dev
```

Current implementation status:

- `design-types` and `canvas-core` are complete and tested.
- `editor-ui` provides the Milestone 3 React + Konva rendering foundation.
- `apps/playground` consumes the editor through public package exports.
- AI and 3D garment preview are not implemented yet.

See the package READMEs for integration guidance:

- [`design-types`](packages/design-types/README.md)
- [`canvas-core`](packages/canvas-core/README.md)
- [`editor-ui`](packages/editor-ui/README.md)

## Project documentation

- [Architecture](ARCHITECTURE.md)
- [Agent instructions](AGENTS.md)
- [Project status](PROJECT_STATUS.md)
- [Tasks](TASKS.md)
- [Bug and risk ledger](BUGS.md)
- [Architecture decisions](DECISIONS.md)

## Development principle

Build one coherent milestone at a time. Verify every meaningful
implementation before moving forward.
