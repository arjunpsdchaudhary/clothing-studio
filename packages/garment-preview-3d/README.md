
# garment-preview-3d

A reusable Three.js-based 3D clothing preview package.

Planned responsibilities:

- Load garment models.
- Apply design artwork to garment print areas.
- Handle UV mapping and materials.
- Render front and back garment views.
- Provide an integration interface for consuming applications.

This package consumes canonical design data.

It must not depend on canvas-core implementation details or modify
the saved DesignDocument.

The preview is visual only, not the authoritative production export.
