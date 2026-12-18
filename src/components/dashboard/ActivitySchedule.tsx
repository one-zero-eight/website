import { cn } from "@/lib/ui/cn";
import { clockTime } from "@/lib/utils/dates.ts";
import { useLingui } from "@lingui/react";
import { Trans } from "@lingui/react/macro";
import type { ReactNode } from "react";
import { type DashboardActivity, startOfDay } from "./dashboard-activities.ts";
import { getDashboardWidgetCopy } from "./dashboard-widget-copy.ts";

export function ActivitySchedule<Activity extends DashboardActivity>({
  activities,
  now,
  isLoading,
  emptyMessage,
  renderTitle = (activity) => activity.title,
}: {
  activities: Activity[];
  now: number;
  isLoading: boolean;
  emptyMessage: string;
  renderTitle?: (activity: Activity) => ReactNode;
}) {
  const { i18n } = useLingui();

  if (activities.length === 0) {
    return isLoading ? (
      <ActivityScheduleSkeleton />
    ) : (
      <p className="text-base-content/60 text-sm">{emptyMessage}</p>
    );
  }

  const copy = getDashboardWidgetCopy(i18n.locale);
  const today = startOfDay(now);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const byDay = new Map<number, Activity[]>();
  for (const activity of activities) {
    const day = startOfDay(activity.start).getTime();
    const group = byDay.get(day) ?? [];
    group.push(activity);
    byDay.set(day, group);
  }

  return (
    <div className="flex flex-col gap-3">
      {Array.from(byDay, ([day, group]) => {
        const date = new Date(day).toLocaleDateString(i18n.locale, {
          weekday: "short",
          month: "long",
          day: "numeric",
        });
        const label =
          day === today.getTime()
            ? copy.today(date)
            : day === tomorrow.getTime()
              ? copy.tomorrow(date)
              : date;

        return (
          <div key={day} className="flex flex-col gap-2">
            <p className="border-base-content/20 text-base-content/60 border-b pb-2 text-sm">
              {label}
            </p>
            <ul className="flex flex-col gap-3">
              {group.map((activity) => {
                const inProgress =
                  activity.start.getTime() <= now &&
                  now < activity.end.getTime();
                return (
                  <li
                    key={activity.id}
                    className={cn(
                      "flex flex-col gap-0.5 border-l-2 pl-3",
                      inProgress ? "border-error" : "border-primary",
                    )}
                  >
                    <span
                      className={cn(
                        "font-semibold tabular-nums",
                        inProgress && "text-error",
                      )}
                    >
                      {activity.allDay ? (
                        <Trans>All day</Trans>
                      ) : (
                        `${clockTime(activity.start)}–${clockTime(activity.end)}`
                      )}
                    </span>
                    <span className="text-sm wrap-anywhere">
                      {renderTitle(activity)}
                    </span>
                    {activity.location && (
                      <span className="text-base-content/60 text-sm wrap-anywhere">
                        {activity.location}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

export function ActivityScheduleSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      <div className="skeleton h-5 w-36" />
      {[0, 1, 2].map((index) => (
        <div key={index} className="flex flex-col gap-2 py-1">
          <div className="skeleton h-4 w-3/4" />
          <div className="skeleton h-3 w-1/2" />
        </div>
      ))}
    </div>
  );
}
