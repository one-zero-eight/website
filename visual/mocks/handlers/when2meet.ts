import type {
  SchemaEventSummary,
  SchemaEventView,
} from "../../../src/api/when2meet/types.ts";
import type { Persona } from "../../personas.ts";
import { ids } from "../data/ids.ts";
import { people } from "../data/people.ts";
import { MY_ACCOUNT_ID } from "../data/me.ts";
import { api } from "../http.ts";
import { notAuthenticated, notFound } from "./common.ts";

const days = ["2026-10-19", "2026-10-20", "2026-10-21", "2026-10-22"];
const times = Array.from({ length: 14 }, (_, index) => {
  const minutes = 10 * 60 + index * 30;
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
});
const slots = days.flatMap((day) => times.map((time) => `${day}T${time}:00Z`));

/** Everyone is free at a different part of the grid, with an overlap on Tuesday. */
function availability(seed: number) {
  return slots.filter(
    (_, index) => (index * 7 + seed * 5) % 11 < 5 || (index > 14 && index < 22),
  );
}

const meeting: SchemaEventView = {
  id: "6710f00000000000000000a1",
  slug: ids.meetingId,
  name: "Team sync: Software Project",
  description:
    "Weekly sync of the team before the demo. Pick all slots that work for you.",
  slots,
  participants: [
    {
      user_id: MY_ACCOUNT_ID,
      email: "i.petrov@innopolis.university",
      name: "Ivan Petrov",
      telegram: "innohassle_user",
      availability: availability(0),
    },
    ...people.slice(0, 4).map((person, index) => ({
      user_id: `65f6ef2847289ea08482000${index}`,
      email: person.email,
      name: person.name,
      telegram: person.telegram,
      availability: availability(index + 1),
    })),
  ],
  created_at: "2026-10-12T10:00:00Z",
  timezone: "Europe/Moscow",
  owner_id: MY_ACCOUNT_ID,
  specific_time: false,
  time_range: { start: "10:00", end: "17:00" },
  selected_time: null,
  booked_room: null,
  archive_after: "2026-11-22T00:00:00Z",
  is_archived: false,
  archived_at: null,
};

const summary = (
  slug: string,
  name: string,
  participants: number,
  extra: Partial<SchemaEventSummary> = {},
): SchemaEventSummary => ({
  id: `6710f0000000000000000${slug.length.toString(16)}b`,
  slug,
  name,
  description: null,
  created_at: "2026-10-10T10:00:00Z",
  participants_count: participants,
  date_range_label: "Oct 19 – Oct 22",
  selected_time: null,
  archive_after: "2026-11-22T00:00:00Z",
  is_archived: false,
  archived_at: null,
  ...extra,
});

const owned = [
  summary(ids.meetingId, meeting.name, meeting.participants.length),
  summary("reading-club", "Книжный клуб: выбор даты", 3, {
    selected_time: {
      start: "2026-10-17T18:00:00Z",
      end: "2026-10-17T19:30:00Z",
    },
    date_range_label: "Oct 16 – Oct 18",
  }),
];
const participating = [
  summary("ml-study-group", "ML study group", 7, {
    description: "Preparing for the midterm together",
  }),
];

export function when2meetHandlers(persona: Persona) {
  const signedIn = !!persona.account;
  return [
    api.when2meet.get("/meetings/", ({ response }) =>
      signedIn ? response(200).json(owned) : notAuthenticated(),
    ),
    api.when2meet.get("/meetings/participating", ({ response }) =>
      signedIn ? response(200).json(participating) : notAuthenticated(),
    ),
    api.when2meet.get("/meetings/{meeting_ref}", ({ params, response }) =>
      params.meeting_ref === meeting.slug || params.meeting_ref === meeting.id
        ? response(200).json(meeting)
        : notFound(),
    ),
    api.when2meet.get(
      "/meetings/{meeting_ref}/available-rooms",
      ({ response }) =>
        response(200).json([
          {
            id: "room-303",
            name: "303",
            capacity: 12,
            location: "Main building, 3rd floor",
          },
          {
            id: "room-314",
            name: "314",
            capacity: 30,
            location: "Main building, 3rd floor",
          },
        ]),
    ),
  ];
}
