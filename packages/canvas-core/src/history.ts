import type { DesignDocument } from "@clothing-studio/design-types";
import { clonePlainValue } from "./utils/clone";

export const DEFAULT_HISTORY_LIMIT = 100;

export interface EditorHistoryState {
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly undoCount: number;
  readonly redoCount: number;
  readonly historyLimit: number;
}

/**
 * Snapshot-based undo/redo history manager.
 *
 * Stores deep-cloned serializable `DesignDocument` snapshots so undo/redo
 * transitions are deterministic and cannot drift from multi-field commands
 * or bounded history eviction.
 */
export class EditorHistory {
  private readonly past: DesignDocument[] = [];
  private readonly future: DesignDocument[] = [];
  private readonly historyLimit: number;

  constructor(historyLimit = DEFAULT_HISTORY_LIMIT) {
    if (!Number.isInteger(historyLimit) || historyLimit < 0) {
      throw new Error(
        `historyLimit must be a non-negative integer, received ${historyLimit}`
      );
    }

    this.historyLimit = historyLimit;
  }

  record(previousDocument: DesignDocument): void {
    this.future.length = 0;

    if (this.historyLimit === 0) {
      return;
    }

    this.past.push(clonePlainValue(previousDocument));

    while (this.past.length > this.historyLimit) {
      this.past.shift();
    }
  }

  undo(currentDocument: DesignDocument): DesignDocument | undefined {
    const previous = this.past.pop();
    if (!previous) {
      return undefined;
    }

    this.future.push(clonePlainValue(currentDocument));
    return clonePlainValue(previous);
  }

  redo(currentDocument: DesignDocument): DesignDocument | undefined {
    const next = this.future.pop();
    if (!next) {
      return undefined;
    }

    if (this.historyLimit > 0) {
      this.past.push(clonePlainValue(currentDocument));
      while (this.past.length > this.historyLimit) {
        this.past.shift();
      }
    }

    return clonePlainValue(next);
  }

  getState(): EditorHistoryState {
    return {
      canUndo: this.past.length > 0,
      canRedo: this.future.length > 0,
      undoCount: this.past.length,
      redoCount: this.future.length,
      historyLimit: this.historyLimit
    };
  }

  clear(): void {
    this.past.length = 0;
    this.future.length = 0;
  }
}
