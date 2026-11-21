import { $schedule, type scheduleTypes } from "@/api/schedule";
import {
  addDays,
  isEnglishEvent,
} from "@/api/schedule/calendars/event-source-def.ts";
import { IcalExpander } from "@/api/schedule/calendars/IcalExpander.ts";
import {
  getActiveLinkedCalendars,
  getVisibleCalendarGroups,
  usePersonalCalendarSettings,
} from "@/api/schedule/calendars/personal-calendar-urls.ts";
import { usePersonalWhen2MeetEvents } from "@/api/schedule/calendars/useWhen2MeetCalendarEvents.ts";
import { getWhen2MeetCalendarEventId } from "@/api/schedule/calendars/when2meet-events.ts";
import { T } from "@/lib/utils/dates.ts";
import { useQueries, useQueryClient } from "@tanstack/react-query";
import type ICAL from "ical.js";
import { useEffect, useMemo, useRef } from "react";
import type { DashboardActivity } from "./dashboard-activities.ts";

type CalendarRange = { start: Date; end: Date };

function getCalendarFeeds(
  user: scheduleTypes.SchemaViewUser,
  predefined: string[],
  groups: scheduleTypes.SchemaListEventGroupsResponse,
  range: CalendarRange,
) {
  if (!user.favorite_event_groups || !user.hidden_event_groups) return [];
  const feeds = getVisibleCalendarGroups(user, predefined, groups).map(
    ({ eventGroup, excludeEnglish }) => ({
      ...$schedule.queryOptions("get", "/{event_group_alias}.ics", {
        params: {
          path: { event_group_alias: eventGroup.alias },
          query: { user_id: user.id, export_type: "web" },
        },
        parseAs: "text",
      }),
      select: (ics: string) => expandActivities(ics, range, excludeEnglish),
    }),
  );
  const personalCalendars = {
    "music-room": !user.music_room_hidden,
    moodle:
      !user.moodle_hidden &&
      user.moodle_userid != null &&
      user.moodle_calendar_authtoken != null,
  };

  return [
    ...feeds,
    ...getActiveLinkedCalendars(user).map(({ alias }) => ({
      ...$schedule.queryOptions(
        "get",
        "/users/{user_id}/linked/{linked_alias}.ics",
        {
          params: { path: { user_id: user.id, linked_alias: alias } },
          parseAs: "text",
        },
      ),
      select: (ics: string) => expandActivities(ics, range),
    })),
    ...(["music-room", "moodle"] as const).flatMap((source) => {
      if (!personalCalendars[source]) return [];
      return [
        {
          ...$schedule.queryOptions("get", `/users/me/${source}.ics`, {
            parseAs: "text",
          }),
          select: (ics: string) => expandActivities(ics, range),
        },
      ];
    }),
  ];
}

function expandActivities(
  ics: string,
  { start, end }: CalendarRange,
  excludeEnglish?: boolean,
) {
  const expander = new IcalExpander({ ics, skipInvalidDates: true });
  if (expander.component.name !== "vcalendar") {
    throw new Error("Expected an iCalendar document");
  }
  // Include overnight events before applying any inherited or default duration.
  const expanded = expander.between(addDays(start, -1), end);
  const series = new Map(
    expander.events
      .filter((event) => !event.isRecurrenceException() && event.isRecurring())
      .map((event) => [event.uid, event]),
  );

  function toActivity(
    item: ICAL.Event,
    startDate: ICAL.Time,
    endDate: ICAL.Time,
  ) {
    const start = startDate.toJSDate();
    let end = endDate.toJSDate();
    const original = item.isRecurrenceException()
      ? series.get(item.uid)
      : undefined;
    if (
      !item.component.hasProperty("dtend") &&
      !item.component.hasProperty("duration")
    ) {
      if (original) {
        const inheritedEnd = startDate.clone();
        inheritedEnd.addDuration(original.duration);
        end = inheritedEnd.toJSDate();
      }
      if (!startDate.isDate && end <= start) {
        // Match FullCalendar's default timed event duration.
        end = new Date(start.getTime() + T.Hour);
      }
    }

    return {
      id: JSON.stringify([item.uid, start.getTime(), end.getTime()]),
      title: item.summary || original?.summary || "",
      start,
      end,
      allDay: startDate.isDate,
      location: item.location || original?.location,
    } satisfies DashboardActivity;
  }

  return [
    ...expanded.events
      .filter((event) => !excludeEnglish || !isEnglishEvent(event))
      .map((event) => toActivity(event, event.startDate, event.endDate)),
    ...expanded.occurrences
      .filter(({ item }) => !excludeEnglish || !isEnglishEvent(item))
      .map(({ item, startDate, endDate }) =>
        toActivity(item, startDate, endDate),
      ),
  ].filter((activity) => activity.start < end && activity.end > start);
}

export function useDashboardCalendar(dayStart: number, days: number) {
  const queryClient = useQueryClient();
  const { userQuery, groupsQuery, predefinedQuery } =
    usePersonalCalendarSettings();
  const { data: user } = userQuery;
  const { data: groups } = groupsQuery;
  const { data: predefined } = predefinedQuery;
  const range = useMemo(() => {
    const start = new Date(dayStart);
    return { start, end: addDays(start, days) };
  }, [dayStart, days]);
  const feedOptions = useMemo(
    () =>
      user && groups && predefined
        ? getCalendarFeeds(user, predefined.event_groups, groups, range)
        : [],
    [user, groups, predefined, range],
  );
  const feeds = useQueries({ queries: feedOptions });
  const previousDay = useRef(dayStart);
  useEffect(() => {
    if (previousDay.current === dayStart) return;
    previousDay.current = dayStart;
    for (const { queryKey } of feedOptions) {
      void queryClient.invalidateQueries({ queryKey });
    }
  }, [dayStart, feedOptions, queryClient]);
  const when2meet = usePersonalWhen2MeetEvents(true);
  const queries = [
    userQuery,
    groupsQuery,
    predefinedQuery,
    ...feeds,
    when2meet,
  ];

  const activities = new Map<string, DashboardActivity>();
  for (const feed of feeds) {
    for (const activity of feed.data ?? []) {
      if (!activities.has(activity.id)) activities.set(activity.id, activity);
    }
  }

  for (const meeting of when2meet.meetings) {
    if (!meeting.selected_time) continue;
    const start = new Date(meeting.selected_time.start);
    const end = new Date(meeting.selected_time.end);
    if (start >= range.end || end <= range.start) continue;

    const id = getWhen2MeetCalendarEventId(meeting.slug);
    activities.set(id, { id, title: meeting.name, start, end });
  }

  const hasLoadedSource =
    feeds.some((feed) => feed.data !== undefined) ||
    when2meet.meetings.length > 0 ||
    (!when2meet.isPending && !when2meet.isError);

  return {
    activities: [...activities.values()],
    isPending: queries.some((query) => query.isPending),
    isError: !hasLoadedSource && queries.some((query) => query.isError),
    isFetching: queries.some((query) => query.isFetching),
    refetch: () => Promise.all(queries.map((query) => query.refetch())),
  };
}
