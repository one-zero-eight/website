import { Trans, useLingui } from "@lingui/react/macro";
import { Link } from "@tanstack/react-router";
import { ActivitySchedule } from "./ActivitySchedule.tsx";
import { ActivityWidget } from "./ActivityWidget.tsx";
import {
  getUpcomingActivities,
  type DashboardActivity,
} from "./dashboard-activities.ts";
import { getDashboardWidgetCopy } from "./dashboard-widget-copy.ts";

export function CalendarWidget({
  now,
  day,
  days,
  activities,
  isLoading,
}: {
  now: number;
  day: Date;
  days: number;
  activities: DashboardActivity[];
  isLoading: boolean;
}) {
  const { i18n, t } = useLingui();
  const copy = getDashboardWidgetCopy(i18n.locale);
  const upcoming = getUpcomingActivities(activities, now, 5).map(
    (activity) => ({
      ...activity,
      title: activity.title || t`Untitled event`,
    }),
  );

  const header = (
    <div className="col-span-full flex items-center gap-3 @2xl/calendar:col-span-1">
      <span className="icon-[material-symbols--calendar-month-outline] text-primary shrink-0 text-3xl" />
      <div className="@2xl/calendar:flex @2xl/calendar:items-baseline @2xl/calendar:gap-3">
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
  );

  return (
    <ActivityWidget
      staticLayout="@container/calendar col-span-full grid grid-cols-[1fr_auto] items-center gap-y-4"
      renderHeader={() => header}
      showLabel={t`Show calendar events`}
      hideLabel={t`Hide calendar events`}
    >
      <div className="col-span-full min-w-0">
        <ActivitySchedule
          activities={upcoming}
          now={now}
          isLoading={isLoading}
          emptyMessage={copy.noCalendarEvents(days)}
        />
      </div>
      <Link
        to="/calendar"
        className="text-primary col-span-full flex w-fit items-center gap-1 text-sm font-medium hover:underline @2xl/calendar:col-span-1 @2xl/calendar:col-start-2 @2xl/calendar:row-start-1"
      >
        <Trans>Go to calendar</Trans>
        <span className="icon-[material-symbols--arrow-forward] text-lg" />
      </Link>
    </ActivityWidget>
  );
}
