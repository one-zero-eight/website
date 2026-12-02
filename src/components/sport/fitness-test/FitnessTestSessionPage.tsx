import { $sport } from "@/api/sport";
import type {
  SchemaFitnessTestDetailSchema,
  SchemaFitnessTestStudentSchema,
} from "@/api/sport/types.ts";
import { Trans, useLingui } from "@lingui/react/macro";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useBlocker } from "@tanstack/react-router";
import { useEffect, useState, useSyncExternalStore } from "react";
import { FitnessResultsTable } from "./FitnessResultsTable";
import type { FitnessStudentRevealRequest } from "./use-fitness-student-reveal";
import { FitnessStudentAddField } from "./FitnessStudentAddField";
import { FitnessTestError, FitnessTestSkeleton } from "./FitnessTestFeedback";
import { FitnessResultStore } from "./fitness-result-store";
import { getFitnessStudentProgress } from "./fitness-test-utils";

export function FitnessTestSessionPage({ sessionId }: { sessionId: number }) {
  const query = $sport.useQuery(
    "get",
    "/fitness-test/sessions/{session_id}",
    {
      params: { path: { session_id: sessionId } },
    },
    { refetchInterval: 30_000 },
  );

  if (!query.data) {
    if (query.isError)
      return (
        <FitnessTestError error={query.error} onRetry={() => query.refetch()} />
      );
    return <FitnessTestSkeleton />;
  }
  return (
    <>
      {query.isError && (
        <FitnessTestError error={query.error} onRetry={() => query.refetch()} />
      )}
      <FitnessTestEditor
        key={sessionId}
        sessionId={sessionId}
        data={query.data}
      />
    </>
  );
}

function FitnessTestEditor({
  sessionId,
  data,
}: {
  sessionId: number;
  data: SchemaFitnessTestDetailSchema;
}) {
  const { t, i18n } = useLingui();
  const queryClient = useQueryClient();
  const queryKey = $sport.queryOptions(
    "get",
    "/fitness-test/sessions/{session_id}",
    { params: { path: { session_id: sessionId } } },
  ).queryKey;
  const { mutateAsync } = $sport.useMutation(
    "patch",
    "/fitness-test/sessions/{session_id}/results",
    { retry: false },
  );
  const [initial] = useState(data);
  const [rememberedStudents, setRememberedStudents] = useState(data.students);
  const [dayOpen, setDayOpen] = useState(data.session.can_edit);
  const [onlyIncomplete, setOnlyIncomplete] = useState(false);
  const [studentToReveal, setStudentToReveal] =
    useState<FitnessStudentRevealRequest | null>(null);
  const [store] = useState(
    () =>
      new FitnessResultStore(
        async (change) => {
          await queryClient.cancelQueries({ queryKey });
          await mutateAsync({
            params: { path: { session_id: sessionId } },
            body: {
              semester_id: initial.session.semester_id,
              changes: [change],
            },
          });
          // A refetch started during the mutation may still contain the old value.
          await queryClient.cancelQueries({ queryKey });
        },
        (studentId, exerciseId, value) => {
          queryClient.setQueryData(
            queryKey,
            (current) =>
              current && {
                ...current,
                students: current.students.map((student) =>
                  student.student_id === studentId
                    ? {
                        ...student,
                        values: { ...student.values, [exerciseId]: value },
                      }
                    : student,
                ),
              },
          );
        },
      ),
  );
  const drafts = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const savedCells = useSyncExternalStore(
    store.subscribe,
    store.getSavedSnapshot,
  );
  const unsaved = Object.keys(drafts).length > 0;
  const errors = Object.values(drafts).some(
    (cell) => cell.error || cell.value === undefined,
  );
  const schemaChanged =
    initial.session.semester_id !== data.session.semester_id ||
    JSON.stringify(initial.exercises) !== JSON.stringify(data.exercises);
  const canEdit = dayOpen && data.session.can_edit && !schemaChanged;
  // A canceled check-in must not make an unsaved row disappear on refetch.
  const unsavedStudentIds = new Set(
    Object.values(drafts).map((cell) => cell.studentId),
  );
  const currentStudentIds = new Set(
    data.students.map((student) => student.student_id),
  );
  const retainedRows = rememberedStudents.filter(
    (student) =>
      unsavedStudentIds.has(student.student_id) &&
      !currentStudentIds.has(student.student_id),
  );
  const students = [...data.students, ...retainedRows].sort(
    (a, b) => a.student_id - b.student_id,
  );

  useEffect(() => {
    setRememberedStudents((previous) => {
      const knownIds = new Set(previous.map((student) => student.student_id));
      const added = data.students.filter(
        (student) => !knownIds.has(student.student_id),
      );
      return added.length ? [...previous, ...added] : previous;
    });
  }, [data.students]);

  useEffect(() => {
    store.start();
    return () => store.stop();
  }, [store]);

  useEffect(() => {
    setDayOpen(data.session.can_edit);
    if (!data.session.can_edit) return;
    const remaining =
      new Date(data.session.editable_until).getTime() -
      new Date(data.server_now).getTime();
    const timer = setTimeout(() => setDayOpen(false), Math.max(0, remaining));
    return () => clearTimeout(timer);
  }, [data.server_now, data.session.can_edit, data.session.editable_until]);

  useBlocker({
    enableBeforeUnload: unsaved,
    shouldBlockFn: () =>
      unsaved &&
      !window.confirm(
        t`Some results have not been saved. Leave and discard these changes?`,
      ),
  });

  function handleResultChange(
    studentId: number,
    exerciseId: number,
    text: string,
    value: number | null | undefined,
  ) {
    // The cache already contains the last save, even before React Query has
    // delivered its notification and updated the table's props.
    const student = queryClient
      .getQueryData(queryKey)
      ?.students.find((item) => item.student_id === studentId);
    store.edit(
      studentId,
      exerciseId,
      student?.values[exerciseId] ?? null,
      text,
      value,
    );
  }

  async function handleStudentAdded(student: SchemaFitnessTestStudentSchema) {
    await queryClient.cancelQueries({ queryKey });
    const existing = data.students.find(
      (item) => item.student_id === student.student_id,
    );
    if (!existing) {
      queryClient.setQueryData(
        queryKey,
        (current) =>
          current && {
            ...current,
            students: current.students.some(
              (item) => item.student_id === student.student_id,
            )
              ? current.students
              : [student, ...current.students],
          },
      );
    }
    const row = existing ?? student;
    if (
      getFitnessStudentProgress(row, initial.exercises, store.getSnapshot())
        .complete
    ) {
      setOnlyIncomplete(false);
    }
    const exercise =
      initial.exercises.find((item) => row.values[item.id] == null) ??
      initial.exercises[0];
    setStudentToReveal({
      studentId: student.student_id,
      exerciseId: exercise?.id,
      highlight: !existing,
    });
  }

  return (
    <section className="flex min-w-0 flex-col gap-4">
      <Link
        to="/sport/fitness-test"
        className="link link-hover inline-flex w-fit items-center gap-1 text-sm"
      >
        <span className="icon-[material-symbols--arrow-back]" />
        <Trans>Fitness tests</Trans>
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">
            {data.session.title ?? t`Session`}
          </h1>
          <p className="text-base-content/60 text-sm">
            {data.session.semester_name} ·{" "}
            {new Date(data.session.date).toLocaleString(i18n.locale, {
              timeZone: "Europe/Moscow",
              dateStyle: "medium",
              timeStyle: "short",
            })}{" "}
            MSK
          </p>
        </div>
        {errors && (
          <span className="text-error text-sm">
            <Trans>Some results are not saved</Trans>
          </span>
        )}
      </div>
      {schemaChanged && (
        <div className="alert alert-error">
          <Trans>
            The exercises or semester changed in the sport admin. Reload this
            page before continuing; unsaved results are still shown below.
          </Trans>
        </div>
      )}
      {!dayOpen && (
        <div className="alert alert-info">
          <Trans>
            Read only. Results can be changed throughout the session day (Moscow
            time).
          </Trans>
        </div>
      )}
      {initial.exercises.length === 0 ? (
        <div className="alert alert-warning">
          <Trans>
            No exercises configured. Configure the fitness test in the sport
            admin.
          </Trans>
        </div>
      ) : (
        <>
          <FitnessStudentAddField
            sessionId={sessionId}
            students={data.students}
            disabled={!canEdit}
            onStudentAdded={handleStudentAdded}
          />
          {students.length > 0 && (
            <label className="flex w-fit cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="checkbox checkbox-sm"
                checked={onlyIncomplete}
                onChange={(event) => setOnlyIncomplete(event.target.checked)}
              />
              <Trans>Show only incomplete</Trans>
            </label>
          )}
          {students.length === 0 ? (
            <p className="text-base-content/60 py-8 text-center">
              <Trans>No students yet. Add a student above.</Trans>
            </p>
          ) : (
            <FitnessResultsTable
              exercises={initial.exercises}
              students={students}
              drafts={drafts}
              savedCells={savedCells}
              studentToReveal={studentToReveal}
              onEditResult={handleResultChange}
              store={store}
              disabled={!canEdit}
              onlyIncomplete={onlyIncomplete}
            />
          )}
        </>
      )}
    </section>
  );
}
