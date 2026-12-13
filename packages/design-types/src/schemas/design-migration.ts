import {
  DESIGN_DOCUMENT_SCHEMA_VERSION,
  DesignDocumentSchema,
  SUPPORTED_DESIGN_DOCUMENT_SCHEMA_VERSIONS,
  type DesignDocument,
  type DesignDocumentSchemaVersion
} from "./design-document.schema";

export type DesignDocumentMigrationStatus =
  | "current"
  | "migrated"
  | "missing_version"
  | "unsupported_version"
  | "invalid_document";

export interface DesignDocumentMigrationIssue {
  code: "missing_version" | "unsupported_version" | "invalid_document";
  message: string;
  path: (string | number)[];
}

export interface DesignDocumentMigrationSuccess {
  success: true;
  status: "current" | "migrated";
  migrated: boolean;
  fromVersion: number;
  toVersion: DesignDocumentSchemaVersion;
  document: DesignDocument;
}

export interface DesignDocumentMigrationFailure {
  success: false;
  status: "missing_version" | "unsupported_version" | "invalid_document";
  migrated: false;
  fromVersion: number | undefined;
  toVersion: DesignDocumentSchemaVersion;
  errors: DesignDocumentMigrationIssue[];
}

export type DesignDocumentMigrationResult =
  | DesignDocumentMigrationSuccess
  | DesignDocumentMigrationFailure;

export interface DesignDocumentMigrationStep {
  readonly fromVersion: number;
  readonly toVersion: number;
  migrate(document: Record<string, unknown>): Record<string, unknown>;
}

/**
 * v1 -> v2: design objects gained an optional `name` property.
 *
 * The migration is deliberately minimal and deterministic:
 *
 * - It bumps `schemaVersion` to 2 and leaves object payloads untouched. `name`
 *   is optional, so v1 objects are already valid v2 objects; inventing names
 *   would change data the user never supplied.
 * - It never rewrites geometry, IDs or references, so migrating cannot alter
 *   the meaning of any existing field.
 * - It does not strip anything. A v1 document that already carried a `name`
 *   (written by the interim build before this contract existed) keeps it.
 *
 * Because the step is a pure function of its input and touches a single key,
 * migrating the same document twice always produces the same result.
 */
const migrateV1ToV2: DesignDocumentMigrationStep = {
  fromVersion: 1,
  toVersion: 2,
  migrate(document) {
    return { ...document, schemaVersion: 2 };
  }
};

/**
 * Documented schema migrations for historical DesignDocument formats.
 *
 * Version 1 is the initial canonical format; version 2 adds optional object
 * names. Future schema revisions must append explicit version-to-version steps
 * here rather than guessing legacy payloads, and every step must be a pure,
 * deterministic function of the document it receives.
 */
export const DESIGN_DOCUMENT_MIGRATIONS: readonly DesignDocumentMigrationStep[] =
  [migrateV1ToV2];

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }

  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function cloneUnknownValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => cloneUnknownValue(item));
  }

  if (isPlainRecord(value)) {
    const copy: Record<string, unknown> = {};

    for (const [key, entryValue] of Object.entries(value)) {
      Object.defineProperty(copy, key, {
        value: cloneUnknownValue(entryValue),
        enumerable: true,
        writable: true,
        configurable: true
      });
    }

    return copy;
  }

  return value;
}

function clonePlainRecord(
  record: Record<string, unknown>
): Record<string, unknown> {
  const copy: Record<string, unknown> = {};

  for (const [key, entryValue] of Object.entries(record)) {
    Object.defineProperty(copy, key, {
      value: cloneUnknownValue(entryValue),
      enumerable: true,
      writable: true,
      configurable: true
    });
  }

  return copy;
}

function schemaIssues(
  issues: readonly { message: string; path: PropertyKey[] }[]
): DesignDocumentMigrationIssue[] {
  return issues.map((issue) => ({
    code: "invalid_document",
    message: issue.message,
    path: issue.path.map((part) =>
      typeof part === "symbol" ? String(part) : part
    )
  }));
}

function failureResult(
  status: DesignDocumentMigrationFailure["status"],
  fromVersion: number | undefined,
  errors: DesignDocumentMigrationIssue[]
): DesignDocumentMigrationFailure {
  return {
    success: false,
    status,
    migrated: false,
    fromVersion,
    toVersion: DESIGN_DOCUMENT_SCHEMA_VERSION,
    errors
  };
}

/**
 * Builds a deterministic, version-aware DesignDocument migrator from an
 * explicit list of sequential migration steps.
 */
export function createDesignDocumentMigrator(
  steps: readonly DesignDocumentMigrationStep[]
): (input: unknown) => DesignDocumentMigrationResult {
  const stepByFromVersion = new Map<number, DesignDocumentMigrationStep>();

  for (const step of steps) {
    if (!Number.isInteger(step.fromVersion) || !Number.isInteger(step.toVersion)) {
      throw new Error(
        "DesignDocument migration step versions must be integers"
      );
    }

    if (step.toVersion <= step.fromVersion) {
      throw new Error(
        `Invalid migration step ${step.fromVersion} -> ${step.toVersion}: toVersion must exceed fromVersion`
      );
    }

    if (step.toVersion > DESIGN_DOCUMENT_SCHEMA_VERSION) {
      throw new Error(
        `Invalid migration step ${step.fromVersion} -> ${step.toVersion}: cannot target beyond current schema version ${DESIGN_DOCUMENT_SCHEMA_VERSION}`
      );
    }

    if (stepByFromVersion.has(step.fromVersion)) {
      throw new Error(
        `Duplicate migration step registered for schemaVersion ${step.fromVersion}`
      );
    }

    stepByFromVersion.set(step.fromVersion, step);
  }

  return (input: unknown): DesignDocumentMigrationResult => {
    if (!isPlainRecord(input)) {
      return failureResult("invalid_document", undefined, [
        {
          code: "invalid_document",
          message: "Design document must be a plain JSON object",
          path: []
        }
      ]);
    }

    if (
      !Object.hasOwn(input, "schemaVersion") ||
      input.schemaVersion === undefined
    ) {
      return failureResult("missing_version", undefined, [
        {
          code: "missing_version",
          message: "Design document is missing required schemaVersion",
          path: ["schemaVersion"]
        }
      ]);
    }

    const rawVersion = input.schemaVersion;

    if (typeof rawVersion !== "number" || !Number.isInteger(rawVersion)) {
      return failureResult("invalid_document", undefined, [
        {
          code: "invalid_document",
          message: "schemaVersion must be an integer",
          path: ["schemaVersion"]
        }
      ]);
    }

    if (rawVersion > DESIGN_DOCUMENT_SCHEMA_VERSION) {
      return failureResult("unsupported_version", rawVersion, [
        {
          code: "unsupported_version",
          message: `Unsupported future schemaVersion ${rawVersion}; current supported version is ${DESIGN_DOCUMENT_SCHEMA_VERSION}`,
          path: ["schemaVersion"]
        }
      ]);
    }

    if (rawVersion === DESIGN_DOCUMENT_SCHEMA_VERSION) {
      const parsed = DesignDocumentSchema.safeParse(input);

      if (!parsed.success) {
        return failureResult(
          "invalid_document",
          rawVersion,
          schemaIssues(parsed.error.issues)
        );
      }

      return {
        success: true,
        status: "current",
        migrated: false,
        fromVersion: rawVersion,
        toVersion: DESIGN_DOCUMENT_SCHEMA_VERSION,
        document: parsed.data
      };
    }

    let currentVersion = rawVersion;
    let currentRecord = clonePlainRecord(input);

    while (currentVersion < DESIGN_DOCUMENT_SCHEMA_VERSION) {
      const step = stepByFromVersion.get(currentVersion);

      if (!step) {
        return failureResult("unsupported_version", rawVersion, [
          {
            code: "unsupported_version",
            message: `Unsupported schemaVersion ${rawVersion}; supported versions: ${SUPPORTED_DESIGN_DOCUMENT_SCHEMA_VERSIONS.join(", ")}`,
            path: ["schemaVersion"]
          }
        ]);
      }

      let nextRecord: Record<string, unknown>;

      try {
        nextRecord = step.migrate(clonePlainRecord(currentRecord));
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Migration step failed";

        return failureResult("invalid_document", rawVersion, [
          {
            code: "invalid_document",
            message,
            path: []
          }
        ]);
      }

      if (!isPlainRecord(nextRecord)) {
        return failureResult("invalid_document", rawVersion, [
          {
            code: "invalid_document",
            message: `Migration step ${step.fromVersion} -> ${step.toVersion} did not return a plain object`,
            path: []
          }
        ]);
      }

      if (nextRecord.schemaVersion !== step.toVersion) {
        return failureResult("invalid_document", rawVersion, [
          {
            code: "invalid_document",
            message: `Migration step ${step.fromVersion} -> ${step.toVersion} returned unexpected schemaVersion`,
            path: ["schemaVersion"]
          }
        ]);
      }

      currentRecord = nextRecord;
      currentVersion = step.toVersion;
    }

    const parsed = DesignDocumentSchema.safeParse(currentRecord);

    if (!parsed.success) {
      return failureResult(
        "invalid_document",
        rawVersion,
        schemaIssues(parsed.error.issues)
      );
    }

    return {
      success: true,
      status: "migrated",
      migrated: true,
      fromVersion: rawVersion,
      toVersion: DESIGN_DOCUMENT_SCHEMA_VERSION,
      document: parsed.data
    };
  };
}

const defaultMigrateDesignDocument = createDesignDocumentMigrator(
  DESIGN_DOCUMENT_MIGRATIONS
);

/**
 * Validates and, when supported, migrates an unknown design document payload
 * to the canonical `DESIGN_DOCUMENT_SCHEMA_VERSION`.
 *
 * Unsupported versions, missing versions, and malformed documents fail
 * explicitly without silently discarding data.
 */
export function migrateDesignDocument(
  input: unknown
): DesignDocumentMigrationResult {
  return defaultMigrateDesignDocument(input);
}
