import "@/locales/lib";
import { useMe } from "@/api/accounts/user.ts";
import { AppUpdatePrompt } from "@/service-worker/page/AppUpdatePrompt.tsx";
import { AuthManager } from "@/api/helpers/AuthManager.tsx";
import { PwaPromptProvider } from "@/app/pwa-prompt.tsx";
import { queryClient } from "@/app/query-client.ts";
import { UserInfoTracker } from "@/app/tracking/UserInfoTracker.tsx";
import { YandexMetrika } from "@/app/tracking/YandexMetrika.tsx";
import { PomodoroProvider } from "@/components/timer/pomodoro/PomodoroProvider.tsx";
import { ToastContainer, ToastProvider } from "@/components/toast";
import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { Register, RouterProvider } from "@tanstack/react-router";
import { useEffect } from "react";
import { useTheme } from "@/lib/ui/use-theme.ts";

// Root app component
export function App({ router }: { router: Register["router"] }) {
  return (
    <I18nProvider i18n={i18n}>
      <QueryClientProvider client={queryClient}>
        <PwaPromptProvider>
          <ToastProvider>
            <PomodoroProvider>
              <AppRouter router={router} />
            </PomodoroProvider>
            <AppUpdatePrompt />
            <ToastContainer />
          </ToastProvider>
        </PwaPromptProvider>

        <YandexMetrika />
        <UserInfoTracker />
        <ThemeChanger />
        <AuthManager />
      </QueryClientProvider>
    </I18nProvider>
  );
}

// Router provider with context values
function AppRouter({ router }: { router: Register["router"] }) {
  const { me } = useMe();
  return <RouterProvider router={router} context={{ isAuthenticated: !!me }} />;
}

// Helper to change the theme class in <html> element
function ThemeChanger() {
  const { isDarkMode } = useTheme();
  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDarkMode);
    document.documentElement.dataset.theme = isDarkMode ? "dark" : "light";
  }, [isDarkMode]);
  return null;
}
