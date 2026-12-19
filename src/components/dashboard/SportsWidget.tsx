import { useMySportAccessToken } from "@/api/helpers/sport-access-token.ts";
import { $sport } from "@/api/sport";
import { parseSportEventDate } from "@/components/sport/sport-calendar-events.ts";
import { sportTrainingTitle } from "@/components/sport/sport-training-label.ts";
import { toScheduleApiDateTime } from "@/components/sport/sport-week-utils.ts";
import { T } from "@/lib/utils/dates.ts";
import { useLingui } from "@lingui/react";
import { Link } from "@tanstack/react-router";
import { ActivitySchedule } from "./ActivitySchedule.tsx";
import { ActivityWidget } from "./ActivityWidget.tsx";
import { getUpcomingActivities, startOfDay } from "./dashboard-activities.ts";
import { getDashboardWidgetCopy } from "./dashboard-widget-copy.ts";

export function useSportSchedule(now: number) {
  const [sportToken] = useMySportAccessToken();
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

  return {
    activities,
    studentId,
    isLoading: profile.isLoading || schedule.isLoading,
    isProfileLoading: profile.isLoading,
  };
}

export function SportsWidget({
  now,
  schedule: { activities, studentId, isProfileLoading },
  isLoading,
}: {
  now: number;
  schedule: ReturnType<typeof useSportSchedule>;
  isLoading: boolean;
}) {
  const { i18n } = useLingui();
  const copy = getDashboardWidgetCopy(i18n.locale);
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

  const areHoursLoading = isProfileLoading || hoursQuery.isLoading;

  return (
    <ActivityWidget
      showLabel={copy.showSportClasses}
      hideLabel={copy.hideSportClasses}
      renderHeader={(collapsed) => (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <span className="icon-[material-symbols--exercise-outline] text-primary shrink-0 text-3xl" />
            <div>
              <h2 className="text-lg font-semibold">{copy.sports}</h2>
              {!collapsed && deadlineDate && (
                <p className="text-base-content/60 text-sm">
                  {deadlineDate} ({copy.daysLeft(daysLeft)})
                </p>
              )}
            </div>
          </div>
          {!collapsed &&
            (hours ? (
              <p className="text-sm font-semibold tabular-nums">
                {copy.sportHours(earnedHours, requiredHours, debtHours)}
              </p>
            ) : (
              areHoursLoading && <div className="skeleton h-4 w-24" />
            ))}
        </div>
      )}
    >
      <ActivitySchedule
        activities={activities}
        now={now}
        isLoading={isLoading}
        emptyMessage={copy.noSportClasses}
      />
      <Link
        to="/sport"
        className="text-primary mt-auto flex w-fit items-center gap-1 text-sm font-medium hover:underline"
      >
        {copy.goToSports}
        <span className="icon-[material-symbols--arrow-forward] text-lg" />
      </Link>
    </ActivityWidget>
  );
}
