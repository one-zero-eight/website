import {
  JobItemState,
  JobKind,
  JobStatus,
  ReleaseState,
  RoomAnswer,
  type SchemaBookingJob,
  type SchemaBookingJobItem,
  type SchemaRoomWindow,
} from "@/api/schedule-assistant/types.ts";
import { cn } from "@/lib/ui/cn";

const JOB_NAMES: Record<JobKind, string> = {
  [JobKind.book]: "Бронирование",
  [JobKind.update]: "Изменение броней",
  [JobKind.cancel]: "Отмена лишних",
};

const FINAL_STATES = new Set<JobItemState>([
  JobItemState.booked,
  JobItemState.cancelled,
  JobItemState.updated,
  JobItemState.skipped,
  JobItemState.error,
]);

function formatMoscow(
  value: string,
  options: Intl.DateTimeFormatOptions,
): string {
  return new Date(value).toLocaleString("ru-RU", {
    ...options,
    timeZone: "Europe/Moscow",
  });
}

function formatWhen(start: string, end?: string): string {
  const from = formatMoscow(start, {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
  if (!end) return from;
  return `${from}–${formatMoscow(end, { hour: "2-digit", minute: "2-digit" })}`;
}

function windowLabel(window: SchemaRoomWindow): string {
  return `${window.room_id}, ${formatWhen(window.start, window.end)}`;
}

function itemPlace(item: SchemaBookingJobItem): string {
  const when = item.start
    ? `${item.recurring ? "серия с " : ""}${formatWhen(item.start)}`
    : "";
  return [when, item.room_id].filter(Boolean).join(" · ");
}

function countAnswers(job: SchemaBookingJob) {
  const answers = job.items
    .map((item) => item.answer)
    .filter((answer): answer is RoomAnswer => answer !== null);
  const count = (answer: RoomAnswer) =>
    answers.filter((value) => value === answer).length;
  return {
    total: answers.length,
    waiting: count(RoomAnswer.waiting),
    accepted: count(RoomAnswer.accepted),
    pendingApproval: count(RoomAnswer.pending_approval),
    declined: count(RoomAnswer.declined),
    noAnswer: count(RoomAnswer.no_answer),
  };
}

function countReleases(job: SchemaBookingJob) {
  const tracked = job.items.filter((item) => item.release !== null);
  return {
    total: tracked.length,
    pending: tracked.filter((item) => item.release === ReleaseState.pending)
      .length,
  };
}

function headline(
  job: SchemaBookingJob,
  done: number,
  waitingAnswers: number,
  pendingReleases: number,
): string {
  const name = JOB_NAMES[job.kind];
  if (job.status === JobStatus.running) {
    return job.stop_requested
      ? `${name}: останавливается…`
      : `${name}: ${done} из ${job.total}`;
  }
  if (waitingAnswers > 0) return `${name}: ждём ответа аудиторий`;
  if (pendingReleases > 0) return `${name}: освобождается прежнее время`;
  if (job.status === JobStatus.stopped) return `${name} остановлено`;
  if (job.status === JobStatus.failed) return `${name} прервано`;
  return `${name} завершено`;
}

function summary(job: SchemaBookingJob): string {
  const { counts } = job;
  const answers = countAnswers(job);
  const done =
    job.kind === JobKind.book
      ? `Создано ${counts.booked}`
      : job.kind === JobKind.update
        ? `Изменено ${counts.updated}`
        : `Отменено ${counts.cancelled}`;
  return [
    done,
    answers.accepted ? `подтверждено ${answers.accepted}` : "",
    answers.pendingApproval ? `ждёт одобрения ${answers.pendingApproval}` : "",
    answers.declined ? `отклонено ${answers.declined}` : "",
    answers.noAnswer ? `без ответа ${answers.noAnswer}` : "",
    answers.waiting ? `ждём ответа ${answers.waiting}` : "",
    counts.error ? `не выполнено ${counts.error}` : "",
    counts.skipped ? `не отправлено ${counts.skipped}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
}

type Note = {
  label: string;
  details?: string;
  tone: string;
  hint?: string;
};

type Problem = { item: SchemaBookingJobItem; notes: Note[] };

function notesOf(item: SchemaBookingJobItem): Note[] {
  if (item.state === JobItemState.error) {
    return [
      {
        label: "Не выполнено",
        details: "обновите обзор и повторите",
        tone: "text-error",
        hint: item.error ?? undefined,
      },
    ];
  }
  if (item.state === JobItemState.skipped) {
    return [{ label: "Не отправлено", tone: "text-base-content/60" }];
  }
  const notes: Note[] = [];
  if (item.answer === RoomAnswer.declined) {
    notes.push({ label: "Аудитория отклонила", tone: "text-error" });
  }
  if (item.answer === RoomAnswer.no_answer) {
    notes.push({ label: "Аудитория не ответила", tone: "text-warning" });
  }
  const held = item.held.map(windowLabel).join("; ") || undefined;
  if (item.release === ReleaseState.held) {
    notes.push({
      label: "Прежнее время не освободилось",
      details: held,
      tone: "text-error",
    });
  }
  return notes;
}

function ReleaseLine({ job }: { job: SchemaBookingJob }) {
  const tracked = job.items.filter((item) => item.release !== null);
  if (tracked.length === 0) return null;
  const released = tracked.filter(
    (item) => item.release === ReleaseState.released,
  ).length;
  const held = tracked.some((item) => item.release === ReleaseState.held);

  return (
    <div className="mt-1 flex flex-col gap-1 text-sm">
      <span className="text-base-content/70">
        Прежнее время освободилось: {released} из {tracked.length}
      </span>
      {held ? (
        <p className="text-error text-xs">
          Попросите администратора Outlook удалить эти брони из календарей
          аудиторий.
        </p>
      ) : null}
    </div>
  );
}

export function BookingJobPanel({
  job,
  pollError,
  stopping,
  followUpError,
  onStop,
  onHide,
}: {
  job: SchemaBookingJob;
  pollError?: string;
  stopping: boolean;
  followUpError?: string;
  onStop: () => void;
  onHide: () => void;
}) {
  const running = job.status === JobStatus.running;
  const done = job.items.filter((item) => FINAL_STATES.has(item.state)).length;
  const problems: Problem[] = job.items
    .map((item) => ({ item, notes: notesOf(item) }))
    .filter((problem) => problem.notes.length > 0);
  const answers = countAnswers(job);
  const releases = countReleases(job);
  // Rooms answer and free vacated times within minutes: that is progress, not a problem.
  const following = !running && (answers.waiting > 0 || releases.pending > 0);
  const followed = answers.total + releases.total;
  const fine =
    job.status === JobStatus.done && problems.length === 0 && !job.error;

  return (
    <section className="border-base-300 bg-base-100 rounded-box @container/job border px-3 py-2.5">
      <div className="flex items-center gap-2">
        {running || following ? (
          <span className="loading loading-spinner loading-sm shrink-0" />
        ) : (
          <span
            className={cn(
              "shrink-0 text-lg",
              fine
                ? "icon-[material-symbols--check-circle-outline] text-success"
                : "icon-[material-symbols--warning-outline] text-warning",
            )}
          />
        )}
        <h2 className="min-w-0 text-sm font-medium">
          {headline(job, done, answers.waiting, releases.pending)}
        </h2>
        {running ? (
          <button
            type="button"
            className="btn btn-ghost btn-sm text-error ml-auto"
            disabled={stopping || job.stop_requested}
            onClick={onStop}
          >
            Остановить
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-ghost btn-sm btn-square ml-auto"
            title="Скрыть"
            onClick={onHide}
          >
            <span className="icon-[material-symbols--close] text-lg" />
          </button>
        )}
      </div>

      {running ? (
        <>
          <progress
            className="progress progress-primary mt-2 w-full"
            value={done}
            max={Math.max(job.total, 1)}
          />
          {job.paused_until ? (
            <p className="text-warning mt-1 text-sm">
              Outlook временно ограничил запросы. Продолжим в{" "}
              {formatMoscow(job.paused_until, {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
              })}
              .
            </p>
          ) : null}
          <p className="text-base-content/60 mt-1 text-xs">
            Страницу можно закрыть — задание продолжится.
            {job.created_by ? ` Запустил ${job.created_by}.` : ""}
          </p>
        </>
      ) : (
        <>
          {following ? (
            <progress
              className="progress progress-primary mt-2 w-full"
              value={followed - answers.waiting - releases.pending}
              max={followed}
            />
          ) : null}
          <p className="text-base-content/70 mt-1 text-sm">{summary(job)}</p>
        </>
      )}

      {!running ? <ReleaseLine job={job} /> : null}

      {followUpError ? (
        <p className="text-warning mt-1 text-xs" title={followUpError}>
          Не удалось узнать ответы аудиторий — повторим через минуту.
        </p>
      ) : null}
      {job.error ? (
        <p className="text-error mt-2 text-sm" title={job.error}>
          Задание прервалось. Обновите обзор, чтобы увидеть, что уже сделано.
        </p>
      ) : null}
      {pollError ? (
        <p className="text-error mt-2 text-sm wrap-break-word">{pollError}</p>
      ) : null}

      {problems.length > 0 ? (
        <ul className="divide-base-300/60 border-base-300/60 mt-2 max-h-72 divide-y overflow-auto border-t">
          {problems.map(({ item, notes }) => (
            <li
              key={item.index}
              className="flex flex-col gap-x-4 py-1.5 text-sm @lg/job:flex-row"
            >
              <span className="flex shrink-0 flex-col gap-0.5 @lg/job:w-60">
                {notes.map((note) => (
                  <span key={note.label}>
                    <span className={note.tone} title={note.hint}>
                      {note.label}
                    </span>
                    {note.details ? (
                      <span className="text-base-content/60 block text-xs">
                        {note.details}
                      </span>
                    ) : null}
                  </span>
                ))}
              </span>
              <span className="min-w-0 wrap-anywhere">
                {item.title}
                <span className="text-base-content/60 block text-xs">
                  {itemPlace(item)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
