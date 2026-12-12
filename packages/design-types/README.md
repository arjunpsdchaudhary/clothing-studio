# `@clothing-studio/design-types`

The canonical, versioned design document contract and validation boundary.

## Responsibilities

- Canonical `DesignDocument` schema and TypeScript types (`DESIGN_DOCUMENT_SCHEMA_VERSION = 1`).
- Versioned migration boundary (`migrateDesignDocument`, `createDesignDocumentMigrator`).
- `GarmentTemplate`, `GarmentView`, `PrintArea`, and normalized `UvMapping` schemas.
- Design object (`text`, `image`, `shape`) and `Asset` (`image`) schemas.
- Print-area, safe-zone, rotated bounding-box, and cross-reference validation (`validateDesignAgainstGarment`, `getObjectBoundingBoxMm`).

## Migration & Versioning Policy

- `DESIGN_DOCUMENT_SCHEMA_VERSION` is the single source of truth for the current document version (`1`).
- `migrateDesignDocument(input)` accepts `unknown` input, checks `schemaVersion` explicitly, and never mutates the caller's object graph.
- Current-version (`1`) documents are validated directly against `DesignDocumentSchema` (`status: "current"`, `migrated: false`).
- Missing versions (`status: "missing_version"`), unsupported future or undocumented versions (`status: "unsupported_version"`), and malformed documents (`status: "invalid_document"`) fail explicitly without guessing or discarding data.
- Version `1` is the initial canonical format, so `DESIGN_DOCUMENT_MIGRATIONS` contains no invented historical migrations.

This package must not contain UI, canvas rendering, 3D rendering, or browser dependencies.
