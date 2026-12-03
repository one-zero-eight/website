import { PomodoroContext } from "./lib/pomodoroContext";
import { useLastUsedTimer } from "@/components/timer/lib/useLastUsedTimer";
import { usePomodoro } from "./lib/usePomodoro";
import { usePomodoroAlerts } from "./lib/usePomodoroAlerts";

// Lives above the router so the timer keeps running across route changes.
export function PomodoroProvider({ children }: { children: React.ReactNode }) {
  const alerts = usePomodoroAlerts();
  const { setLastUsedTimer } = useLastUsedTimer();
  const pomodoro = usePomodoro({
    onTimeUp: (nextMode) => {
      alerts.notifyTimeUp(nextMode);
      setLastUsedTimer("pomodoro");
    },
  });

  return <PomodoroContext value={pomodoro}>{children}</PomodoroContext>;
}
