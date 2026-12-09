import { useMyAccessToken } from "@/api/helpers/access-token.ts";
import { RequireAuth } from "@/components/common/AuthWall.tsx";
import { InstructorPreferencesEditor } from "@/components/schedule-assistant/preferences/InstructorPreferencesEditor.tsx";
import {
  PREFERENCES_COPY,
  readStoredPreferencesLocale,
} from "@/components/schedule-assistant/preferences/preferencesI18n.ts";
import {
  TermGate,
  useTermContext,
} from "@/components/schedule-assistant/terms/TermContext.tsx";
import { TermSelect } from "@/components/schedule-assistant/terms/TermSelect.tsx";
import { useSelectTermInUrl } from "@/components/schedule-assistant/terms/useSelectTermInUrl.ts";
import { Helmet } from "@dr.pogodin/react-helmet";
import { createLazyFileRoute, getRouteApi } from "@tanstack/react-router";
import type { PropsWithChildren } from "react";

export const Route = createLazyFileRoute(
  "/schedule-assistant/for-instructors/",
)({
  component: ForInstructorsRoute,
});

function RequireAccessToken({ children }: PropsWithChildren) {
  const [token] = useMyAccessToken();
  if (!token) {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center p-8">
        <span className="loading loading-spinner loading-lg" />
      </div>
    );
  }
  return children;
}

const scheduleAssistantRoute = getRouteApi("/schedule-assistant");

function MyPreferencesEditor() {
  const { term, terms } = useTermContext();
  const copy = PREFERENCES_COPY[readStoredPreferencesLocale()];
  return (
    <InstructorPreferencesEditor
      mode="me"
      termId={term.id}
      termControl={
        terms.length > 1 ? (
          <TermSelect
            statusLabel={(status) => copy.termStatus[status]}
            className="mt-2 w-full sm:w-64"
          />
        ) : undefined
      }
    />
  );
}

function MyPreferences() {
  const { term } = scheduleAssistantRoute.useSearch();
  const selectTermInUrl = useSelectTermInUrl();
  const copy = PREFERENCES_COPY[readStoredPreferencesLocale()];
  // A link from moderators names its term, which may still be hidden from the term list.
  if (term) return <InstructorPreferencesEditor mode="me" termId={term} />;
  return (
    <TermGate
      urlTermId={term}
      onSelectTerm={selectTermInUrl}
      emptyState={
        <p className="text-base-content/70 mx-auto mt-8 text-center">
          {copy.noTerms}
        </p>
      }
      notFoundMessage={copy.termNotFound}
      selectDefaultLabel={copy.openCurrentTerm}
    >
      <MyPreferencesEditor />
    </TermGate>
  );
}

function ForInstructorsRoute() {
  const { key } = Route.useSearch();
  const editor = key ? (
    <InstructorPreferencesEditor mode="token" token={key} />
  ) : (
    <MyPreferences />
  );

  return (
    <>
      <Helmet>
        <title>Предпочтения по времени</title>
        <meta
          name="description"
          content="Заполнение предпочтений по слотам для преподавателей Innopolis University."
        />
      </Helmet>
      {key ? (
        editor
      ) : (
        <RequireAuth>
          <RequireAccessToken>{editor}</RequireAccessToken>
        </RequireAuth>
      )}
    </>
  );
}
