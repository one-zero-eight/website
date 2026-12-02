import { http, HttpResponse } from "msw";
import type {
  SchemaViewEventGroup,
  SchemaViewUser,
} from "../../../src/api/schedule/types.ts";
import { apiUrls } from "../../env.ts";
import type { Persona } from "../../personas.ts";
import {
  buildIcs,
  groupClasses,
  moodleEvents,
  musicRoomEvents,
  roomBookingEvents,
  sportEvents,
} from "../data/ics.ts";
import { ids } from "../data/ids.ts";
import { MY_ACCOUNT_ID } from "../data/me.ts";
import { people } from "../data/people.ts";
import { api } from "../http.ts";
import { notAuthenticated, notFound } from "./common.ts";

function tag(alias: string, type: string, name: string, id: number) {
  return { id, alias, type, name, satellite: null };
}

function group(
  id: number,
  alias: string,
  name: string,
  description: string,
  tags: ReturnType<typeof tag>[],
): SchemaViewEventGroup {
  return {
    id,
    alias,
    name,
    description,
    path: `${alias}.ics`,
    tags,
    virtual: false,
    updated_at: "2026-10-01T12:00:00Z",
    created_at: "2026-08-20T12:00:00Z",
  };
}

const coreCourses = tag("core-courses", "category", "Core courses", 1);
const electives = tag("electives", "category", "Electives", 2);
const sports = tag("sports", "category", "Sports", 3);
const bs2 = tag("bs2", "core-courses", "BS - Year 2", 4);
const bs3 = tag("bs3", "core-courses", "BS - Year 3", 5);
const tech = tag("tech-electives", "electives", "Technical electives", 6);
const hum = tag("hum-electives", "electives", "Humanitarian electives", 7);

export const eventGroups: SchemaViewEventGroup[] = [
  group(
    1,
    ids.eventGroupAlias,
    "B24-CSE-01",
    "Computer Science and Engineering, group 1",
    [coreCourses, bs2],
  ),
  group(
    2,
    "b24-cse-02",
    "B24-CSE-02",
    "Computer Science and Engineering, group 2",
    [coreCourses, bs2],
  ),
  group(
    3,
    "b24-dsai-01",
    "B24-DSAI-01",
    "Data Science and Artificial Intelligence, group 1",
    [coreCourses, bs2],
  ),
  group(
    4,
    "b23-cse-01",
    "B23-CSE-01",
    "Computer Science and Engineering, group 1",
    [coreCourses, bs3],
  ),
  group(5, "b23-sd-01", "B23-SD-01", "Software Development, group 1", [
    coreCourses,
    bs3,
  ]),
  group(
    6,
    "tech-elective-ml",
    "Practical Machine Learning",
    "Technical elective for BS3–BS4",
    [electives, tech],
  ),
  group(
    7,
    "tech-elective-rust",
    "Systems Programming in Rust",
    "Technical elective for BS3–BS4",
    [electives, tech],
  ),
  group(8, "hum-elective-psy", "Психология общения", "Гуманитарный электив", [
    electives,
    hum,
  ]),
  group(
    9,
    "sport-football",
    "Football",
    "Training groups of the football section",
    [sports],
  ),
  group(10, "sport-swimming", "Swimming", "Pool trainings for all levels", [
    sports,
  ]),
];

function scheduleUser(persona: Persona): SchemaViewUser | null {
  if (!persona.account) return null;
  return {
    id: 1,
    email: persona.account.email,
    innohassle_id: MY_ACCOUNT_ID,
    name: persona.account.name,
    favorite_event_groups: ["tech-elective-ml"],
    hidden_event_groups: [],
    linked_calendars: {},
    music_room_hidden: false,
    sports_hidden: false,
    moodle_hidden: false,
    events_hidden: false,
    room_bookings_hidden: false,
    ai_calendar_hidden: false,
    moodle_userid: null,
    moodle_calendar_authtoken: null,
  };
}

function icsResponse(name: string, events: Parameters<typeof buildIcs>[1]) {
  return new HttpResponse(buildIcs(name, events), {
    headers: { "Content-Type": "text/calendar; charset=utf-8" },
  });
}

const base = apiUrls.schedule.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function scheduleHandlers(persona: Persona) {
  const me = scheduleUser(persona);
  return [
    api.schedule.get("/users/me", ({ response }) =>
      me ? response(200).json(me) : notAuthenticated(),
    ),
    api.schedule.get("/users/me/predefined", ({ response }) =>
      me
        ? response(200).json({ event_groups: [ids.eventGroupAlias] })
        : notAuthenticated(),
    ),
    api.schedule.get("/event-groups/", ({ response }) =>
      response(200).json({ event_groups: eventGroups }),
    ),
    api.schedule.get("/event-groups/by-alias", ({ query, response }) => {
      const found = eventGroups.find(
        (item) => item.alias === query.get("alias"),
      );
      return found ? response(200).json(found) : notFound();
    }),
    api.schedule.get("/get-predefined-data", ({ response }) =>
      response(200).json({
        users: people.map((person, index) => ({
          email: person.email,
          groups: [eventGroups[index % 5].alias],
        })),
        academic_groups: eventGroups.slice(0, 5).map((item) => ({
          name: item.name ?? item.alias,
          event_group_alias: item.alias,
          user_emails: people
            .filter((_, index) => index % 5 === eventGroups.indexOf(item))
            .map((person) => person.email),
        })),
      }),
    ),

    api.schedule.post(
      "/users/me/get-schedule-access-key",
      ({ query, response }) =>
        me
          ? response(200).json({
              new: false,
              access_key: {
                user_id: me.id,
                access_key: "visual-access-key",
                resource_path:
                  query.get("resource_path") === `/users/${me.id}/all.ics`
                    ? `/users/${me.id}/all.ics`
                    : "/users/me/music-room.ics",
              },
            })
          : notAuthenticated(),
    ),

    // Calendars
    http.get(`${apiUrls.schedule}/users/me/all.ics`, () =>
      me
        ? icsResponse(
            "Schedule",
            [ids.eventGroupAlias, ...(me.favorite_event_groups ?? [])]
              .filter((alias) => !me.hidden_event_groups?.includes(alias))
              .flatMap(groupClasses),
          )
        : notAuthenticated(),
    ),
    http.get(`${apiUrls.schedule}/users/me/music-room.ics`, () =>
      icsResponse("Music room", musicRoomEvents.slice(0, 1)),
    ),
    http.get(`${apiUrls.schedule}/music-room.ics`, () =>
      icsResponse("Music room", musicRoomEvents),
    ),
    http.get(`${apiUrls.schedule}/users/me/sport.ics`, () =>
      icsResponse("Sport", sportEvents),
    ),
    http.get(`${apiUrls.schedule}/users/me/moodle.ics`, () =>
      icsResponse("Moodle", moodleEvents),
    ),
    http.get(`${apiUrls.schedule}/users/me/room-bookings.ics`, () =>
      icsResponse("Room bookings", roomBookingEvents),
    ),
    // Preview of an exported link (its host is replaced with the export proxy)
    http.get(
      `${apiUrls.schedule}/me/check-calendar-url-to-link`,
      ({ request }) => {
        const calendarUrl = new URL(
          new URL(request.url).searchParams.get("calendar_url") ?? "",
        );
        const alias = calendarUrl.pathname
          .split("/")
          .pop()
          ?.replace(/\.ics$/, "");
        return alias && eventGroups.some((item) => item.alias === alias)
          ? icsResponse(alias, groupClasses(alias))
          : notFound();
      },
    ),
    http.get(
      new RegExp(`^${base}/([a-z0-9-]+)\\.ics(\\?.*)?$`),
      ({ request }) => {
        const alias = new URL(request.url).pathname
          .split("/")
          .pop()!
          .slice(0, -4);
        if (!eventGroups.some((item) => item.alias === alias))
          return notFound();
        return icsResponse(alias, groupClasses(alias));
      },
    ),
  ];
}
