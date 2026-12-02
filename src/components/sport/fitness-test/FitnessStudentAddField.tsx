import { $sport } from "@/api/sport";
import type { SchemaFitnessTestStudentSchema } from "@/api/sport/types.ts";
import {
  autoUpdate,
  flip,
  FloatingPortal,
  offset,
  shift,
  useDismiss,
  useFloating,
  useInteractions,
} from "@floating-ui/react";
import { Trans, useLingui } from "@lingui/react/macro";
import { useEffect, useId, useState } from "react";
import { cn } from "@/lib/ui/cn";
import { FitnessTestError } from "./FitnessTestFeedback";

export function FitnessStudentAddField({
  sessionId,
  students,
  disabled,
  onStudentAdded,
}: {
  sessionId: number;
  students: SchemaFitnessTestStudentSchema[];
  disabled: boolean;
  onStudentAdded: (student: SchemaFitnessTestStudentSchema) => void;
}) {
  const { t } = useLingui();
  const id = useId();
  const [term, setTerm] = useState("");
  const [debounced, setDebounced] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const { refs, floatingStyles, context } = useFloating({
    open,
    onOpenChange: setOpen,
    placement: "bottom-start",
    whileElementsMounted: autoUpdate,
    middleware: [offset(4), flip(), shift({ padding: 8 })],
  });
  const dismiss = useDismiss(context);
  const { getReferenceProps, getFloatingProps } = useInteractions([dismiss]);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(term.trim()), 250);
    return () => clearTimeout(timer);
  }, [term]);
  const canSearch = debounced.length >= 2 || /^\d$/.test(debounced);
  const query = $sport.useQuery(
    "get",
    "/fitness-test/sessions/{session_id}/suggest-student",
    {
      params: { path: { session_id: sessionId }, query: { term: debounced } },
    },
    { enabled: canSearch && !disabled },
  );
  const suggestions = term.trim() === debounced ? (query.data ?? []) : [];
  const add = $sport.useMutation(
    "put",
    "/fitness-test/sessions/{session_id}/students/{student_id}",
    {
      onSuccess: finishAdding,
    },
  );

  function finishAdding(student: SchemaFitnessTestStudentSchema) {
    setTerm("");
    setDebounced("");
    setOpen(false);
    onStudentAdded(student);
  }

  function handleSelect(student: SchemaFitnessTestStudentSchema) {
    if (disabled || add.isPending) return;
    const existing = students.find(
      (item) => item.student_id === student.student_id,
    );
    if (existing) {
      finishAdding(existing);
      return;
    }
    add.mutate({
      params: {
        path: { session_id: sessionId, student_id: student.student_id },
      },
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="sr-only">
        <Trans>Add a student</Trans>
      </label>
      <div className="flex gap-2">
        <input
          {...getReferenceProps({
            onKeyDown: (event: React.KeyboardEvent<HTMLInputElement>) => {
              if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                event.preventDefault();
                setOpen(true);
                setActive((index) =>
                  Math.max(
                    0,
                    Math.min(
                      suggestions.length - 1,
                      index + (event.key === "ArrowDown" ? 1 : -1),
                    ),
                  ),
                );
              }
              if (event.key === "Enter" && suggestions[active]) {
                event.preventDefault();
                handleSelect(suggestions[active]);
              }
            },
          })}
          ref={refs.setReference}
          id={id}
          type="text"
          className="input w-full min-w-0"
          autoComplete="off"
          placeholder={t`Student ID, name or email`}
          value={term}
          disabled={disabled || add.isPending}
          onFocus={() => setOpen(true)}
          onChange={(event) => {
            setTerm(event.target.value);
            setActive(0);
            setOpen(true);
          }}
        />
        <button
          type="button"
          className="btn btn-primary"
          disabled={disabled || add.isPending || !suggestions[active]}
          onClick={() => handleSelect(suggestions[active])}
        >
          {add.isPending ? (
            <span className="loading loading-spinner loading-sm" />
          ) : (
            <Trans>Add</Trans>
          )}
        </button>
      </div>
      {add.isError && <FitnessTestError error={add.error} />}
      {open && term.trim().length > 0 && !disabled && (
        <FloatingPortal>
          <div
            {...getFloatingProps()}
            ref={refs.setFloating}
            style={floatingStyles}
            className="bg-base-100 border-base-300 rounded-box max-h-72 w-[min(32rem,calc(100vw-2rem))] overflow-y-auto border p-1 shadow-lg"
          >
            {term.trim() !== debounced ? (
              <div className="skeleton m-2 h-10" />
            ) : !canSearch ? (
              <p className="p-3 text-sm">
                <Trans>Type at least two characters, or a student ID.</Trans>
              </p>
            ) : query.isPending ? (
              <div className="skeleton m-2 h-10" />
            ) : query.isError ? (
              <FitnessTestError
                error={query.error}
                onRetry={() => query.refetch()}
              />
            ) : suggestions.length === 0 ? (
              <p className="p-3 text-sm">
                <Trans>No students found.</Trans>
              </p>
            ) : (
              suggestions.map((student, index) => (
                <button
                  key={student.student_id}
                  type="button"
                  disabled={add.isPending}
                  className={cn(
                    "block w-full rounded px-3 py-2 text-left text-sm",
                    active === index ? "bg-base-200" : "hover:bg-base-200",
                  )}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => handleSelect(student)}
                  onMouseEnter={() => setActive(index)}
                >
                  <span className="block font-medium">
                    {student.student_id} · {student.first_name}{" "}
                    {student.last_name}
                  </span>
                  <span className="text-base-content/60 break-all">
                    {student.email}
                  </span>
                </button>
              ))
            )}
          </div>
        </FloatingPortal>
      )}
    </div>
  );
}
