import { useMe } from "@/api/accounts/user.ts";
import { AuthWall } from "@/components/common/AuthWall.tsx";
import { lazy, Suspense } from "react";
import { AcademicCalendarWidget } from "./AcademicCalendarWidget.tsx";
import { AccountWidget } from "./AccountWidget.tsx";
import { ActivityScheduleSkeleton } from "./ActivitySchedule.tsx";
import { AdvWidget } from "./AdvWidget.tsx";
import { CountdownWidget } from "./CountdownWidget.tsx";
import { NewsWidget } from "@/components/dashboard/news/NewsWidget.tsx";
import Links from "./links/Links.tsx";
import { MusicRoomWidget } from "./MusicRoomWidget.tsx";
import { PwaWidget } from "./PwaWidget.tsx";
import { TelegramReconnectWidget } from "./TelegramReconnectWidget.tsx";

const UpcomingActivityWidgets = lazy(() =>
  import("./UpcomingActivityWidgets.tsx").then(
    ({ UpcomingActivityWidgets }) => ({
      default: UpcomingActivityWidgets,
    }),
  ),
);

export function DashboardPage() {
  const { me } = useMe();

  if (!me) {
    return (
      <div className="flex flex-col gap-64">
        <AuthWall />

        <div className="px-4 py-4">
          <Links />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 px-4 py-4">
      <NewsWidget />
      <AccountWidget />
      <TelegramReconnectWidget />
      <div className="grid gap-4 @3xl/content:grid-cols-2 [&>*:only-child]:col-span-full">
        <CountdownWidget />
        <AcademicCalendarWidget />
      </div>
      <div className="grid gap-4 @3xl/content:grid-cols-2 @6xl/content:grid-cols-[repeat(auto-fit,minmax(0,1fr))] @3xl/content:[&>section:nth-child(3)]:col-span-full @6xl/content:[&>section:nth-child(3)]:col-span-1">
        <Suspense
          fallback={
            <>
              {["calendar", "sports", "bookings"].map((widget) => (
                <section key={widget} className="bg-base-200 rounded-box p-4">
                  <ActivityScheduleSkeleton />
                </section>
              ))}
            </>
          }
        >
          <UpcomingActivityWidgets />
        </Suspense>
      </div>
      <div className="grid gap-4 @4xl/content:grid-cols-2 @7xl/content:grid-cols-3">
        <MusicRoomWidget />
        <PwaWidget />
        <AdvWidget />
      </div>

      <Links />
    </div>
  );
}
