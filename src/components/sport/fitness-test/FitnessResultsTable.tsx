import type {
  SchemaFitnessTestExerciseSchema,
  SchemaFitnessTestStudentSchema,
} from "@/api/sport/types.ts";
import { formatStudentName } from "@/components/sport/sport-trainer-utils.ts";
import { cn } from "@/lib/ui/cn";
import { Trans, useLingui } from "@lingui/react/macro";
import { useState, type KeyboardEvent } from "react";
import { FitnessResultSelect } from "./FitnessResultSelect";
import { useFitnessTableHeader } from "./use-fitness-table-header";
import {
  focusFitnessCell,
  useFitnessStudentReveal,
  type FitnessStudentRevealRequest,
} from "./use-fitness-student-reveal";
import type { FitnessDraft, FitnessResultStore } from "./fitness-result-store";
import {
  fitnessCellKey,
  formatFitnessValue,
  getFitnessStudentProgress,
  parseFitnessValue,
} from "./fitness-test-utils";

export function FitnessResultsTable({
  exercises,
  students,
  drafts,
  savedCells,
  studentToReveal,
  onEditResult,
  store,
  disabled,
  onlyIncomplete,
}: {
  exercises: SchemaFitnessTestExerciseSchema[];
  students: SchemaFitnessTestStudentSchema[];
  drafts: Record<string, FitnessDraft>;
  savedCells: Record<string, number | null>;
  studentToReveal: FitnessStudentRevealRequest | null;
  onEditResult: (
    studentId: number,
    exerciseId: number,
    text: string,
    value: number | null | undefined,
  ) => void;
  store: FitnessResultStore;
  disabled: boolean;
  onlyIncomplete: boolean;
}) {
  const { t } = useLingui();
  const [focusedStudentId, setFocusedStudentId] = useState<number | null>(null);
  // Keep the active row until focus leaves, so typing the last result is not interrupted.
  const rows = students
    .map((student) => ({
      student,
      ...getFitnessStudentProgress(student, exercises, drafts),
    }))
    .filter(
      ({ student, complete, hasDraft }) =>
        !onlyIncomplete ||
        !complete ||
        hasDraft ||
        student.student_id === focusedStudentId,
    );

  const { tableRef, scrollRef, stickyHeaderRef, headerRowRef } =
    useFitnessTableHeader(rows.length);
  const addedStudentIds = useFitnessStudentReveal(
    tableRef,
    studentToReveal,
    rows.some(
      ({ student }) => student.student_id === studentToReveal?.studentId,
    ),
  );

  function handleKeyDown(
    event: KeyboardEvent<HTMLInputElement>,
    row: number,
    exerciseId: number,
  ) {
    if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
    event.preventDefault();
    const next = rows[row + (event.shiftKey ? -1 : 1)];
    if (next) focusFitnessCell(next.student.student_id, exerciseId);
  }

  if (!rows.length) {
    return (
      <p className="text-base-content/60 py-4 text-center">
        <Trans>All students have complete results.</Trans>
      </p>
    );
  }

  return (
    <div className="border-base-300 @xl/content:rounded-box isolate -mx-4 min-w-0 border-y @xl/content:mx-0 @xl/content:w-fit @xl/content:max-w-full @xl/content:border-x">
      <div
        ref={stickyHeaderRef}
        data-fitness-header
        className="bg-base-100 @xl/content:rounded-t-box sticky top-0 z-20 -mb-(--fitness-header-height) h-(--fitness-header-height) overflow-hidden [--fitness-header-height:0px]"
      >
        <div
          ref={headerRowRef}
          inert
          className="text-base-content/60 flex h-full w-max min-w-full text-sm font-semibold whitespace-nowrap [&>div]:flex [&>div]:shrink-0 [&>div]:flex-col [&>div]:justify-center [&>div]:px-0.5 [&>div]:py-1"
        >
          <div className="bg-base-100 border-base-300 sticky left-0 border-r border-b">
            ID
          </div>
          <div className="bg-base-100 border-base-300 border-b">
            <Trans>Student</Trans>
          </div>
          {exercises.map((exercise) => (
            <div
              key={exercise.id}
              className="bg-base-100 border-base-300 border-b"
            >
              {exercise.name}
              <span className="text-base-content/60 block font-normal">
                {exercise.unit === "second(s)" ? "MM:SS" : exercise.unit}
              </span>
            </div>
          ))}
        </div>
      </div>
      <div
        ref={scrollRef}
        className="@xl/content:rounded-b-box min-w-0 overflow-x-auto"
      >
        <table
          ref={tableRef}
          className="table-sm table w-full border-separate border-spacing-0 @xl/content:w-auto [&_:is(input,button)]:scroll-mt-14 [&_:is(input,button)]:scroll-ml-14 [&_:is(th,td)]:px-0.5 [&_:is(th,td)]:py-1"
        >
          <thead className="opacity-0">
            <tr>
              <th className="bg-base-100 border-base-300 sticky left-0 w-14 min-w-14 border-r border-b">
                ID
              </th>
              <th className="bg-base-100 border-base-300 w-52 min-w-40 border-b">
                <Trans>Student</Trans>
              </th>
              {exercises.map((exercise) => (
                <th
                  key={exercise.id}
                  className={cn(
                    "bg-base-100 border-base-300 border-b",
                    exercise.select.length ? "min-w-40" : "min-w-24",
                  )}
                >
                  {exercise.name}
                  <span className="text-base-content/60 block font-normal">
                    {exercise.unit === "second(s)" ? "MM:SS" : exercise.unit}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ student }, row) => (
              <tr
                key={student.student_id}
                id={`fitness-student-${student.student_id}`}
                className={cn(
                  addedStudentIds.has(student.student_id) && "bg-warning/10",
                )}
                onFocusCapture={(event) => {
                  setFocusedStudentId(student.student_id);
                  if (event.currentTarget.contains(event.target)) {
                    event.target.scrollIntoView({
                      block: "nearest",
                      inline: "nearest",
                    });
                  }
                }}
                onBlurCapture={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget))
                    setFocusedStudentId(null);
                }}
              >
                <th
                  scope="row"
                  className={cn(
                    "bg-base-100 border-base-300 sticky left-0 z-10 border-r border-b tabular-nums",
                    addedStudentIds.has(student.student_id) &&
                      "bg-[color-mix(in_oklab,var(--color-warning)_10%,var(--color-base-100))]",
                  )}
                >
                  {student.student_id}
                </th>
                <td className="border-base-300 max-w-52 border-b">
                  <div className="text-sm font-medium wrap-break-word">
                    {formatStudentName(student)}
                  </div>
                  <div className="text-base-content/60 line-clamp-1 text-xs wrap-break-word">
                    {student.email}
                  </div>
                </td>
                {exercises.map((exercise) => {
                  const key = fitnessCellKey(student.student_id, exercise.id);
                  const draft = drafts[key];
                  const saved = student.values[exercise.id] ?? null;
                  const text = draft
                    ? draft.text
                    : formatFitnessValue(exercise, saved);
                  const invalid = draft && draft.value === undefined;
                  const empty = text.trim() === "";
                  const id = `fitness-${student.student_id}-${exercise.id}`;
                  const label = `${student.student_id} · ${student.first_name} ${student.last_name} · ${exercise.name}`;
                  const warning = empty && !invalid && !draft?.error;
                  function handleChange(value: string, badInput = false) {
                    onEditResult(
                      student.student_id,
                      exercise.id,
                      value,
                      badInput ? undefined : parseFitnessValue(exercise, value),
                    );
                  }
                  return (
                    <td
                      key={exercise.id}
                      className="border-base-300 border-b align-top"
                    >
                      <label htmlFor={id} className="sr-only">
                        {label}
                      </label>
                      <div
                        className={cn(
                          "relative flex items-center",
                          exercise.select.length
                            ? "@xl/content:w-40"
                            : "@xl/content:w-24",
                        )}
                      >
                        {exercise.select.length ? (
                          <FitnessResultSelect
                            id={id}
                            value={text}
                            options={exercise.select}
                            disabled={disabled}
                            warning={warning}
                            error={!!draft?.error}
                            onChange={handleChange}
                          />
                        ) : (
                          <input
                            id={id}
                            type={
                              exercise.unit === "second(s)" ? "text" : "number"
                            }
                            min={exercise.unit === "second(s)" ? undefined : 0}
                            step={exercise.unit === "second(s)" ? undefined : 1}
                            inputMode={
                              exercise.unit === "second(s)" ? "text" : "numeric"
                            }
                            autoComplete="off"
                            className={cn(
                              "input input-sm w-full min-w-20 tabular-nums",
                              warning && "input-warning bg-warning/15",
                              (invalid || draft?.error) && "input-error",
                            )}
                            placeholder={
                              exercise.unit === "second(s)" ? "MM:SS" : "—"
                            }
                            value={text}
                            readOnly={disabled}
                            onChange={(event) =>
                              handleChange(
                                event.currentTarget.value,
                                event.currentTarget.validity.badInput,
                              )
                            }
                            onKeyDown={(event) =>
                              handleKeyDown(event, row, exercise.id)
                            }
                          />
                        )}
                        <span className="bg-base-100 pointer-events-none absolute -top-1 right-1 inline-flex size-4 items-center justify-center rounded-full empty:hidden">
                          {draft?.pending ? (
                            <span className="loading loading-spinner loading-xs" />
                          ) : !draft &&
                            key in savedCells &&
                            savedCells[key] === saved ? (
                            <span
                              className="icon-[material-symbols--check] text-success text-base"
                              title={t`Saved`}
                            />
                          ) : null}
                        </span>
                      </div>
                      {invalid && (
                        <p className="text-error mt-1 text-xs">
                          <Trans>Not saved: enter a valid result.</Trans>
                        </p>
                      )}
                      {draft?.error && (
                        <div className="text-error mt-1 max-w-64 text-xs">
                          <p>{draft.error.message}</p>
                          {draft.error.code === "conflict" ? (
                            <>
                              <p>
                                <Trans>Server value:</Trans>{" "}
                                {formatFitnessValue(
                                  exercise,
                                  draft.error.currentValue,
                                ) || t`Not recorded`}
                              </p>
                              <div className="mt-1 flex flex-wrap gap-1">
                                <button
                                  type="button"
                                  className="btn btn-xs"
                                  disabled={disabled || invalid}
                                  onClick={() =>
                                    store.resolveConflict(key, true)
                                  }
                                >
                                  <Trans>Keep mine</Trans>
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-xs btn-ghost"
                                  onClick={() =>
                                    store.resolveConflict(key, false)
                                  }
                                >
                                  <Trans>Use server value</Trans>
                                </button>
                              </div>
                            </>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-xs mt-1"
                              disabled={disabled || invalid}
                              onClick={() => store.retry(key)}
                            >
                              <Trans>Retry</Trans>
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
