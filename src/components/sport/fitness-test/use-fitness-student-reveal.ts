import { useLayoutEffect, useRef, useState, type RefObject } from "react";

export type FitnessStudentRevealRequest = {
  studentId: number;
  exerciseId: number | undefined;
  highlight: boolean;
};

export function focusFitnessCell(studentId: number, exerciseId: number) {
  const element = document.getElementById(`fitness-${studentId}-${exerciseId}`);
  element?.focus({ preventScroll: true });
  element?.scrollIntoView({
    block: "nearest",
    inline: "nearest",
    behavior: "instant",
  });
  if (element instanceof HTMLInputElement) element.select();
}

export function useFitnessStudentReveal(
  tableRef: RefObject<HTMLTableElement | null>,
  request: FitnessStudentRevealRequest | null,
  rowVisible: boolean,
) {
  const [highlightedStudentIds, setHighlightedStudentIds] = useState<
    ReadonlySet<number>
  >(() => new Set());
  const handledRequest = useRef<FitnessStudentRevealRequest | null>(null);
  const highlightTimers = useRef(
    new Map<number, ReturnType<typeof setTimeout>>(),
  );

  useLayoutEffect(() => {
    const timers = highlightTimers.current;
    return () => {
      for (const timer of timers.values()) clearTimeout(timer);
      timers.clear();
      handledRequest.current = null;
    };
  }, []);

  useLayoutEffect(() => {
    if (!request || !rowVisible || handledRequest.current === request) return;
    const row = tableRef.current?.querySelector<HTMLTableRowElement>(
      `#fitness-student-${request.studentId}`,
    );
    const page = row?.closest<HTMLElement>(
      '[data-scroll-restoration-id="content"]',
    );
    if (!row || !page) return;
    handledRequest.current = request;

    if (request.exerciseId !== undefined)
      focusFitnessCell(request.studentId, request.exerciseId);
    // Scroll the page explicitly, not the table's horizontal overflow container.
    // This runs after the requested row is committed, even if the query cache
    // notification arrives later than the add-student callback.
    page.scrollTo({
      top:
        page.scrollTop +
        row.getBoundingClientRect().top -
        page.getBoundingClientRect().top -
        (page.clientHeight - row.getBoundingClientRect().height) / 2,
      behavior: "instant",
    });

    if (!request.highlight) return;
    const timers = highlightTimers.current;
    setHighlightedStudentIds((current) =>
      new Set(current).add(request.studentId),
    );
    clearTimeout(timers.get(request.studentId));
    timers.set(
      request.studentId,
      setTimeout(() => {
        setHighlightedStudentIds((current) => {
          const next = new Set(current);
          next.delete(request.studentId);
          return next;
        });
        timers.delete(request.studentId);
      }, 5000),
    );
  }, [request, rowVisible, tableRef]);

  return highlightedStudentIds;
}
