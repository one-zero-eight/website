import { useMe } from "@/api/accounts/user.ts";
import { $when2meet, type when2meetTypes } from "@/api/when2meet";
import { useQueries, type UseQueryResult } from "@tanstack/react-query";
import { useMemo } from "react";
import { when2MeetEventsToCalendarEvents } from "./when2meet-events.ts";

const NO_MEETINGS: when2meetTypes.SchemaEventSummary[] = [];

function combineMeetings(
  queries: UseQueryResult<when2meetTypes.SchemaEventView, unknown>[],
) {
  return {
    meetings: queries.flatMap(({ data }) => (data ? [data] : [])),
    isPending: queries.some((query) => query.isPending),
    isError: queries.some((query) => query.isError),
    isFetching: queries.some((query) => query.isFetching),
    refetch: () => Promise.all(queries.map((query) => query.refetch())),
  };
}

export function usePersonalWhen2MeetEvents(enabled: boolean) {
  const { me } = useMe();
  const isEnabled = enabled && !!me?.id;
  const ownedQuery = $when2meet.useQuery(
    "get",
    "/meetings/",
    {},
    { enabled: isEnabled },
  );
  const participatingQuery = $when2meet.useQuery(
    "get",
    "/meetings/participating",
    {},
    { enabled: isEnabled },
  );
  const owned = ownedQuery.data ?? NO_MEETINGS;
  const participating = participatingQuery.data ?? NO_MEETINGS;
  const meetingSlugs = useMemo(
    () => [...new Set([...owned, ...participating].map(({ slug }) => slug))],
    [owned, participating],
  );
  const details = useQueries({
    queries: isEnabled
      ? meetingSlugs.map((slug) =>
          $when2meet.queryOptions("get", "/meetings/{meeting_ref}", {
            params: { path: { meeting_ref: slug } },
          }),
        )
      : [],
    combine: combineMeetings,
  });

  return {
    meetings: details.meetings,
    isPending:
      isEnabled &&
      (ownedQuery.isPending ||
        participatingQuery.isPending ||
        details.isPending),
    isError:
      isEnabled &&
      (ownedQuery.isError || participatingQuery.isError || details.isError),
    isFetching:
      isEnabled &&
      (ownedQuery.isFetching ||
        participatingQuery.isFetching ||
        details.isFetching),
    refetch: () =>
      Promise.all([
        ownedQuery.refetch(),
        participatingQuery.refetch(),
        details.refetch(),
      ]),
  };
}

export function useWhen2MeetCalendarEvents({
  enabled = false,
}: {
  enabled?: boolean;
}) {
  const { meetings } = usePersonalWhen2MeetEvents(enabled);
  return useMemo(() => when2MeetEventsToCalendarEvents(meetings), [meetings]);
}
