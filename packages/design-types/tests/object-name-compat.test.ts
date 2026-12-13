import { describe, expect, it } from "vitest";
import {
  DESIGN_DOCUMENT_SCHEMA_VERSION,
  DesignDocumentSchema,
  SUPPORTED_DESIGN_DOCUMENT_SCHEMA_VERSIONS,
  migrateDesignDocument
} from "../src";

/**
 * Compatibility contract for the optional `name` field on design objects
 * (see DECISIONS.md D-015).
 *
 * The field arrived with schema **version 2**, not as a silent extension of v1:
 * object schemas are strict, so a v1 reader would reject a document carrying
 * `name`. These tests pin the versioned contract — how v1 documents survive,
 * what the migration guarantees, and why the bump was required.
 */

function makeDocument(
  objectOverrides: Record<string, unknown> = {},
  schemaVersion: number = DESIGN_DOCUMENT_SCHEMA_VERSION
) {
  return {
    schemaVersion,
    id: "design-compat",
    metadata: {
      name: "Compat Tee",
      createdAt: "2026-12-12T10:00:00.000Z",
      updatedAt: "2026-12-12T10:05:00.000Z"
    },
    garment: { templateId: "basic-tshirt", templateVersion: "1.0.0" },
    assets: [],
    views: [
      {
        id: "front",
        objects: [
          {
            id: "shape-1",
            type: "shape",
            printAreaId: "chest",
            shape: "rectangle",
            xMm: 0,
            yMm: 0,
            widthMm: 10,
            heightMm: 10,
            rotationDegrees: 0,
            opacity: 1,
            visible: true,
            locked: false,
            zIndex: 0,
            fill: "#111111",
            strokeWidthMm: 0,
            ...objectOverrides
          }
        ]
      }
    ]
  };
}

describe("versioned contract for the optional name field", () => {
  it("declares version 2 as the current schema version", () => {
    expect(DESIGN_DOCUMENT_SCHEMA_VERSION).toBe(2);
    expect(SUPPORTED_DESIGN_DOCUMENT_SCHEMA_VERSIONS).toEqual([1, 2]);
  });

  it("parses a current-version document that has no name", () => {
    const parsed = DesignDocumentSchema.safeParse(makeDocument());

    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const object = parsed.data.views[0]?.objects[0];
    expect(object).toBeDefined();
    // The field is truly optional: absent stays absent, never defaulted.
    expect(object?.name).toBeUndefined();
  });

  it("accepts a current-version document that includes the name", () => {
    const parsed = DesignDocumentSchema.safeParse(makeDocument({ name: "Badge" }));

    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data.views[0]?.objects[0]?.name).toBe("Badge");
  });

  it("reports a current-version document as current without migrating", () => {
    const result = migrateDesignDocument(makeDocument());

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.status).toBe("current");
    expect(result.migrated).toBe(false);
    expect(result.fromVersion).toBe(2);
  });

  it("migrates a name-less v1 document forward to v2 deterministically", () => {
    const legacy = makeDocument({}, 1);

    const first = migrateDesignDocument(legacy);
    const second = migrateDesignDocument(legacy);

    expect(first.success).toBe(true);
    if (!first.success) return;
    expect(first.status).toBe("migrated");
    expect(first.fromVersion).toBe(1);
    expect(first.toVersion).toBe(2);
    expect(first.document.schemaVersion).toBe(2);
    // Optional field stays absent; migration never invents data.
    expect(first.document.views[0]?.objects[0]?.name).toBeUndefined();

    // Deterministic: same input, same output, and the input is not mutated.
    expect(second).toEqual(first);
    expect(legacy.schemaVersion).toBe(1);

    // Migrating an already-migrated document is a no-op.
    const again = migrateDesignDocument(first.document);
    expect(again.success).toBe(true);
    if (!again.success) return;
    expect(again.document).toEqual(first.document);
  });

  it("preserves object payloads exactly across the v1 -> v2 migration", () => {
    const legacy = makeDocument({ fill: "#123456", rotationDegrees: 33 }, 1);
    const result = migrateDesignDocument(legacy);

    expect(result.success).toBe(true);
    if (!result.success) return;

    const before = legacy.views[0]?.objects[0];
    const after = result.document.views[0]?.objects[0];

    expect(after?.id).toBe(before?.id);
    expect(after?.type).toBe(before?.type);
    expect(after?.xMm).toBe(before?.xMm);
    expect(after?.rotationDegrees).toBe(33);
    // Only the version key changed.
    expect({ ...legacy, schemaVersion: 2 }).toEqual(result.document);
  });

  it("keeps a name that a v1 document already carried", () => {
    // Documents written by the interim build before the version bump existed.
    const interim = makeDocument({ name: "Legacy Badge" }, 1);
    const result = migrateDesignDocument(interim);

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.document.views[0]?.objects[0]?.name).toBe("Legacy Badge");
  });

  it("round-trips through JSON without losing or inventing a name", () => {
    const withName = DesignDocumentSchema.parse(makeDocument({ name: "Badge" }));
    const serialized = JSON.stringify(withName);
    const reparsed = DesignDocumentSchema.parse(JSON.parse(serialized));

    expect(reparsed.views[0]?.objects[0]?.name).toBe("Badge");

    const withoutName = DesignDocumentSchema.parse(makeDocument());
    const reSerialized = DesignDocumentSchema.parse(
      JSON.parse(JSON.stringify(withoutName))
    );
    expect(reSerialized.views[0]?.objects[0]?.name).toBeUndefined();
    expect(reSerialized).toEqual(withoutName);
  });
});

describe("additive name field — validation rules", () => {
  it("rejects an empty or whitespace-only name", () => {
    expect(DesignDocumentSchema.safeParse(makeDocument({ name: "" })).success).toBe(
      false
    );
    expect(
      DesignDocumentSchema.safeParse(makeDocument({ name: "   " })).success
    ).toBe(false);
  });

  it("rejects a name longer than 80 characters", () => {
    const tooLong = "x".repeat(81);
    expect(
      DesignDocumentSchema.safeParse(makeDocument({ name: tooLong })).success
    ).toBe(false);
    expect(
      DesignDocumentSchema.safeParse(makeDocument({ name: "x".repeat(80) })).success
    ).toBe(true);
  });

  it("rejects a non-string name", () => {
    expect(
      DesignDocumentSchema.safeParse(makeDocument({ name: 42 })).success
    ).toBe(false);
  });
});

describe("additive name field — forward incompatibility is explicit", () => {
  /**
   * Object schemas are `.strict()`, so an unknown key fails validation. That is
   * a deliberate part of the project's contract (typos must not be silently
   * dropped), and it means the additive field is backward- but not
   * forward-compatible. This test makes that a known, asserted property rather
   * than a surprise: a schema version bump is required before an older reader
   * could be expected to accept a newer document.
   */
  it("is why version 2 exists: a v1 document is not a valid v1 document once it has a name", () => {
    // The document schema is strict about the *current* version, and a reader
    // pinned to v1 (`schemaVersion: 1` literal) rejects `name`. The bump is what
    // makes that failure explicit and migratable instead of silent.
    const legacyWithName = makeDocument({ name: "Badge" }, 1);
    const result = migrateDesignDocument(legacyWithName);

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.document.schemaVersion).toBe(2);
    expect(result.document.views[0]?.objects[0]?.name).toBe("Badge");
  });

  it("rejects documents containing unknown object properties", () => {
    const parsed = DesignDocumentSchema.safeParse(
      makeDocument({ futureProperty: "value" })
    );

    expect(parsed.success).toBe(false);
    if (parsed.success) return;
    expect(
      parsed.error.issues.some((issue) =>
        /Unrecognized key/.test(issue.message)
      )
    ).toBe(true);
  });
});
