export type DashboardActivity = {
  id: string;
  title: string;
  start: Date;
  end: Date;
  location?: string;
  allDay?: boolean;
};

export function startOfDay(value: Date | number) {
  const day = new Date(value);
  day.setHours(0, 0, 0, 0);
  return day;
}

export function getUpcomingActivities<Activity extends DashboardActivity>(
  activities: Activity[],
  now: number,
  limit: number,
) {
  const upcoming = activities
    .filter(({ start, end }) => end > start && end.getTime() > now)
    .sort(
      (a, b) =>
        Number(!!a.allDay) - Number(!!b.allDay) ||
        a.start.getTime() - b.start.getTime(),
    );

  return upcoming
    .slice(0, limit)
    .sort((a, b) => a.start.getTime() - b.start.getTime());
}
