import { describe, expect, it } from "vitest";
import {
  DESIGN_DOCUMENT_MIGRATIONS,
  DESIGN_DOCUMENT_SCHEMA_VERSION,
  DesignDocumentSchema,
  SUPPORTED_DESIGN_DOCUMENT_SCHEMA_VERSIONS,
  createDesignDocumentMigrator,
  migrateDesignDocument,
  type DesignDocumentMigrationStep
} from "../src";

function makeValidDocument(overrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: DESIGN_DOCUMENT_SCHEMA_VERSION,
    id: "design-001",
    metadata: {
      name: "Classic Tee",
      createdAt: "2026-12-12T10:00:00.000Z",
      updatedAt: "2026-12-12T10:05:00.000Z"
    },
    garment: {
      templateId: "basic-tshirt",
      templateVersion: "1.0.0"
    },
    assets: [
      {
        id: "asset-1",
        type: "image",
        source: { kind: "storage", key: "designs/logo.png" },
        mimeType: "image/png",
        widthPx: 800,
        heightPx: 600
      }
    ],
    views: [
      {
        id: "front",
        objects: [
          {
            id: "obj-1",
            type: "image",
            printAreaId: "chest",
            assetId: "asset-1",
            xMm: 10,
            yMm: 15,
            widthMm: 100,
            heightMm: 75
          }
        ]
      }
    ],
    ...overrides
  };
}

function deepFreeze<T>(value: T): T {
  if (typeof value === "object" && value !== null) {
    Object.freeze(value);

    for (const child of Object.values(value)) {
      deepFreeze(child);
    }
  }

  return value;
}

describe("schema version constants", () => {
  it("exports the canonical version constant and aligns DesignDocumentSchema", () => {
    expect(DESIGN_DOCUMENT_SCHEMA_VERSION).toBe(2);
    // v1 stays readable because a migration exists for it.
    expect(SUPPORTED_DESIGN_DOCUMENT_SCHEMA_VERSIONS).toEqual([1, 2]);
    expect(DESIGN_DOCUMENT_MIGRATIONS.map((step) => [
      step.fromVersion,
      step.toVersion
    ])).toEqual([[1, 2]]);

    const valid = makeValidDocument();
    expect(DesignDocumentSchema.safeParse(valid).success).toBe(true);

    // The strict document schema only accepts the current version; older
    // versions are handled by the migrator, not by the schema itself.
    const legacyV1 = { ...makeValidDocument(), schemaVersion: 1 };
    expect(DesignDocumentSchema.safeParse(legacyV1).success).toBe(false);

    const unsupported = makeValidDocument({
      schemaVersion: DESIGN_DOCUMENT_SCHEMA_VERSION + 1
    });
    expect(DesignDocumentSchema.safeParse(unsupported).success).toBe(false);
  });
});

describe("migrateDesignDocument", () => {
  it("accepts a valid current-version document without migrating", () => {
    const input = makeValidDocument();
    const result = migrateDesignDocument(input);

    expect(result.success).toBe(true);
    if (!result.success) {
      throw new Error("Expected migration to succeed");
    }

    expect(result.status).toBe("current");
    expect(result.migrated).toBe(false);
    expect(result.fromVersion).toBe(2);
    expect(result.toVersion).toBe(2);
    expect(DesignDocumentSchema.safeParse(result.document).success).toBe(true);
    expect(result.document.views[0]?.objects[0]?.opacity).toBe(1);
    expect(result.document.views[0]?.objects[0]?.rotationDegrees).toBe(0);
  });

  it("rejects documents with missing schemaVersion", () => {
    const input = makeValidDocument();
    const { schemaVersion: _omitted, ...withoutVersion } = input;

    const missingResult = migrateDesignDocument(withoutVersion);
    expect(missingResult.success).toBe(false);
    if (missingResult.success) {
      throw new Error("Expected missing version failure");
    }
    expect(missingResult.status).toBe("missing_version");
    expect(missingResult.migrated).toBe(false);
    expect(missingResult.fromVersion).toBeUndefined();
    expect(missingResult.toVersion).toBe(2);
    expect(missingResult.errors[0]?.code).toBe("missing_version");
    expect(missingResult.errors[0]?.path).toEqual(["schemaVersion"]);

    const undefinedVersionResult = migrateDesignDocument(
      makeValidDocument({ schemaVersion: undefined })
    );
    expect(undefinedVersionResult.success).toBe(false);
    if (!undefinedVersionResult.success) {
      expect(undefinedVersionResult.status).toBe("missing_version");
    }
  });

  it("rejects unsupported future and undocumented legacy versions", () => {
    for (const version of [99, 0, -1]) {
      const result = migrateDesignDocument(
        makeValidDocument({ schemaVersion: version })
      );

      expect(result.success).toBe(false);
      if (result.success) {
        throw new Error(`Expected version ${version} to fail`);
      }

      expect(result.status).toBe("unsupported_version");
      expect(result.migrated).toBe(false);
      expect(result.fromVersion).toBe(version);
      expect(result.toVersion).toBe(2);
      expect(result.errors[0]?.code).toBe("unsupported_version");
      expect(result.errors[0]?.path).toEqual(["schemaVersion"]);
    }
  });

  it("rejects non-object and malformed non-integer schemaVersion inputs", () => {
    for (const malformed of [null, undefined, "design", 123, true, [], new Date()]) {
      const result = migrateDesignDocument(malformed);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.status).toBe("invalid_document");
        expect(result.fromVersion).toBeUndefined();
        expect(result.errors[0]?.code).toBe("invalid_document");
      }
    }

    for (const badVersion of ["1", null, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const result = migrateDesignDocument(
        makeValidDocument({ schemaVersion: badVersion })
      );

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.status).toBe("invalid_document");
        expect(result.fromVersion).toBeUndefined();
        expect(result.errors[0]?.path).toEqual(["schemaVersion"]);
      }
    }
  });

  it("rejects malformed current-version documents with schema diagnostics", () => {
    const malformedDocument = makeValidDocument({
      metadata: {
        name: "Invalid timestamps",
        createdAt: "2026-12-12T10:05:00.000Z",
        updatedAt: "2026-12-12T10:00:00.000Z"
      },
      extraField: "disallowed"
    });

    const result = migrateDesignDocument(malformedDocument);

    expect(result.success).toBe(false);
    if (result.success) {
      throw new Error("Expected malformed document to fail");
    }

    expect(result.status).toBe("invalid_document");
    expect(result.fromVersion).toBe(2);
    expect(result.toVersion).toBe(2);
    expect(result.errors.length).toBeGreaterThanOrEqual(2);
    expect(result.errors.every((issue) => issue.code === "invalid_document")).toBe(true);
  });

  it("does not mutate frozen input or share references with the returned document", () => {
    const original = deepFreeze(makeValidDocument());
    const result = migrateDesignDocument(original);

    expect(result.success).toBe(true);
    if (!result.success) {
      throw new Error("Expected migration to succeed");
    }

    result.document.metadata.name = "Mutated Copy";
    result.document.views[0]?.objects.push({
      id: "obj-2",
      type: "text",
      printAreaId: "chest",
      xMm: 0,
      yMm: 0,
      widthMm: 40,
      heightMm: 20,
      rotationDegrees: 0,
      opacity: 1,
      visible: true,
      locked: false,
      zIndex: 1,
      content: "New",
      fontFamily: "Arial",
      fontSizeMm: 8,
      color: "#000000",
      textAlign: "left",
      bold: false,
      italic: false
    });

    expect(original.metadata.name).toBe("Classic Tee");
    expect(original.views[0]?.objects).toHaveLength(1);
  });
});

describe("createDesignDocumentMigrator", () => {
  it("executes multi-step migrations sequentially, validates final output, and preserves input immutability", () => {
    const steps: DesignDocumentMigrationStep[] = [
      {
        fromVersion: -1,
        toVersion: 0,
        migrate(doc) {
          doc.schemaVersion = 0;
          doc.title = typeof doc.title === "string" ? doc.title : "Untitled";
          return doc;
        }
      },
      {
        fromVersion: 0,
        toVersion: 1,
        migrate(doc) {
          const title = typeof doc.title === "string" ? doc.title : "Untitled";
          const next = { ...doc };
          delete next.title;
          next.schemaVersion = 1;
          next.metadata = {
            name: title,
            createdAt: "2026-12-12T10:00:00.000Z",
            updatedAt: "2026-12-12T10:00:00.000Z"
          };
          return next;
        }
      },
      {
        // Mirrors the real v1 -> v2 step: version bump only.
        fromVersion: 1,
        toVersion: 2,
        migrate(doc) {
          return { ...doc, schemaVersion: 2 };
        }
      }
    ];

    const migrate = createDesignDocumentMigrator(steps);
    const legacyInput = deepFreeze({
      schemaVersion: -1,
      id: "legacy-1",
      title: "Migrated Shirt",
      garment: {
        templateId: "basic-tshirt",
        templateVersion: "1.0.0"
      },
      assets: [],
      views: [{ id: "front", objects: [] }]
    });

    const result = migrate(legacyInput);

    expect(result.success).toBe(true);
    if (!result.success) {
      throw new Error("Expected sequential migration to succeed");
    }

    expect(result.status).toBe("migrated");
    expect(result.migrated).toBe(true);
    expect(result.fromVersion).toBe(-1);
    expect(result.toVersion).toBe(2);
    expect(result.document.metadata.name).toBe("Migrated Shirt");
    expect(DesignDocumentSchema.safeParse(result.document).success).toBe(true);
    expect(legacyInput.schemaVersion).toBe(-1);
    expect(legacyInput.title).toBe("Migrated Shirt");
  });

  it("rejects migrations whose final output violates DesignDocumentSchema", () => {
    const migrate = createDesignDocumentMigrator([
      {
        fromVersion: 0,
        toVersion: 1,
        migrate(doc) {
          return {
            ...doc,
            schemaVersion: 1
          };
        }
      },
      {
        fromVersion: 1,
        toVersion: 2,
        migrate(doc) {
          return { ...doc, schemaVersion: 2 };
        }
      }
    ]);

    const result = migrate({
      schemaVersion: 0,
      id: "broken-legacy"
    });

    expect(result.success).toBe(false);
    if (result.success) {
      throw new Error("Expected invalid_document after incomplete migration");
    }

    expect(result.status).toBe("invalid_document");
    expect(result.fromVersion).toBe(0);
    expect(result.toVersion).toBe(2);
  });

  it("rejects broken chains, mismatched step target versions, and thrown step errors", () => {
    const brokenChain = createDesignDocumentMigrator([
      {
        fromVersion: -1,
        toVersion: 0,
        migrate: (doc) => ({ ...doc, schemaVersion: 0 })
      }
    ]);

    const chainResult = brokenChain({ schemaVersion: -1 });
    expect(chainResult.success).toBe(false);
    if (!chainResult.success) {
      expect(chainResult.status).toBe("unsupported_version");
      expect(chainResult.fromVersion).toBe(-1);
    }

    const wrongVersion = createDesignDocumentMigrator([
      {
        fromVersion: 0,
        toVersion: 1,
        migrate: (doc) => ({ ...doc, schemaVersion: 99 })
      }
    ]);

    const wrongVersionResult = wrongVersion({ schemaVersion: 0 });
    expect(wrongVersionResult.success).toBe(false);
    if (!wrongVersionResult.success) {
      expect(wrongVersionResult.status).toBe("invalid_document");
      expect(wrongVersionResult.errors[0]?.path).toEqual(["schemaVersion"]);
    }

    const throwingMigrator = createDesignDocumentMigrator([
      {
        fromVersion: 0,
        toVersion: 1,
        migrate() {
          throw new Error("Corrupted payload");
        }
      }
    ]);

    const throwResult = throwingMigrator({ schemaVersion: 0 });
    expect(throwResult.success).toBe(false);
    if (!throwResult.success) {
      expect(throwResult.status).toBe("invalid_document");
      expect(throwResult.errors[0]?.message).toBe("Corrupted payload");
    }
  });

  it("validates migration step registration invariants", () => {
    expect(() =>
      createDesignDocumentMigrator([
        { fromVersion: 1, toVersion: 1, migrate: (doc) => doc }
      ])
    ).toThrow();

    // Targets beyond the current schema version are rejected.
    expect(() =>
      createDesignDocumentMigrator([
        { fromVersion: 2, toVersion: 3, migrate: (doc) => doc }
      ])
    ).toThrow();

    expect(() =>
      createDesignDocumentMigrator([
        { fromVersion: 0.5, toVersion: 1, migrate: (doc) => doc }
      ])
    ).toThrow();

    expect(() =>
      createDesignDocumentMigrator([
        { fromVersion: 0, toVersion: 1, migrate: (doc) => doc },
        { fromVersion: 0, toVersion: 1, migrate: (doc) => doc }
      ])
    ).toThrow();
  });
});
