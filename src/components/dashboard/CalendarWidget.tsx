import { useNowMS } from "@/lib/utils/use-now.ts";
import { Trans, useLingui } from "@lingui/react/macro";
import { Link } from "@tanstack/react-router";
import {
  ActivitySchedule,
  ActivityScheduleSkeleton,
} from "./ActivitySchedule.tsx";
import { getUpcomingActivities, startOfDay } from "./dashboard-activities.ts";
import { getDashboardWidgetCopy } from "./dashboard-widget-copy.ts";
import { useDashboardCalendar } from "./useDashboardCalendar.ts";
import { WidgetLoadError } from "./WidgetLoadError.tsx";

export function CalendarWidget() {
  const { i18n, t } = useLingui();
  const copy = getDashboardWidgetCopy(i18n.locale);
  const now = useNowMS(true);
  const day = startOfDay(now);
  const days = 7;
  const { activities, isPending, isError, isFetching, refetch } =
    useDashboardCalendar(day.getTime(), days);
  const upcoming = getUpcomingActivities(activities, now, 5).map(
    (activity) => ({
      ...activity,
      title: activity.title || t`Untitled event`,
    }),
  );

  return (
    <section className="bg-base-200 rounded-box flex min-w-0 flex-col gap-4 p-4">
      <div className="flex items-center gap-3">
        <span className="icon-[material-symbols--calendar-month-outline] text-primary shrink-0 text-3xl" />
        <div>
          <h2 className="text-lg font-semibold">
            <Trans>Calendar</Trans>
          </h2>
          <p className="text-base-content/60 text-sm">
            {day.toLocaleDateString(i18n.locale, {
              weekday: "short",
              month: "short",
              day: "numeric",
            })}
          </p>
        </div>
      </div>
      {upcoming.length > 0 ? (
        <ActivitySchedule activities={upcoming} now={now} />
      ) : isPending ? (
        <ActivityScheduleSkeleton />
      ) : isError ? (
        <WidgetLoadError isFetching={isFetching} onRetry={() => void refetch()}>
          {copy.calendarLoadError}
        </WidgetLoadError>
      ) : (
        <p className="text-base-content/60 text-sm">
          {copy.noCalendarEvents(days)}
        </p>
      )}
      <Link
        to="/calendar"
        className="text-primary mt-auto flex w-fit items-center gap-1 text-sm font-medium hover:underline"
      >
        <Trans>Go to calendar</Trans>
        <span className="icon-[material-symbols--arrow-forward] text-lg" />
      </Link>
    </section>
  );
}
