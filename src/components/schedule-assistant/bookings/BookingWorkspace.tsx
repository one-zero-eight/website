import { $scheduleAssistant } from "@/api/schedule-assistant/index.ts";
import { formatApiErrorMessage } from "@/api/helpers/create-query-client";
import {
  JobKind,
  JobStatus,
  ReleaseState,
  RoomAnswer,
  type SchemaBookingJob,
  type SchemaBookingReview,
} from "@/api/schedule-assistant/types.ts";
import { Modal } from "@/components/common/Modal.tsx";
import { CopyableTextModal } from "@/components/schedule-assistant/CopyableTextModal.tsx";
import { BookingJobPanel } from "./BookingJobPanel.tsx";
import { BookingUpdates } from "./BookingUpdates.tsx";
import { BookingTree } from "./BookingTree.tsx";
import { BookingStatusLegend } from "./BookingStatusMark.tsx";
import {
  buildConflictModes,
  collectReadySlotIds,
  countStats,
  componentNodeId,
  extraIds,
  EXTRA_NODE_ID,
  formatConflictsText,
  groupSelectedSlotsForConfirm,
  isReadySlot,
  isSplitSelectableSlot,
  programNodeId,
  pruneSelectedIds,
} from "./bookingModel.ts";
import { useTermId } from "@/components/schedule-assistant/terms/TermContext.tsx";
import { useToast } from "@/components/toast";
import { T } from "@/lib/utils/dates";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";

type ConfirmAction = "book" | "cancel-extra";

const FOLLOW_UP_INTERVAL = 60 * T.Sec;
const FIRST_FOLLOW_UP = 15 * T.Sec;

export function BookingWorkspace() {
  const termId = useTermId();
  const termPath = useMemo(
    () => ({ params: { path: { term_id: termId } } }),
    [termId],
  );
  const { showError } = useToast();
  const queryClient = useQueryClient();
  const initializedExpandRef = useRef(false);
  const watchedJobIdsRef = useRef(new Set<string>());

  const { data, isPending, isError, error, refetch, isFetching } =
    $scheduleAssistant.useQuery(
      "get",
      "/terms/{term_id}/bookings/review",
      termPath,
      {
        refetchOnWindowFocus: false,
      },
    );

  const [selectedSlotIds, setSelectedSlotIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [selectedExtraIds, setSelectedExtraIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [expandedConflictIds, setExpandedConflictIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(
    null,
  );
  const [conflictsTextOpen, setConflictsTextOpen] = useState(false);
  const [hiddenJobId, setHiddenJobId] = useState<string | null>(null);
  const lastFollowUpRef = useRef(0);
  const followedJobIdRef = useRef<string | null>(null);

  const currentJobQueryKey = $scheduleAssistant.queryOptions(
    "get",
    "/bookings/jobs/current",
  ).queryKey;
  const {
    data: job,
    isPending: isJobPending,
    isError: isJobError,
    error: jobError,
  } = $scheduleAssistant.useQuery("get", "/bookings/jobs/current", undefined, {
    refetchInterval: (query) =>
      query.state.data?.status === JobStatus.running ? 1.5 * T.Sec : 5 * T.Sec,
  });
  const jobRunning = job?.status === JobStatus.running;

  useEffect(() => {
    if (!data) return;
    const validSlotIds: string[] = [];
    for (const program of data.programs) {
      for (const course of program.courses) {
        for (const component of course.components) {
          for (const slot of component.slots) {
            if (isReadySlot(slot) || isSplitSelectableSlot(slot)) {
              validSlotIds.push(slot.slot_id);
            }
          }
        }
      }
    }
    setSelectedSlotIds((prev) => pruneSelectedIds(prev, validSlotIds));
    setSelectedExtraIds((prev) => pruneSelectedIds(prev, extraIds(data)));
  }, [data]);

  useEffect(() => {
    if (!data || initializedExpandRef.current) return;
    initializedExpandRef.current = true;
    const next = new Set<string>([EXTRA_NODE_ID]);
    for (const program of data.programs) {
      next.add(programNodeId(program.program_id));
      for (const course of program.courses) {
        for (const component of course.components) {
          next.add(
            componentNodeId(
              program.program_id,
              course.course_id,
              component.component_id,
            ),
          );
        }
      }
    }
    setExpandedIds(next);
  }, [data]);

  const stats = useMemo(() => (data ? countStats(data) : null), [data]);
  const readyIds = useMemo(
    () => (data ? collectReadySlotIds(data) : []),
    [data],
  );
  const conflictsText = useMemo(
    () => (data ? formatConflictsText(data) : ""),
    [data],
  );
  const hasActions =
    readyIds.length > 0 ||
    selectedSlotIds.size > 0 ||
    selectedExtraIds.size > 0 ||
    Boolean(stats?.conflict);

  async function handleJobStarted(nextJob: SchemaBookingJob) {
    await queryClient.cancelQueries({ queryKey: currentJobQueryKey });
    setHiddenJobId(null);
    queryClient.setQueryData(currentJobQueryKey, nextJob);
  }

  const { mutate: bookSlots, isPending: isBooking } =
    $scheduleAssistant.useMutation(
      "post",
      "/terms/{term_id}/bookings/jobs/book",
      {
        onSuccess: handleJobStarted,
        onError: (mutationError) => {
          showError(
            "Ошибка бронирования",
            formatApiErrorMessage(mutationError),
          );
        },
      },
    );

  const { mutate: cancelExtras, isPending: isCancelling } =
    $scheduleAssistant.useMutation(
      "post",
      "/terms/{term_id}/bookings/jobs/cancel",
      {
        onSuccess: handleJobStarted,
        onError: (mutationError) => {
          showError("Ошибка отмены", formatApiErrorMessage(mutationError));
        },
      },
    );

  const { mutate: updateBookings, isPending: isUpdating } =
    $scheduleAssistant.useMutation(
      "post",
      "/terms/{term_id}/bookings/jobs/update",
      {
        onSuccess: handleJobStarted,
        onError: (mutationError) => {
          showError(
            "Не удалось обновить брони",
            formatApiErrorMessage(mutationError),
          );
        },
      },
    );

  const { mutate: stopJob, isPending: isStopping } =
    $scheduleAssistant.useMutation("post", "/bookings/jobs/{job_id}/stop", {
      onSuccess: () =>
        queryClient.invalidateQueries({ queryKey: currentJobQueryKey }),
      onError: (mutationError) => {
        showError(
          "Не удалось остановить",
          formatApiErrorMessage(mutationError),
        );
      },
    });

  const {
    mutate: checkJob,
    isPending: isCheckingJob,
    error: followUpError,
    reset: resetFollowUpError,
  } = $scheduleAssistant.useMutation("post", "/bookings/jobs/{job_id}/check", {
    onSuccess: (checkedJob) => {
      resetFollowUpError();
      queryClient.setQueryData(currentJobQueryKey, checkedJob);
    },
  });

  function handleFollowUp(jobId: string) {
    lastFollowUpRef.current = Date.now();
    checkJob({ params: { path: { job_id: jobId } } });
  }

  // Rooms answer and free vacated times minutes after a job: follow them up in the job panel
  // once a minute. Timed by this page's own clock, so a skewed clock can't cause a request loop.
  const followingUp =
    job !== undefined &&
    job !== null &&
    job.status !== JobStatus.running &&
    job.items.some(
      (item) =>
        item.answer === RoomAnswer.waiting ||
        item.release === ReleaseState.pending,
    );
  useEffect(() => {
    if (!job || !followingUp || isCheckingJob) return;
    const lastAttempt = lastFollowUpRef.current;
    const wait =
      lastAttempt === 0
        ? FIRST_FOLLOW_UP
        : Math.max(0, lastAttempt + FOLLOW_UP_INTERVAL - Date.now());
    const timer = setTimeout(() => handleFollowUp(job.job_id), wait);
    return () => clearTimeout(timer);
    // handleFollowUp only reads refs and a stable mutate.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job, followingUp, isCheckingJob]);

  // Once the rooms have answered, the course list shows their answers too.
  useEffect(() => {
    if (!job) return;
    if (followingUp) {
      followedJobIdRef.current = job.job_id;
      return;
    }
    if (followedJobIdRef.current !== job.job_id) return;
    followedJobIdRef.current = null;
    void queryClient.invalidateQueries({
      queryKey: $scheduleAssistant.queryOptions(
        "get",
        "/terms/{term_id}/bookings/review",
        termPath,
      ).queryKey,
    });
  }, [queryClient, job, followingUp, termPath]);

  // When a job this page saw running ends, refresh the review. The panel shows the outcome.
  useEffect(() => {
    if (!job) return;
    const watched = watchedJobIdsRef.current;
    if (job.status === JobStatus.running) {
      watched.add(job.job_id);
      return;
    }
    if (!watched.delete(job.job_id)) return;

    if (job.kind === JobKind.book) setSelectedSlotIds(new Set());
    if (job.kind === JobKind.cancel) setSelectedExtraIds(new Set());
    void queryClient.invalidateQueries({
      queryKey: $scheduleAssistant.queryOptions(
        "get",
        "/terms/{term_id}/bookings/review",
        termPath,
      ).queryKey,
    });
  }, [queryClient, job, termPath]);

  const busy =
    isBooking ||
    isCancelling ||
    isUpdating ||
    jobRunning ||
    isJobPending ||
    isJobError;

  const jobPanel =
    job && job.job_id !== hiddenJobId ? (
      <BookingJobPanel
        job={job}
        pollError={isJobError ? formatApiErrorMessage(jobError) : undefined}
        stopping={isStopping}
        followUpError={
          followUpError ? formatApiErrorMessage(followUpError) : undefined
        }
        onStop={() => stopJob({ params: { path: { job_id: job.job_id } } })}
        onHide={() => setHiddenJobId(job.job_id)}
      />
    ) : isJobError ? (
      <p className="text-error text-sm wrap-break-word">
        Не удалось загрузить задание: {formatApiErrorMessage(jobError)}
      </p>
    ) : null;

  function handleToggleExpanded(id: string) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function handleToggleSlots(ids: string[], selected: boolean) {
    setSelectedSlotIds((prev) => {
      const next = new Set(prev);
      for (const id of ids) {
        if (selected) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  }

  function handleToggleExtras(ids: string[], selected: boolean) {
    setSelectedExtraIds((prev) => {
      const next = new Set(prev);
      for (const id of ids) {
        if (selected) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  }

  function handleToggleConflictDetails(slotId: string) {
    setExpandedConflictIds((prev) => {
      const next = new Set(prev);
      if (next.has(slotId)) next.delete(slotId);
      else next.add(slotId);
      return next;
    });
  }

  function handleConfirm() {
    if (!data || busy || confirmAction === null) return;
    if (confirmAction === "book") {
      bookSlots({
        ...termPath,
        body: {
          slot_ids: [...selectedSlotIds],
          conflict_modes: buildConflictModes(data, selectedSlotIds),
        },
      });
    } else {
      cancelExtras({ ...termPath, body: { extra_ids: [...selectedExtraIds] } });
    }
    setConfirmAction(null);
  }

  if (isPending) {
    return (
      <div className="flex w-full flex-col gap-3 p-4">
        {jobPanel}
        <h1 className="text-xl font-semibold">Бронирование</h1>
        <div className="skeleton h-10 w-full" />
        <div className="skeleton h-24 w-full" />
        <div className="skeleton h-24 w-full" />
        <div className="skeleton h-24 w-full" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex w-full flex-col gap-3 p-4">
        {jobPanel}
        <h1 className="text-xl font-semibold">Бронирование</h1>
        <p className="text-error">{formatApiErrorMessage(error)}</p>
        <button
          type="button"
          className="btn btn-ghost self-start"
          onClick={() => refetch()}
        >
          Повторить
        </button>
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col gap-4 p-4">
      {jobPanel}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-xl font-semibold">Бронирование</h1>
          {stats ? (
            <BookingStatusLegend
              stats={stats}
              extraCount={data.extra_auto_bookings.length}
            />
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isFetching || isBooking || isCancelling ? (
            <span className="loading loading-spinner loading-sm" />
          ) : null}
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={isFetching}
            onClick={() => {
              void queryClient.invalidateQueries({
                queryKey: currentJobQueryKey,
              });
              void refetch();
            }}
          >
            <span className="icon-[material-symbols--refresh] text-lg" />
            Обновить
          </button>
        </div>
      </div>

      {hasActions ? (
        <div className="flex flex-wrap items-center gap-2">
          {selectedSlotIds.size > 0 ? (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={busy}
              onClick={() => setConfirmAction("book")}
            >
              {isBooking ? (
                <span className="loading loading-spinner loading-sm" />
              ) : null}
              Забронировать ({selectedSlotIds.size})
            </button>
          ) : null}
          {selectedExtraIds.size > 0 ? (
            <button
              type="button"
              className="btn btn-warning btn-sm"
              disabled={busy}
              onClick={() => setConfirmAction("cancel-extra")}
            >
              {isCancelling ? (
                <span className="loading loading-spinner loading-sm" />
              ) : null}
              Отменить лишние ({selectedExtraIds.size})
            </button>
          ) : null}
          {readyIds.length > selectedSlotIds.size ? (
            <button
              type="button"
              className="btn btn-sm"
              disabled={busy}
              onClick={() => handleToggleSlots(readyIds, true)}
            >
              Выбрать все готовые ({readyIds.length})
            </button>
          ) : null}
          {selectedSlotIds.size > 0 || selectedExtraIds.size > 0 ? (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={busy}
              onClick={() => {
                setSelectedSlotIds(new Set());
                setSelectedExtraIds(new Set());
              }}
            >
              Сбросить выбор
            </button>
          ) : null}
          {stats?.conflict ? (
            <button
              type="button"
              className="btn btn-ghost btn-sm ml-auto"
              disabled={isFetching}
              onClick={() => setConflictsTextOpen(true)}
            >
              <span className="icon-[material-symbols--content-copy-outline] text-lg" />
              Список конфликтов
            </button>
          ) : null}
        </div>
      ) : null}

      <BookingUpdates
        kind="placement"
        updates={data.updates}
        disabled={busy}
        applying={isUpdating}
        onApply={(updateIds) =>
          updateBookings({ ...termPath, body: { update_ids: updateIds } })
        }
      />

      {data.programs.length === 0 && data.extra_auto_bookings.length === 0 ? (
        <div className="border-base-300 bg-base-100 rounded-box flex min-h-48 items-center justify-center border p-6 text-center">
          <p className="text-base-content/70 text-sm">
            Нет слотов для бронирования.
          </p>
        </div>
      ) : (
        <BookingTree
          review={data}
          expandedIds={expandedIds}
          selectedSlotIds={selectedSlotIds}
          selectedExtraIds={selectedExtraIds}
          expandedConflictIds={expandedConflictIds}
          disabled={busy}
          onToggleExpanded={handleToggleExpanded}
          onToggleSlots={handleToggleSlots}
          onToggleExtras={handleToggleExtras}
          onToggleConflictDetails={handleToggleConflictDetails}
        />
      )}

      <BookingUpdates
        kind="invitations"
        updates={data.invitations}
        disabled={busy || isFetching}
        applying={isUpdating}
        onApply={(updateIds) =>
          updateBookings({ ...termPath, body: { update_ids: updateIds } })
        }
      />

      <CopyableTextModal
        open={conflictsTextOpen}
        text={conflictsText}
        title="Список конфликтов"
        copiedDescription="Текст конфликтов скопирован"
        onOpenChange={setConflictsTextOpen}
      />

      <ConfirmModal
        open={confirmAction !== null}
        action={confirmAction}
        disabled={busy}
        review={data}
        selectedSlotIds={selectedSlotIds}
        selectedExtraIds={selectedExtraIds}
        onOpenChange={(open) => {
          if (!open) setConfirmAction(null);
        }}
        onConfirm={handleConfirm}
      />
    </div>
  );
}

function ConfirmModal({
  open,
  action,
  disabled,
  review,
  selectedSlotIds,
  selectedExtraIds,
  onOpenChange,
  onConfirm,
}: {
  open: boolean;
  action: ConfirmAction | null;
  disabled: boolean;
  review: SchemaBookingReview;
  selectedSlotIds: ReadonlySet<string>;
  selectedExtraIds: ReadonlySet<string>;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}) {
  const lastActionRef = useRef<ConfirmAction>("book");
  if (action !== null) lastActionRef.current = action;
  const isBook = (action ?? lastActionRef.current) === "book";
  const extraLabels = isBook
    ? []
    : review.extra_auto_bookings
        .filter((item) => selectedExtraIds.has(item.extra_id))
        .map((item) => ({ id: item.extra_id, label: item.label }));
  const extraPreview = extraLabels.slice(0, 12);
  const extraRest = extraLabels.length - extraPreview.length;
  const bookGroups = isBook
    ? groupSelectedSlotsForConfirm(review, selectedSlotIds)
    : [];

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={isBook ? "Забронировать слоты?" : "Отменить лишние бронирования?"}
    >
      <p className="text-base-content/80 text-sm">
        {isBook
          ? `Будет забронировано слотов: ${selectedSlotIds.size}. Приглашения преподавателям можно отправить отдельно в разделе «Приглашения».`
          : `Будет отменено: ${selectedExtraIds.size}`}
      </p>
      {isBook ? (
        <div className="mt-2 max-h-64 overflow-auto text-sm">
          {bookGroups.map((course) => (
            <div key={course.courseId} className="mt-2 first:mt-0">
              <p className="font-medium">{course.course}</p>
              {course.groups.map((group) => (
                <div key={group.groupId} className="mt-1 pl-2">
                  <p className="text-base-content/70">{group.group}</p>
                  <ul className="pl-2">
                    {group.slots.map((slot) => (
                      <li
                        key={slot.id}
                        className="text-base-content/80 py-0.5 wrap-break-word"
                      >
                        {slot.when}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ))}
        </div>
      ) : (
        <>
          <ul className="mt-2 max-h-64 overflow-auto text-sm">
            {extraPreview.map((item) => (
              <li
                key={item.id}
                className="text-base-content/80 py-0.5 wrap-break-word"
              >
                {item.label}
              </li>
            ))}
          </ul>
          {extraRest > 0 ? (
            <p className="text-base-content/60 mt-1 text-sm">
              и ещё {extraRest}
            </p>
          ) : null}
        </>
      )}
      <div className="mt-3 flex justify-end gap-2">
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => onOpenChange(false)}
        >
          Отмена
        </button>
        <button
          type="button"
          className={isBook ? "btn btn-primary" : "btn btn-warning"}
          disabled={disabled}
          onClick={onConfirm}
        >
          {isBook ? "Забронировать" : "Отменить лишние"}
        </button>
      </div>
    </Modal>
  );
}
