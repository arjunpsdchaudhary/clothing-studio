import { describe, expect, it } from "vitest";
import {
  DESIGN_DOCUMENT_SCHEMA_VERSION,
  DesignDocumentSchema,
  migrateDesignDocument
} from "../src";

/**
 * Compatibility contract for the additive optional `name` field on design
 * objects (see DECISIONS.md D-015).
 *
 * `name` was added inside schema version 1 without bumping the version because
 * it is a purely optional, additive property. These tests pin the exact
 * consequences of that decision so a future change cannot silently break them.
 */

function makeDocument(objectOverrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: DESIGN_DOCUMENT_SCHEMA_VERSION,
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

describe("additive name field — backward compatibility", () => {
  it("keeps schema version 1: the field did not change the version", () => {
    expect(DESIGN_DOCUMENT_SCHEMA_VERSION).toBe(1);
  });

  it("parses a pre-existing version 1 document that has no name", () => {
    const parsed = DesignDocumentSchema.safeParse(makeDocument());

    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const object = parsed.data.views[0]?.objects[0];
    expect(object).toBeDefined();
    // The field is truly optional: absent stays absent, never defaulted.
    expect(object?.name).toBeUndefined();
  });

  it("accepts a version 1 document that includes the name", () => {
    const parsed = DesignDocumentSchema.safeParse(makeDocument({ name: "Badge" }));

    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data.views[0]?.objects[0]?.name).toBe("Badge");
  });

  it("migrates an older name-less document as already current", () => {
    const result = migrateDesignDocument(makeDocument());

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.status).toBe("current");
    expect(result.migrated).toBe(false);
    expect(result.fromVersion).toBe(1);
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
