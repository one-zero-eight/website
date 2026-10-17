import { BottomNavigation } from "@/components/layout/BottomNavigation.tsx";
import Sidebar from "@/components/layout/Sidebar.tsx";
import { PomodoroProvider } from "@/components/timer/pomodoro/PomodoroProvider.tsx";
import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/_with_menu")({
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <PomodoroProvider>
      <div className="flex h-full flex-col">
        <div className="flex grow overflow-y-hidden">
          <Sidebar />
          <div
            data-scroll-restoration-id="content"
            className="@container/content flex min-h-full grow flex-col overflow-y-auto"
          >
            <Outlet />
          </div>
        </div>

        <BottomNavigation />
      </div>
    </PomodoroProvider>
  );
}
