import { $accounts } from "@/api/accounts";
import { navigateToSignIn } from "@/api/accounts/sign-in.tsx";
import { useMyAccessToken } from "@/api/helpers/access-token.ts";
import { formatApiErrorMessage } from "@/api/helpers/create-query-client.ts";
import { $scheduleAssistant } from "@/api/schedule-assistant";
import {
  TermStatus,
  type TermStatus as TermStatusType,
} from "@/api/schedule-assistant/types.ts";
import {
  TermGate,
  useTerm,
} from "@/components/schedule-assistant/terms/TermContext.tsx";
import { TermSelect } from "@/components/schedule-assistant/terms/TermSelect.tsx";
import { Trans, useLingui } from "@lingui/react/macro";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { TimetableViewer } from "./TimetableWorkspace.tsx";
import { publicTimetableConfig } from "./publicTimetableConfig.ts";
import type { PersonalLessonsState } from "./TimetableSidebarMenu.tsx";
import { resolvePersonalInstructorId } from "./timetablePersonalization.ts";

const NO_GROUPS: string[] = [];

export function PublicTimetablePage({
  focusMeetingId,
  urlTermId,
  onSelectTerm,
}: {
  focusMeetingId?: string;
  urlTermId: string | undefined;
  onSelectTerm: (termId: string) => void;
}) {
  const { t } = useLingui();
  return (
    <TermGate
      urlTermId={urlTermId}
      onSelectTerm={onSelectTerm}
      emptyState={
        <p className="text-base-content/70 m-auto p-8 text-center">
          <Trans>The timetable is not published yet.</Trans>
        </p>
      }
      notFoundMessage={t`The term from the link was not found.`}
      selectDefaultLabel={t`Open the current term`}
    >
      <PublicTermTimetable focusMeetingId={focusMeetingId} />
    </TermGate>
  );
}

function PublicTermControl() {
  const { t } = useLingui();
  const term = useTerm();
  const statusLabels: Record<TermStatusType, string> = {
    [TermStatus.hidden]: t`hidden`,
    [TermStatus.preliminary]: t`preliminary`,
    [TermStatus.published]: t`published`,
  };
  return (
    <div className="flex shrink-0 items-center gap-2">
      <TermSelect
        statusLabel={(status) => statusLabels[status]}
        className="w-40"
      />
      {term.status === TermStatus.preliminary ? (
        <span
          className="badge badge-warning badge-sm"
          title={t`The timetable is preliminary and may change`}
        >
          <Trans>Preliminary</Trans>
        </span>
      ) : null}
    </div>
  );
}

function PublicTermTimetable({ focusMeetingId }: { focusMeetingId?: string }) {
  const { t } = useLingui();
  const term = useTerm();
  const termPath = { params: { path: { term_id: term.id } } };
  const timetable = $scheduleAssistant.useQuery(
    "get",
    "/terms/{term_id}/timetable",
    termPath,
  );
  const { data: me } = $accounts.useQuery("get", "/users/me");
  const [token] = useMyAccessToken();
  const scheduleAssistantMeQuery = $scheduleAssistant.useQuery(
    "get",
    "/me",
    {},
    { enabled: !!token },
  );
  const scheduleAssistantMe = scheduleAssistantMeQuery.data;
  const groupsOptions = $scheduleAssistant.queryOptions(
    "get",
    "/terms/{term_id}/me/student-groups",
    termPath,
  );
  const personalGroups = useQuery({
    // Identity is part of the cache key, so changing users never reuses old groups.
    queryKey: ["public-timetable-groups", term.id, me?.id ?? null],
    queryFn: (context) =>
      groupsOptions.queryFn({ ...context, queryKey: groupsOptions.queryKey }),
    enabled: !!me && !!token,
    retry: false,
  });
  const config = useMemo(
    () => (timetable.data ? publicTimetableConfig(timetable.data) : null),
    [timetable.data],
  );
  const groups = me && token ? (personalGroups.data ?? NO_GROUPS) : NO_GROUPS;
  const userEmail = scheduleAssistantMe?.email ?? null;
  const personalInstructorId = useMemo(
    () => (config ? resolvePersonalInstructorId(config, userEmail) : undefined),
    [config, userEmail],
  );
  const showComposerLink = !!scheduleAssistantMe?.is_moderator;

  const personalLessons = useMemo((): PersonalLessonsState => {
    if (!me) {
      return {
        kind: "guest",
        onSignIn: () => navigateToSignIn(window.location.href),
      };
    }
    if (personalGroups.isError) {
      return {
        kind: "error",
        message: formatApiErrorMessage(personalGroups.error),
        onRetry: () => void personalGroups.refetch(),
      };
    }
    if (personalGroups.isPending) {
      return { kind: "pending" };
    }
    // Instructor identity comes from /me; wait only when groups alone are empty.
    if (
      !groups.length &&
      token &&
      !scheduleAssistantMeQuery.isFetched &&
      !scheduleAssistantMeQuery.isError
    ) {
      return { kind: "pending" };
    }
    if (!groups.length && !personalInstructorId) {
      return { kind: "empty" };
    }
    return { kind: "ready" };
  }, [
    me,
    personalGroups,
    token,
    scheduleAssistantMeQuery.isFetched,
    scheduleAssistantMeQuery.isError,
    groups.length,
    personalInstructorId,
  ]);

  if (timetable.isPending) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-3 p-4">
        <div className="skeleton h-10 w-full" />
        <div className="skeleton min-h-64 flex-1" />
      </div>
    );
  }

  if (timetable.isError) {
    const errorMessage = formatApiErrorMessage(timetable.error);
    return (
      <div className="alert alert-error m-4 flex flex-wrap gap-2">
        <span>{t`Failed to load the timetable: ${errorMessage}`}</span>
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => void timetable.refetch()}
        >
          <Trans>Retry</Trans>
        </button>
      </div>
    );
  }

  return (
    <TimetableViewer
      mode="view"
      config={config!}
      personalGroups={groups}
      personalLessons={personalLessons}
      userEmail={userEmail}
      sidebarAction={showComposerLink ? "composer" : undefined}
      showDashboardBack
      termControl={<PublicTermControl />}
      focusMeetingId={focusMeetingId}
    />
  );
}
