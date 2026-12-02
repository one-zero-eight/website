import { formatApiErrorMessage } from "@/api/helpers/create-query-client";
import type { SchemaFitnessTestChangeSchema } from "@/api/sport/types.ts";
import { fitnessCellKey } from "./fitness-test-utils";

type CellProblem = {
  message: string;
  code?: string;
  currentValue?: number | null;
};
export type FitnessDraft = {
  studentId: number;
  exerciseId: number;
  text: string;
  value: number | null | undefined;
  confirmed: number | null;
  queue: (number | null)[];
  pending: boolean;
  error?: CellProblem;
};

function cellProblem(error: unknown): CellProblem {
  if (typeof error === "object" && error !== null && "body" in error) {
    const body = error.body as {
      detail?: {
        code?: string;
        message?: string;
        cells?: { message: string; current_value: number | null }[];
      };
    };
    const detail = body?.detail;
    if (detail && typeof detail.code === "string") {
      return {
        code: detail.code,
        message:
          detail.cells?.[0]?.message ??
          detail.message ??
          formatApiErrorMessage(error),
        ...(detail.code === "conflict"
          ? { currentValue: detail.cells?.[0]?.current_value }
          : {}),
      };
    }
  }
  return { message: formatApiErrorMessage(error) };
}

/** A FIFO per cell: no debounce, no concurrent writes to the same result. */
export class FitnessResultStore {
  private cells: Record<string, FitnessDraft> = {};
  private savedCells: Record<string, number | null> = {};
  private savedTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private listeners = new Set<() => void>();
  private stopped = false;

  constructor(
    private send: (change: SchemaFitnessTestChangeSchema) => Promise<void>,
    private confirm: (
      studentId: number,
      exerciseId: number,
      value: number | null,
    ) => void,
  ) {}

  getSnapshot = () => this.cells;
  getSavedSnapshot = () => this.savedCells;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private update(key: string, cell: FitnessDraft | null) {
    this.cells = { ...this.cells };
    if (cell) this.cells[key] = cell;
    else delete this.cells[key];
    for (const listener of this.listeners) listener();
  }

  edit(
    studentId: number,
    exerciseId: number,
    confirmed: number | null,
    text: string,
    value: number | null | undefined,
  ) {
    const key = fitnessCellKey(studentId, exerciseId);
    this.clearSaved(key);
    const previous = this.cells[key];
    const correcting = previous?.error?.code === "invalid_value";
    const queue = correcting ? [] : [...(previous?.queue ?? [])];
    if (value !== undefined) queue.push(value);
    this.update(key, {
      studentId,
      exerciseId,
      text,
      value,
      confirmed: previous ? previous.confirmed : confirmed,
      queue,
      pending: previous?.pending ?? false,
      error: correcting ? undefined : previous?.error,
    });
    void this.run(key);
  }

  private clearSaved(key: string) {
    clearTimeout(this.savedTimers.get(key));
    this.savedTimers.delete(key);
    if (!(key in this.savedCells)) return;
    this.savedCells = { ...this.savedCells };
    delete this.savedCells[key];
    for (const listener of this.listeners) listener();
  }

  private markSaved(key: string, value: number | null) {
    if (this.stopped) return;
    this.clearSaved(key);
    this.savedCells = { ...this.savedCells, [key]: value };
    this.savedTimers.set(
      key,
      setTimeout(() => this.clearSaved(key), 3000),
    );
    for (const listener of this.listeners) listener();
  }

  private async run(key: string): Promise<void> {
    const cell = this.cells[key];
    if (
      this.stopped ||
      !cell ||
      cell.pending ||
      cell.error ||
      !cell.queue.length
    )
      return;
    const value = cell.queue[0];
    this.update(key, { ...cell, pending: true });
    try {
      await this.send({
        student_id: cell.studentId,
        exercise_id: cell.exerciseId,
        value,
        expected_value: cell.confirmed,
      });
      this.confirm(cell.studentId, cell.exerciseId, value);
      const latest = this.cells[key];
      if (!latest) return;
      const next = {
        ...latest,
        confirmed: value,
        pending: false,
        queue: latest.queue.slice(1),
      };
      const fullySaved = next.queue.length === 0 && next.value === value;
      this.update(key, fullySaved ? null : next);
      if (fullySaved) this.markSaved(key, value);
      void this.run(key);
    } catch (error) {
      const latest = this.cells[key];
      if (latest)
        this.update(key, {
          ...latest,
          pending: false,
          error: cellProblem(error),
        });
    }
  }

  retry(key: string) {
    const cell = this.cells[key];
    if (!cell || cell.pending) return;
    this.update(key, { ...cell, error: undefined });
    void this.run(key);
  }

  resolveConflict(key: string, keepDraft: boolean) {
    const cell = this.cells[key];
    if (
      !cell ||
      cell.pending ||
      cell.error?.code !== "conflict" ||
      cell.error.currentValue === undefined
    )
      return;
    const current = cell.error.currentValue;
    this.confirm(cell.studentId, cell.exerciseId, current);
    if (!keepDraft) {
      this.update(key, null);
      return;
    }
    this.update(key, {
      ...cell,
      confirmed: current,
      error: undefined,
      queue: cell.value === undefined ? [] : [cell.value],
    });
    void this.run(key);
  }

  /** Stop unsent writes after an explicitly confirmed navigation away. */
  stop() {
    this.stopped = true;
    for (const key of this.savedTimers.keys()) this.clearSaved(key);
  }
  start() {
    this.stopped = false;
    for (const key of Object.keys(this.cells)) void this.run(key);
  }
}
