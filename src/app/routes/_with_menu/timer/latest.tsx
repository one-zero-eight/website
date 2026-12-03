import {
  TIMER_PATHS,
  useLastUsedTimer,
} from "@/components/timer/lib/useLastUsedTimer.ts";
import { createFileRoute, Navigate } from "@tanstack/react-router";

export const Route = createFileRoute("/_with_menu/timer/latest")({
  component: RouteComponent,
});

function RouteComponent() {
  const { lastUsedTimer } = useLastUsedTimer();
  return <Navigate to={TIMER_PATHS[lastUsedTimer]} replace />;
}
