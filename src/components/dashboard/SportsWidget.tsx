import { useMySportAccessToken } from "@/api/helpers/sport-access-token.ts";
import { $sport } from "@/api/sport";
import { parseSportEventDate } from "@/components/sport/sport-calendar-events.ts";
import { sportTrainingTitle } from "@/components/sport/sport-training-label.ts";
import { toScheduleApiDateTime } from "@/components/sport/sport-week-utils.ts";
import { T } from "@/lib/utils/dates.ts";
import { useNowMS } from "@/lib/utils/use-now.ts";
import { useLingui } from "@lingui/react";
import { Link } from "@tanstack/react-router";
import {
  ActivitySchedule,
  ActivityScheduleSkeleton,
} from "./ActivitySchedule.tsx";
import { getUpcomingActivities, startOfDay } from "./dashboard-activities.ts";
import { getDashboardWidgetCopy } from "./dashboard-widget-copy.ts";

export function SportsWidget() {
  const [sportToken] = useMySportAccessToken();
  const { i18n } = useLingui();
  const copy = getDashboardWidgetCopy(i18n.locale);
  const now = useNowMS(true);
  const profile = $sport.useQuery(
    "get",
    "/users/me",
    {},
    { enabled: !!sportToken, retry: 1 },
  );
  const studentId =
    sportToken && profile.data?.student_info ? profile.data.user_id : undefined;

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

  if (sportToken && profile.isSuccess && studentId === undefined) return null;

  const activities = getUpcomingActivities(
    (studentId === undefined ? [] : (schedule.data ?? [])).flatMap((row) => {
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

  const hours = studentId === undefined ? undefined : hoursQuery.data;
  const earnedHours = hours
    ? hours.hours_from_groups + hours.self_sport_hours
    : 0;
  const requiredHours = hours?.required_hours ?? 0;
  const debtHours = hours?.debt ?? 0;
  const deadline =
    studentId !== undefined && semesterQuery.data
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

  const isScheduleLoading = profile.isLoading || schedule.isLoading;
  const areHoursLoading = profile.isLoading || hoursQuery.isLoading;

  return (
    <section className="bg-base-200 rounded-box flex min-w-0 flex-col gap-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <span className="icon-[material-symbols--exercise-outline] text-primary shrink-0 text-3xl" />
          <div>
            <h2 className="text-lg font-semibold">{copy.sports}</h2>
            {deadlineDate && (
              <p className="text-base-content/60 text-sm">
                {deadlineDate} ({copy.daysLeft(daysLeft)})
              </p>
            )}
          </div>
        </div>
        {hours ? (
          <p className="text-sm font-semibold tabular-nums">
            {copy.sportHours(earnedHours, requiredHours, debtHours)}
          </p>
        ) : (
          areHoursLoading && <div className="skeleton h-4 w-24" />
        )}
      </div>
      {activities.length > 0 ? (
        <ActivitySchedule activities={activities} now={now} />
      ) : isScheduleLoading ? (
        <ActivityScheduleSkeleton />
      ) : (
        <p className="text-base-content/60 text-sm">{copy.noSportClasses}</p>
      )}
      <Link
        to="/sport"
        className="text-primary mt-auto flex w-fit items-center gap-1 text-sm font-medium hover:underline"
      >
        {copy.goToSports}
        <span className="icon-[material-symbols--arrow-forward] text-lg" />
      </Link>
    </section>
  );
}
