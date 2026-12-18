import { useNowMS } from "@/lib/utils/use-now.ts";
import { BookingsWidget, useUpcomingBookings } from "./BookingsWidget.tsx";
import { CalendarWidget } from "./CalendarWidget.tsx";
import { startOfDay } from "./dashboard-activities.ts";
import { SportsWidget, useSportSchedule } from "./SportsWidget.tsx";
import { useDashboardCalendar } from "./useDashboardCalendar.ts";

const CALENDAR_DAYS = 7;

export function UpcomingActivityWidgets() {
  const now = useNowMS(true);
  const day = startOfDay(now);
  const calendar = useDashboardCalendar(day.getTime(), CALENDAR_DAYS);
  const sport = useSportSchedule(now);
  const bookings = useUpcomingBookings(now);
  const isLoading = calendar.isLoading || sport.isLoading || bookings.isLoading;

  return (
    <>
      <CalendarWidget
        now={now}
        day={day}
        days={CALENDAR_DAYS}
        activities={calendar.activities}
        isLoading={isLoading}
      />
      <SportsWidget now={now} schedule={sport} isLoading={isLoading} />
      <BookingsWidget
        now={now}
        upcomingBookings={bookings.upcomingBookings}
        isLoading={isLoading}
      />
    </>
  );
}
