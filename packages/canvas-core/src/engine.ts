import {
  GarmentTemplateSchema,
  migrateDesignDocument,
  validateDesignAgainstGarment,
  type DesignDocument,
  type DesignValidationResult,
  type GarmentTemplate
} from "@clothing-studio/design-types";
import {
  applyCommandToDocument,
  type CommandError,
  type CommandErrorCode,
  type CommandIssue
} from "./commands";
import {
  DEFAULT_HISTORY_LIMIT,
  EditorHistory,
  type EditorHistoryState
} from "./history";
import { clonePlainValue } from "./utils/clone";
import {
  createViewportState,
  DEFAULT_VIEWPORT_STATE,
  updateViewportState,
  type ViewportState
} from "./viewport";

export interface EditorEngineOptions {
  readonly garmentTemplate?: GarmentTemplate;
  readonly historyLimit?: number;
  readonly strictGarmentValidation?: boolean;
  readonly initialViewId?: string;
  readonly initialViewport?: Partial<ViewportState>;
}

export interface EditorEditingState {
  readonly activeViewId: string;
  readonly selectedObjectIds: readonly string[];
  readonly history: EditorHistoryState;
  readonly disposed: boolean;
}

export type EditorChangeReason =
  | "command"
  | "undo"
  | "redo"
  | "selection"
  | "view"
  | "viewport";

export interface EditorChangeEvent {
  readonly reason: EditorChangeReason;
  readonly document: DesignDocument;
  readonly state: EditorEditingState;
  readonly viewport: ViewportState;
  readonly validation: DesignValidationResult | undefined;
}

export type EditorSubscriber = (event: EditorChangeEvent) => void;

export type EditorCommandResult =
  | {
      readonly ok: true;
      readonly document: DesignDocument;
      readonly state: EditorEditingState;
      readonly validation: DesignValidationResult | undefined;
    }
  | { readonly ok: false; readonly error: CommandError };

export type EditorHistoryTransitionResult = EditorCommandResult;

export type EditorSelectionResult =
  | { readonly ok: true; readonly selectedObjectIds: readonly string[] }
  | { readonly ok: false; readonly error: CommandError };

export type EditorViewChangeResult =
  | { readonly ok: true; readonly activeViewId: string }
  | { readonly ok: false; readonly error: CommandError };

export interface EditorSnapshot {
  readonly document: DesignDocument;
  readonly state: EditorEditingState;
  readonly viewport: ViewportState;
  readonly validation: DesignValidationResult | undefined;
}

export class EditorEngineError extends Error {
  readonly code: CommandErrorCode;
  readonly issues: readonly CommandIssue[] | undefined;

  constructor(
    code: CommandErrorCode,
    message: string,
    issues?: readonly CommandIssue[]
  ) {
    super(message);
    this.name = "EditorEngineError";
    this.code = code;
    this.issues = issues;
  }
}

function zodIssuesToCommandIssues(
  issues: readonly { message: string; path: PropertyKey[] }[],
  code: string
): CommandIssue[] {
  return issues.map((issue) => ({
    code,
    message: issue.message,
    path: issue.path.map((part) =>
      typeof part === "symbol" ? String(part) : part
    )
  }));
}

function hasStructuralGarmentError(validation: DesignValidationResult): boolean {
  return validation.errors.some(
    (issue) =>
      issue.code === "template_mismatch" ||
      issue.code === "unknown_view" ||
      issue.code === "unknown_print_area" ||
      issue.code === "invalid_document" ||
      issue.code === "invalid_template"
  );
}

/**
 * Framework-independent editor engine managing the canonical `DesignDocument`,
 * validated commands, undo/redo history, temporary selection state, and
 * isolated runtime viewport state.
 */
export class EditorEngine {
  private document: DesignDocument;
  private readonly garmentTemplate: GarmentTemplate | undefined;
  private readonly strictGarmentValidation: boolean;
  private readonly history: EditorHistory;
  private readonly listeners = new Map<symbol, EditorSubscriber>();

  private activeViewId: string;
  private selectedObjectIds: string[] = [];
  private viewport: ViewportState;
  private validation: DesignValidationResult | undefined;
  private disposed = false;

  constructor(initialDocument: unknown, options: EditorEngineOptions = {}) {
    // Accept any supported schema version and migrate it forward, so a v1
    // document written before the `name` field existed still loads instead of
    // being rejected for declaring an older version.
    const migrated = migrateDesignDocument(initialDocument);
    if (!migrated.success) {
      throw new EditorEngineError(
        "invalid_document",
        "Cannot initialize EditorEngine with an invalid DesignDocument",
        migrated.errors.map((issue) => ({
          code: "invalid_document",
          message: issue.message,
          path: [...issue.path]
        }))
      );
    }

    this.document = migrated.document;
    this.strictGarmentValidation = options.strictGarmentValidation ?? true;

    const historyLimit = options.historyLimit ?? DEFAULT_HISTORY_LIMIT;
    if (!Number.isInteger(historyLimit) || historyLimit < 0) {
      throw new EditorEngineError(
        "invalid_command",
        `historyLimit must be a non-negative integer, received ${historyLimit}`
      );
    }
    this.history = new EditorHistory(historyLimit);

    if (options.garmentTemplate !== undefined) {
      const parsedTemplate = GarmentTemplateSchema.safeParse(
        options.garmentTemplate
      );
      if (!parsedTemplate.success) {
        throw new EditorEngineError(
          "garment_validation_failed",
          "Invalid GarmentTemplate provided to EditorEngine",
          zodIssuesToCommandIssues(
            parsedTemplate.error.issues,
            "invalid_template"
          )
        );
      }

      this.garmentTemplate = parsedTemplate.data;
      const initialValidation = validateDesignAgainstGarment(
        this.document,
        this.garmentTemplate
      );

      const shouldReject = this.strictGarmentValidation
        ? !initialValidation.valid
        : hasStructuralGarmentError(initialValidation);

      if (shouldReject) {
        throw new EditorEngineError(
          "garment_validation_failed",
          "Initial DesignDocument failed garment template validation",
          initialValidation.errors
        );
      }

      this.validation = initialValidation;
    }

    const firstView = this.document.views[0];
    if (!firstView) {
      throw new EditorEngineError(
        "invalid_document",
        "DesignDocument must include at least one view"
      );
    }

    if (options.initialViewId !== undefined) {
      const exists = this.document.views.some(
        (view) => view.id === options.initialViewId
      );
      if (!exists) {
        throw new EditorEngineError(
          "view_not_found",
          `Unknown initial view "${options.initialViewId}"`
        );
      }
      this.activeViewId = options.initialViewId;
    } else {
      this.activeViewId = firstView.id;
    }

    try {
      this.viewport = createViewportState(options.initialViewport);
    } catch (error) {
      throw new EditorEngineError(
        "invalid_command",
        error instanceof Error
          ? error.message
          : "Invalid initialViewport provided to EditorEngine"
      );
    }
  }

  getDocument(): DesignDocument {
    return clonePlainValue(this.document);
  }

  serializeDocument(): string {
    return JSON.stringify(this.document);
  }

  getHistoryState(): EditorHistoryState {
    return this.history.getState();
  }

  getActiveViewId(): string {
    return this.activeViewId;
  }

  getSelection(): readonly string[] {
    return [...this.selectedObjectIds];
  }

  getViewport(): ViewportState {
    return clonePlainValue(this.viewport);
  }

  getValidationResult(): DesignValidationResult | undefined {
    return this.validation ? clonePlainValue(this.validation) : undefined;
  }

  getGarmentTemplate(): GarmentTemplate | undefined {
    return this.garmentTemplate
      ? clonePlainValue(this.garmentTemplate)
      : undefined;
  }

  isDisposed(): boolean {
    return this.disposed;
  }

  getState(): EditorEditingState {
    return {
      activeViewId: this.activeViewId,
      selectedObjectIds: [...this.selectedObjectIds],
      history: this.history.getState(),
      disposed: this.disposed
    };
  }

  getSnapshot(): EditorSnapshot {
    return {
      document: this.getDocument(),
      state: this.getState(),
      viewport: this.getViewport(),
      validation: this.getValidationResult()
    };
  }

  dispatch(commandInput: unknown): EditorCommandResult {
    if (this.disposed) {
      return {
        ok: false,
        error: {
          code: "engine_disposed",
          message: "Cannot dispatch commands on a disposed EditorEngine"
        }
      };
    }

    const applied = applyCommandToDocument(this.document, commandInput);
    if (!applied.ok) {
      return applied;
    }

    const nextValidation = this.validateAgainstTemplate(applied.document);
    if (nextValidation && !this.acceptsValidation(nextValidation)) {
      return {
        ok: false,
        error: {
          code: "garment_validation_failed",
          message: "Command violated garment template constraints",
          issues: nextValidation.errors
        }
      };
    }

    this.history.record(this.document);
    this.document = applied.document;
    this.validation = nextValidation;
    this.reconcileEditingState();
    this.notify("command");

    return {
      ok: true,
      document: this.getDocument(),
      state: this.getState(),
      validation: this.getValidationResult()
    };
  }

  undo(): EditorHistoryTransitionResult {
    if (this.disposed) {
      return {
        ok: false,
        error: {
          code: "engine_disposed",
          message: "Cannot undo on a disposed EditorEngine"
        }
      };
    }

    const previous = this.history.undo(this.document);
    if (!previous) {
      return {
        ok: false,
        error: {
          code: "nothing_to_undo",
          message: "No operations available to undo"
        }
      };
    }

    this.document = previous;
    this.validation = this.validateAgainstTemplate(this.document);
    this.reconcileEditingState();
    this.notify("undo");

    return {
      ok: true,
      document: this.getDocument(),
      state: this.getState(),
      validation: this.getValidationResult()
    };
  }

  redo(): EditorHistoryTransitionResult {
    if (this.disposed) {
      return {
        ok: false,
        error: {
          code: "engine_disposed",
          message: "Cannot redo on a disposed EditorEngine"
        }
      };
    }

    const next = this.history.redo(this.document);
    if (!next) {
      return {
        ok: false,
        error: {
          code: "nothing_to_redo",
          message: "No operations available to redo"
        }
      };
    }

    this.document = next;
    this.validation = this.validateAgainstTemplate(this.document);
    this.reconcileEditingState();
    this.notify("redo");

    return {
      ok: true,
      document: this.getDocument(),
      state: this.getState(),
      validation: this.getValidationResult()
    };
  }

  selectObjects(objectIds: readonly string[]): EditorSelectionResult {
    if (this.disposed) {
      return {
        ok: false,
        error: {
          code: "engine_disposed",
          message: "Cannot change selection on a disposed EditorEngine"
        }
      };
    }

    const activeView = this.document.views.find(
      (view) => view.id === this.activeViewId
    );
    const validIds = new Set(
      activeView?.objects.map((object) => object.id) ?? []
    );

    const deduplicated: string[] = [];
    const seen = new Set<string>();

    for (const objectId of objectIds) {
      if (!validIds.has(objectId)) {
        return {
          ok: false,
          error: {
            code: "object_not_found",
            message: `Object "${objectId}" does not exist in active view "${this.activeViewId}"`
          }
        };
      }

      if (!seen.has(objectId)) {
        seen.add(objectId);
        deduplicated.push(objectId);
      }
    }

    const unchanged =
      deduplicated.length === this.selectedObjectIds.length &&
      deduplicated.every((id, index) => id === this.selectedObjectIds[index]);

    this.selectedObjectIds = deduplicated;

    if (!unchanged) {
      this.notify("selection");
    }

    return {
      ok: true,
      selectedObjectIds: this.getSelection()
    };
  }

  clearSelection(): void {
    if (this.disposed || this.selectedObjectIds.length === 0) {
      return;
    }

    this.selectedObjectIds = [];
    this.notify("selection");
  }

  setActiveView(viewId: string): EditorViewChangeResult {
    if (this.disposed) {
      return {
        ok: false,
        error: {
          code: "engine_disposed",
          message: "Cannot switch views on a disposed EditorEngine"
        }
      };
    }

    const exists = this.document.views.some((view) => view.id === viewId);
    if (!exists) {
      return {
        ok: false,
        error: {
          code: "view_not_found",
          message: `Unknown view "${viewId}"`
        }
      };
    }

    if (this.activeViewId === viewId) {
      return { ok: true, activeViewId: this.activeViewId };
    }

    this.activeViewId = viewId;
    this.selectedObjectIds = [];
    this.notify("view");

    return { ok: true, activeViewId: this.activeViewId };
  }

  setViewport(patch: Partial<ViewportState>): ViewportState {
    if (this.disposed) {
      throw new EditorEngineError(
        "engine_disposed",
        "Cannot update viewport on a disposed EditorEngine"
      );
    }

    try {
      this.viewport = updateViewportState(this.viewport, patch);
    } catch (error) {
      throw new EditorEngineError(
        "invalid_command",
        error instanceof Error ? error.message : "Invalid viewport update"
      );
    }

    this.notify("viewport");
    return this.getViewport();
  }

  resetViewport(): ViewportState {
    if (this.disposed) {
      throw new EditorEngineError(
        "engine_disposed",
        "Cannot reset viewport on a disposed EditorEngine"
      );
    }

    this.viewport = createViewportState(DEFAULT_VIEWPORT_STATE);
    this.notify("viewport");
    return this.getViewport();
  }

  subscribe(listener: EditorSubscriber): () => void {
    if (this.disposed) {
      return () => undefined;
    }

    const token = Symbol("editor-subscriber");
    this.listeners.set(token, listener);

    return () => {
      this.listeners.delete(token);
    };
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }

    this.disposed = true;
    this.listeners.clear();
  }

  private validateAgainstTemplate(
    document: DesignDocument
  ): DesignValidationResult | undefined {
    if (!this.garmentTemplate) {
      return undefined;
    }

    return validateDesignAgainstGarment(document, this.garmentTemplate);
  }

  private acceptsValidation(validation: DesignValidationResult): boolean {
    if (this.strictGarmentValidation) {
      return validation.valid;
    }

    return !hasStructuralGarmentError(validation);
  }

  private reconcileEditingState(): void {
    const activeViewExists = this.document.views.some(
      (view) => view.id === this.activeViewId
    );

    if (!activeViewExists) {
      const fallbackView = this.document.views[0];
      this.activeViewId = fallbackView ? fallbackView.id : this.activeViewId;
      this.selectedObjectIds = [];
      return;
    }

    const activeView = this.document.views.find(
      (view) => view.id === this.activeViewId
    );
    const activeObjectIds = new Set(
      activeView?.objects.map((object) => object.id) ?? []
    );

    this.selectedObjectIds = this.selectedObjectIds.filter((id) =>
      activeObjectIds.has(id)
    );
  }

  private notify(reason: EditorChangeReason): void {
    if (this.disposed || this.listeners.size === 0) {
      return;
    }

    const eventDocument = clonePlainValue(this.document);
    const eventState = this.getState();
    const eventViewport = clonePlainValue(this.viewport);
    const eventValidation = this.validation
      ? clonePlainValue(this.validation)
      : undefined;

    const snapshotListeners = [...this.listeners.entries()];

    for (const [token, listener] of snapshotListeners) {
      if (!this.listeners.has(token) || this.disposed) {
        continue;
      }

      listener({
        reason,
        document: clonePlainValue(eventDocument),
        state: clonePlainValue(eventState),
        viewport: clonePlainValue(eventViewport),
        validation: eventValidation
          ? clonePlainValue(eventValidation)
          : undefined
      });
    }
  }
}

export function createEditorEngine(
  initialDocument: unknown,
  options?: EditorEngineOptions
): EditorEngine {
  return new EditorEngine(initialDocument, options);
}
