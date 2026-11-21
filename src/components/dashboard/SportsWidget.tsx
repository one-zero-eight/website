import { useMySportAccessToken } from "@/api/helpers/sport-access-token.ts";
import { $sport } from "@/api/sport";
import { parseSportEventDate } from "@/components/sport/sport-calendar-events.ts";
import { sportTrainingTitle } from "@/components/sport/sport-training-label.ts";
import { toScheduleApiDateTime } from "@/components/sport/sport-week-utils.ts";
import { T } from "@/lib/utils/dates.ts";
import { useNowMS } from "@/lib/utils/use-now.ts";
import { Plural, Trans, useLingui } from "@lingui/react/macro";
import { Link } from "@tanstack/react-router";
import {
  ActivitySchedule,
  ActivityScheduleSkeleton,
} from "./ActivitySchedule.tsx";
import { getUpcomingActivities, startOfDay } from "./dashboard-activities.ts";
import { WidgetLoadError } from "./WidgetLoadError.tsx";

export function SportsWidget() {
  const [sportToken] = useMySportAccessToken();
  if (!sportToken) return null;
  return <SportScheduleWidget />;
}

function SportScheduleWidget() {
  const { i18n } = useLingui();
  const now = useNowMS(true);
  const profile = $sport.useQuery("get", "/users/me", {}, { retry: 1 });
  const studentId = profile.data?.student_info
    ? profile.data.user_id
    : undefined;

  const start = startOfDay(now);
  const end = new Date(start);
  start.setDate(start.getDate() - 1);
  end.setDate(end.getDate() + 8);
  const schedule = $sport.useQuery(
    "get",
    "/users/me/schedule",
    {
      params: {
        query: {
          start: toScheduleApiDateTime(start),
          end: toScheduleApiDateTime(end),
        },
      },
    },
    { enabled: studentId !== undefined, refetchInterval: T.Min },
  );
  const hoursQuery = $sport.useQuery(
    "get",
    "/students/{student_id}/hours-summary",
    { params: { path: { student_id: studentId ?? 0 } } },
    { enabled: studentId !== undefined },
  );
  const semesterQuery = $sport.useQuery(
    "get",
    "/semesters/current",
    {},
    { enabled: studentId !== undefined },
  );

  if (profile.isSuccess && studentId === undefined) return null;

  const activities = getUpcomingActivities(
    (schedule.data ?? []).flatMap((row) => {
      const { training } = row;
      if (!row.checked_in || training.max_checkins <= 0) return [];
      return [
        {
          id: String(training.id),
          title: sportTrainingTitle(row),
          start: parseSportEventDate(training.start),
          end: parseSportEventDate(training.end),
          allDay: training.is_all_day,
          location: training.training_location?.name,
        },
      ];
    }),
    now,
    3,
  );

  const hours = hoursQuery.data;
  const earnedHours = hours
    ? hours.hours_from_groups + hours.self_sport_hours
    : 0;
  const requiredHours = hours?.required_hours ?? 0;
  const debtHours = hours?.debt ?? 0;
  const deadline = semesterQuery.data
    ? new Date(semesterQuery.data.end)
    : undefined;
  const daysLeft = deadline
    ? Math.max(0, Math.ceil((deadline.getTime() - now) / T.Day))
    : 0;
  const deadlineDate = deadline?.toLocaleDateString(i18n.locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const queries =
    studentId === undefined
      ? [profile]
      : [profile, hoursQuery, semesterQuery, schedule];
  const hasError = queries.some((query) => query.isError);
  const isFetching = queries.some((query) => query.isFetching);

  return (
    <section className="bg-base-200 rounded-box flex min-w-0 flex-col gap-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <span className="icon-[material-symbols--exercise-outline] text-primary shrink-0 text-3xl" />
          <div>
            <h2 className="text-lg font-semibold">
              <Trans>Sports</Trans>
            </h2>
            {deadlineDate && (
              <p className="text-base-content/60 text-sm">
                <Trans>
                  {deadlineDate} (
                  <Plural
                    value={daysLeft}
                    one="# day left"
                    other="# days left"
                  />
                  )
                </Trans>
              </p>
            )}
          </div>
        </div>
        {hours ? (
          <p className="text-sm font-semibold tabular-nums">
            {debtHours > 0 ? (
              <Trans>
                {earnedHours} / {requiredHours} + {debtHours} (debt) hours
              </Trans>
            ) : (
              <Trans>
                {earnedHours} / {requiredHours} hours
              </Trans>
            )}
          </p>
        ) : (
          !hasError &&
          hoursQuery.isPending && <div className="skeleton h-4 w-24" />
        )}
      </div>
      {hasError && (
        <WidgetLoadError
          isFetching={isFetching}
          onRetry={() =>
            void Promise.all(queries.map((query) => query.refetch()))
          }
        >
          <Trans>Some sport data could not be loaded.</Trans>
        </WidgetLoadError>
      )}
      {activities.length > 0 ? (
        <ActivitySchedule activities={activities} now={now} />
      ) : profile.isPending ||
        (studentId !== undefined && schedule.isPending) ? (
        <ActivityScheduleSkeleton />
      ) : (
        !schedule.isError &&
        !profile.isError && (
          <p className="text-base-content/60 text-sm">
            <Trans>No upcoming sport check-ins.</Trans>
          </p>
        )
      )}
      <Link
        to="/sport"
        className="text-primary mt-auto flex w-fit items-center gap-1 text-sm font-medium hover:underline"
      >
        <Trans>Go to Sports</Trans>
        <span className="icon-[material-symbols--arrow-forward] text-lg" />
      </Link>
    </section>
  );
}
