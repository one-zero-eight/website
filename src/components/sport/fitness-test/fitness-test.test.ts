import { afterEach, describe, expect, it, vi } from "vitest";
import type {
  SchemaFitnessTestChangeSchema,
  SchemaFitnessTestExerciseSchema,
} from "@/api/sport/types.ts";
import { FitnessResultStore } from "./fitness-result-store";
import {
  fitnessDate,
  formatFitnessValue,
  getFitnessStudentProgress,
  parseFitnessValue,
} from "./fitness-test-utils";

const exercise: SchemaFitnessTestExerciseSchema = {
  id: 1,
  name: "Repetitions",
  unit: "rep(s)",
  threshold: 0,
  select: [],
};
const timeExercise = { ...exercise, unit: "second(s)" };
const choiceExercise = { ...exercise, select: ["No", "Yes"] };

function deferred() {
  let resolve!: () => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<void>((success, failure) => {
    resolve = success;
    reject = failure;
  });
  return { promise, resolve, reject };
}
async function tick() {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

const stores: FitnessResultStore[] = [];
afterEach(() => {
  for (const store of stores) store.stop();
  stores.length = 0;
  vi.useRealTimers();
});

function storeFixture() {
  const requests: {
    body: SchemaFitnessTestChangeSchema;
    pending: ReturnType<typeof deferred>;
  }[] = [];
  const confirm = vi.fn();
  const store = new FitnessResultStore((body) => {
    const pending = deferred();
    requests.push({ body, pending });
    return pending.promise;
  }, confirm);
  stores.push(store);
  return { requests, confirm, store };
}

const conflict = (value: number | null) => ({
  body: {
    detail: {
      code: "conflict",
      cells: [{ message: "Changed", current_value: value }],
    },
  },
});

describe("fitness values", () => {
  it("keeps empty distinct from zero and rejects lossy numeric inputs", () => {
    expect(parseFitnessValue(exercise, "")).toBeNull();
    expect(parseFitnessValue(exercise, "0")).toBe(0);
    expect(formatFitnessValue(exercise, 0)).toBe("0");
    expect(formatFitnessValue(exercise, null)).toBe("");
    for (const text of ["-1", "1.5", "NaN", "2e3", " 1", "2147483648"])
      expect(parseFitnessValue(exercise, text)).toBeUndefined();
  });
  it("supports time without wrapping after an hour", () => {
    expect(parseFitnessValue(timeExercise, "125:09")).toBe(7509);
    expect(formatFitnessValue(timeExercise, 7509)).toBe("125:09");
    expect(parseFitnessValue(timeExercise, "0:00")).toBe(0);
    for (const text of ["12:", "12:6", "12:60", "-1:00"])
      expect(parseFitnessValue(timeExercise, text)).toBeUndefined();
  });
  it("uses select indices, including index zero", () => {
    expect(parseFitnessValue(choiceExercise, "0")).toBe(0);
    expect(parseFitnessValue(choiceExercise, "1")).toBe(1);
    expect(parseFitnessValue(choiceExercise, "2")).toBeUndefined();
    expect(parseFitnessValue(choiceExercise, "Yes")).toBeUndefined();
  });
  it("uses Moscow rather than the browser day", () => {
    expect(fitnessDate(new Date("2026-10-14T20:59:59Z"))).toBe("2026-10-14");
    expect(fitnessDate(new Date("2026-10-14T21:00:00Z"))).toBe("2026-10-15");
  });
});

describe("fitness row progress", () => {
  const student = {
    student_id: 1,
    first_name: "Anna",
    last_name: "Student",
    email: "student@example.test",
    values: {},
  };
  const exercises = [exercise, { ...exercise, id: 2 }];

  it("identifies completely empty rows as incomplete", () => {
    expect(getFitnessStudentProgress(student, exercises, {})).toEqual({
      started: false,
      complete: false,
      hasDraft: false,
    });
    expect(
      getFitnessStudentProgress(
        { ...student, values: { 1: null, 2: null } },
        exercises,
        {},
      ).started,
    ).toBe(false);
  });
  it("counts zero as filled and identifies partially completed rows", () => {
    expect(
      getFitnessStudentProgress(
        { ...student, values: { 1: 0 } },
        exercises,
        {},
      ),
    ).toMatchObject({
      started: true,
      complete: false,
    });
    expect(
      getFitnessStudentProgress(
        { ...student, values: { 1: 0, 2: 0 } },
        exercises,
        {},
      ),
    ).toMatchObject({
      started: true,
      complete: true,
    });
  });
  it("uses drafts, including clears and invalid input, rather than stale saved values", () => {
    const { store } = storeFixture();
    store.edit(1, 1, 5, "", null);
    const saved = { ...student, values: { 1: 5 } };
    expect(
      getFitnessStudentProgress(saved, [exercise], store.getSnapshot()),
    ).toEqual({
      started: false,
      complete: false,
      hasDraft: true,
    });
    store.edit(1, 1, 5, "", undefined);
    expect(
      getFitnessStudentProgress(saved, [exercise], store.getSnapshot())
        .complete,
    ).toBe(false);
  });
  it("retains pending completed rows so filtering cannot hide unsaved edits", () => {
    const { store } = storeFixture();
    store.edit(1, 1, null, "0", 0);
    expect(
      getFitnessStudentProgress(student, [exercise], store.getSnapshot()),
    ).toEqual({
      started: true,
      complete: true,
      hasDraft: true,
    });
  });
});

describe("fitness save feedback", () => {
  it("shows confirmation only after success and expires it after three seconds", async () => {
    vi.useFakeTimers();
    const { store, requests } = storeFixture();
    expect(store.getSavedSnapshot()).toEqual({});
    store.edit(1, 2, null, "0", 0);
    expect(store.getSavedSnapshot()).toEqual({});
    requests[0].pending.resolve();
    await vi.advanceTimersByTimeAsync(0);
    expect(store.getSavedSnapshot()).toEqual({ "1:2": 0 });
    await vi.advanceTimersByTimeAsync(2999);
    expect(store.getSavedSnapshot()).toEqual({ "1:2": 0 });
    await vi.advanceTimersByTimeAsync(1);
    expect(store.getSavedSnapshot()).toEqual({});
  });

  it("waits for the entire queue and confirms clears too", async () => {
    vi.useFakeTimers();
    const { store, requests } = storeFixture();
    store.edit(1, 2, null, "1", 1);
    store.edit(1, 2, null, "", null);
    requests[0].pending.resolve();
    await vi.advanceTimersByTimeAsync(0);
    expect(store.getSavedSnapshot()).toEqual({});
    requests[1].pending.resolve();
    await vi.advanceTimersByTimeAsync(0);
    expect(store.getSavedSnapshot()).toEqual({ "1:2": null });
  });

  it("clears feedback on editing and restarts the timer after another successful save", async () => {
    vi.useFakeTimers();
    const { store, requests } = storeFixture();
    store.edit(1, 2, null, "1", 1);
    requests[0].pending.resolve();
    await vi.advanceTimersByTimeAsync(2000);
    store.edit(1, 2, 1, "2", 2);
    expect(store.getSavedSnapshot()).toEqual({});
    requests[1].pending.resolve();
    await vi.advanceTimersByTimeAsync(2999);
    expect(store.getSavedSnapshot()).toEqual({ "1:2": 2 });
    await vi.advanceTimersByTimeAsync(1);
    expect(store.getSavedSnapshot()).toEqual({});
  });

  it("does not confirm invalid drafts, failed requests or accepting a server value", async () => {
    vi.useFakeTimers();
    const { store, requests } = storeFixture();
    store.edit(1, 2, null, "1", 1);
    store.edit(1, 2, null, "", undefined);
    requests[0].pending.resolve();
    await vi.advanceTimersByTimeAsync(0);
    expect(store.getSavedSnapshot()).toEqual({});
    store.edit(1, 2, 1, "2", 2);
    requests[1].pending.reject(new TypeError("Offline"));
    await vi.advanceTimersByTimeAsync(0);
    expect(store.getSavedSnapshot()).toEqual({});
    store.retry("1:2");
    requests[2].pending.reject(conflict(3));
    await vi.advanceTimersByTimeAsync(0);
    store.resolveConflict("1:2", false);
    expect(store.getSavedSnapshot()).toEqual({});
  });

  it("expires cells independently and cancels timers when stopped", async () => {
    vi.useFakeTimers();
    const { store, requests } = storeFixture();
    store.edit(1, 2, null, "1", 1);
    requests[0].pending.resolve();
    await vi.advanceTimersByTimeAsync(1500);
    store.edit(2, 2, null, "2", 2);
    requests[1].pending.resolve();
    await vi.advanceTimersByTimeAsync(1500);
    expect(store.getSavedSnapshot()).toEqual({ "2:2": 2 });
    store.stop();
    expect(store.getSavedSnapshot()).toEqual({});
    expect(vi.getTimerCount()).toBe(0);
  });

  it("does not schedule feedback for a response after navigation away", async () => {
    vi.useFakeTimers();
    const { store, requests } = storeFixture();
    store.edit(1, 2, null, "1", 1);
    store.stop();
    requests[0].pending.resolve();
    await vi.advanceTimersByTimeAsync(0);
    expect(store.getSavedSnapshot()).toEqual({});
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("fitness immediate saving", () => {
  it("sends immediately and preserves every edit in FIFO order", async () => {
    const { store, requests, confirm } = storeFixture();
    store.edit(1, 2, null, "1", 1);
    expect(requests.map((r) => r.body.value)).toEqual([1]);
    store.edit(1, 2, null, "12", 12);
    store.edit(1, 2, null, "123", 123);
    expect(requests).toHaveLength(1);
    requests[0].pending.resolve();
    await tick();
    expect(requests[1].body).toMatchObject({ value: 12, expected_value: 1 });
    expect(store.getSnapshot()["1:2"].text).toBe("123");
    requests[1].pending.resolve();
    await tick();
    expect(requests[2].body).toMatchObject({ value: 123, expected_value: 12 });
    requests[2].pending.resolve();
    await tick();
    expect(store.getSnapshot()).toEqual({});
    expect(confirm).toHaveBeenLastCalledWith(1, 2, 123);
  });
  it("does not block a different cell", () => {
    const { store, requests } = storeFixture();
    store.edit(1, 2, null, "1", 1);
    store.edit(2, 2, null, "2", 2);
    expect(requests).toHaveLength(2);
  });
  it("keeps incomplete text when an older request completes", async () => {
    const { store, requests } = storeFixture();
    store.edit(1, 2, null, "1:00", 60);
    store.edit(1, 2, null, "12:", undefined);
    requests[0].pending.resolve();
    await tick();
    expect(store.getSnapshot()["1:2"]).toMatchObject({
      text: "12:",
      value: undefined,
      confirmed: 60,
      pending: false,
    });
    store.edit(1, 2, 60, "12:00", 720);
    expect(requests[1].body).toMatchObject({ value: 720, expected_value: 60 });
  });
  it("preserves queued edits on a network failure and retries the same request", async () => {
    const { store, requests } = storeFixture();
    store.edit(1, 2, 0, "1", 1);
    store.edit(1, 2, 0, "2", 2);
    requests[0].pending.reject(new TypeError("Offline"));
    await tick();
    expect(requests).toHaveLength(1);
    expect(store.getSnapshot()["1:2"].text).toBe("2");
    store.retry("1:2");
    expect(requests[1].body).toEqual(requests[0].body);
    requests[1].pending.resolve();
    await tick();
    expect(requests[2].body).toMatchObject({ value: 2, expected_value: 1 });
  });
  it("makes conflict resolution explicit and uses the new server baseline", async () => {
    const { store, requests } = storeFixture();
    store.edit(1, 2, 0, "1", 1);
    store.edit(1, 2, 0, "12", 12);
    requests[0].pending.reject(conflict(5));
    await tick();
    expect(requests).toHaveLength(1);
    store.resolveConflict("1:2", true);
    expect(requests[1].body).toMatchObject({ value: 12, expected_value: 5 });
  });
  it("can accept a server clear without confusing null with a missing value", async () => {
    const { store, requests, confirm } = storeFixture();
    store.edit(1, 2, 0, "1", 1);
    requests[0].pending.reject(conflict(null));
    await tick();
    store.resolveConflict("1:2", false);
    expect(store.getSnapshot()).toEqual({});
    expect(confirm).toHaveBeenLastCalledWith(1, 2, null);
  });
  it("lets corrected input replace a rejected invalid result", async () => {
    const { store, requests } = storeFixture();
    store.edit(1, 2, null, "999", 999);
    requests[0].pending.reject({
      body: { detail: { code: "invalid_value", message: "Out of range" } },
    });
    await tick();
    store.edit(1, 2, null, "99", 99);
    expect(requests[1].body).toMatchObject({ value: 99, expected_value: null });
  });
  it("saves clears and stops unsent writes after confirmed navigation", async () => {
    const { store, requests } = storeFixture();
    store.edit(1, 2, 1, "", null);
    store.edit(1, 2, 1, "2", 2);
    expect(requests[0].body.value).toBeNull();
    store.stop();
    requests[0].pending.resolve();
    await tick();
    expect(requests).toHaveLength(1);
    store.start();
    expect(requests[1].body).toMatchObject({ value: 2, expected_value: null });
  });
});
