import { http, HttpResponse } from "msw";
import {
  DraftStatus,
  EnrollmentType,
  HostType,
  ModerationStatus,
  type SchemaEventOut,
} from "../../../src/api/events/types.ts";
import { apiUrls } from "../../env.ts";
import type { Persona } from "../../personas.ts";
import { buildIcs } from "../data/ics.ts";
import { ids } from "../data/ids.ts";
import { MY_ACCOUNT_ID } from "../data/me.ts";
import { tiptapDoc } from "../data/rich-text.ts";
import { api } from "../http.ts";
import { clubs } from "./clubs.ts";
import { notAuthenticated, notFound } from "./common.ts";

type EventSeed = {
  id: string;
  name: string;
  nameRu: string;
  startsAt: string;
  hours: number;
  location: string;
  host: (typeof clubs)[number];
  enrolled: number;
  capacity: number | null;
  internal: boolean;
  image: boolean;
};

const seeds: EventSeed[] = [
  {
    id: ids.eventId,
    name: "Autumn Hackathon 2026",
    nameRu: "Осенний хакатон 2026",
    startsAt: "2026-10-16T18:00:00+03:00",
    hours: 4,
    location: "Atrium",
    host: clubs[4],
    enrolled: 86,
    capacity: 120,
    internal: true,
    image: true,
  },
  {
    id: "6710e0000000000000000002",
    name: "Chess blitz tournament",
    nameRu: "Блиц-турнир по шахматам",
    startsAt: "2026-10-14T19:00:00+03:00",
    hours: 3,
    location: "Room 313",
    host: clubs[0],
    enrolled: 24,
    capacity: 32,
    internal: true,
    image: false,
  },
  {
    id: "6710e0000000000000000003",
    name: "Photo walk: autumn Innopolis",
    nameRu: "Фотопрогулка: осенний Иннополис",
    startsAt: "2026-10-18T12:00:00+03:00",
    hours: 2,
    location: "University entrance",
    host: clubs[5],
    enrolled: 11,
    capacity: null,
    internal: false,
    image: true,
  },
  {
    id: "6710e0000000000000000004",
    name: "Choir concert",
    nameRu: "Концерт хора",
    startsAt: "2026-10-23T18:30:00+03:00",
    hours: 1.5,
    location: "Conference hall",
    host: clubs[3],
    enrolled: 140,
    capacity: 200,
    internal: true,
    image: true,
  },
];

function location(name: string) {
  return {
    display_name: name,
    url: `https://innohassle.ru/maps?q=${encodeURIComponent(name)}`,
  };
}

function hostOf(seed: EventSeed) {
  return {
    id: seed.host.id!,
    display_name: seed.host.title,
    link: `https://innohassle.ru/clubs/${seed.host.slug}`,
  };
}

function enrollment(seed: EventSeed) {
  return seed.internal
    ? { type: EnrollmentType.internal, capacity: seed.capacity }
    : { type: EnrollmentType.external, url: "https://forms.gle/example" };
}

function description(seed: EventSeed) {
  return tiptapDoc({
    paragraphs: [
      `${seed.name} by ${seed.host.title}. Join us, bring your friends!`,
      "Snacks and tea are provided. The event is held in English and Russian.",
    ],
    bullets: ["Registration is required", "Free for students and staff"],
  });
}

function eventOut(seed: EventSeed, persona: Persona): SchemaEventOut {
  return {
    id: seed.id,
    creator_id: MY_ACCOUNT_ID,
    data: {
      starts_at: seed.startsAt,
      image_id: seed.image ? `image-${seed.id}` : null,
      location: location(seed.location),
      locales: {
        en: { name: seed.name, description: description(seed) },
        ru: { name: seed.nameRu, description: description(seed) },
      },
      hosts: [hostOf(seed)],
      duration_hours: seed.hours,
      enrollment: enrollment(seed),
      links: [
        {
          id: "link-1",
          url: "https://t.me/innopolis_events",
          name: "Telegram channel",
        },
      ],
    },
    enrolled_count: seed.enrolled,
    enrolled: persona.account ? seed.id === ids.eventId : null,
    enrolled_emails: null,
    revision: "r1",
    approved_at: "2026-10-01T10:00:00Z",
    approved_by: "moderator",
    can_edit_draft: persona.events.roles.includes("event-manager"),
  };
}

const draftHosts = [
  {
    id: "host-1",
    type: HostType.club,
    club_id: clubs[7].id,
    name: clubs[7].title,
    url: null,
  },
];
const draftData = {
  starts_at: "2026-10-24T19:00:00+03:00",
  image_id: null,
  location: location("Room 313"),
  hosts: draftHosts,
  duration_hours: 3,
  enrollment: { type: EnrollmentType.internal, capacity: 40 },
};

export function eventsHandlers(persona: Persona) {
  const signedIn = !!persona.account;
  return [
    api.events.get("/users/me", ({ response }) =>
      signedIn
        ? response(200).json({
            roles: persona.events.roles,
            clubs: persona.events.roles.includes("club-leader")
              ? [{ club_id: clubs[7].id!, title: clubs[7].title }]
              : [],
          })
        : notAuthenticated(),
    ),
    api.events.get("/locales", ({ response }) =>
      response(200).json(["en", "ru"]),
    ),
    api.events.get("/events/", ({ query, response }) =>
      response(200).json(
        seeds
          .filter(
            (seed) => !query.get("club") || seed.host.id === query.get("club"),
          )
          .map((seed) => {
            const { data, ...rest } = eventOut(seed, persona);
            return {
              ...rest,
              data: {
                starts_at: data.starts_at,
                image_id: data.image_id,
                location: data.location,
                name: seed.name,
                hosts: data.hosts,
                duration_hours: data.duration_hours,
                enrollment: data.enrollment,
              },
            };
          }),
      ),
    ),
    api.events.get("/events/{id}", ({ params, response }) => {
      const seed = seeds.find((item) => item.id === params.id);
      return seed ? response(200).json(eventOut(seed, persona)) : notFound();
    }),
    api.events.get("/drafts/", ({ response }) =>
      signedIn
        ? response(200).json([
            {
              id: ids.eventDraftId,
              creator_id: MY_ACCOUNT_ID,
              status: DraftStatus.unpublished,
              revision: "r2",
              data: { ...draftData, name: "Board games night" },
              invited_by: null,
            },
            {
              id: "6710d0000000000000000002",
              creator_id: MY_ACCOUNT_ID,
              status: DraftStatus.published,
              revision: "r5",
              data: {
                ...draftData,
                starts_at: "2026-09-26T19:00:00+03:00",
                name: "Mafia evening",
              },
              invited_by: null,
            },
          ])
        : notAuthenticated(),
    ),
    api.events.get("/drafts/{id}", ({ params, response }) =>
      params.id === ids.eventDraftId
        ? response(200).json({
            id: ids.eventDraftId,
            creator_id: MY_ACCOUNT_ID,
            status: DraftStatus.unpublished,
            has_public: false,
            can_be_restored_from: [],
            revision: "r2",
            data: {
              ...draftData,
              locales: {
                en: {
                  name: "Board games night",
                  description: tiptapDoc({
                    paragraphs: [
                      "Over 40 games: from Uno to Twilight Imperium.",
                    ],
                  }),
                },
                ru: {
                  name: "Вечер настольных игр",
                  description: tiptapDoc({
                    paragraphs: ["Больше 40 игр: от Uno до Twilight Imperium."],
                  }),
                },
              },
              links: [],
            },
            invitations: [],
            can_edit: true,
            can_submit: true,
            cannot_submit_reasons: [],
            feedback: null,
          })
        : notFound(),
    ),
    api.events.get("/submissions/", ({ response }) =>
      signedIn
        ? response(200).json([
            {
              id: ids.eventSubmissionId,
              creator_id: MY_ACCOUNT_ID,
              status: DraftStatus.pending,
              submission: {
                revision: "r2",
                submitted_at: "2026-10-13T12:00:00Z",
                moderation: {
                  status: ModerationStatus.pending,
                  feedback: null,
                  updated_at: "2026-10-13T12:00:00Z",
                },
                data: { ...draftData, name: "Board games night" },
              },
            },
            {
              id: "6710c0000000000000000002",
              creator_id: MY_ACCOUNT_ID,
              status: DraftStatus.declined,
              submission: {
                revision: "r1",
                submitted_at: "2026-10-02T09:00:00Z",
                moderation: {
                  status: ModerationStatus.declined,
                  feedback: "Please add the room number and the agenda.",
                  updated_at: "2026-10-03T11:00:00Z",
                },
                data: {
                  ...draftData,
                  starts_at: "2026-10-10T19:00:00+03:00",
                  name: "Karaoke night",
                },
              },
            },
          ])
        : notAuthenticated(),
    ),
    api.events.get("/submissions/{id}", ({ params, response }) =>
      params.id === ids.eventSubmissionId
        ? response(200).json({
            id: ids.eventSubmissionId,
            creator_id: MY_ACCOUNT_ID,
            status: DraftStatus.pending,
            submission: {
              revision: "r2",
              submitted_at: "2026-10-13T12:00:00Z",
              moderation: {
                status: ModerationStatus.pending,
                feedback: null,
                updated_at: "2026-10-13T12:00:00Z",
              },
              data: {
                ...draftData,
                locales: {
                  en: {
                    name: "Board games night",
                    description: tiptapDoc({
                      paragraphs: [
                        "Over 40 games: from Uno to Twilight Imperium.",
                      ],
                    }),
                  },
                  ru: {
                    name: "Вечер настольных игр",
                    description: tiptapDoc({
                      paragraphs: [
                        "Больше 40 игр: от Uno до Twilight Imperium.",
                      ],
                    }),
                  },
                },
                links: [],
              },
            },
          })
        : notFound(),
    ),
    http.get(
      `${apiUrls.events}/events.ics`,
      () =>
        new HttpResponse(
          buildIcs(
            "Events",
            seeds.map((seed) => {
              const start = new Date(seed.startsAt);
              const end = new Date(
                start.getTime() + seed.hours * 60 * 60 * 1000,
              );
              const local = (date: Date) =>
                new Date(date.getTime() + 3 * 60 * 60 * 1000)
                  .toISOString()
                  .slice(0, 16);
              return {
                uid: `${seed.id}@innohassle`,
                summary: seed.name,
                start: local(start),
                end: local(end),
                location: seed.location,
                description: `https://innohassle.ru/events/p/${seed.id}`,
              };
            }),
          ),
          { headers: { "Content-Type": "text/calendar; charset=utf-8" } },
        ),
    ),
    http.get(
      `${apiUrls.events}/users/me/events.ics`,
      () =>
        new HttpResponse(buildIcs("My events", []), {
          headers: { "Content-Type": "text/calendar; charset=utf-8" },
        }),
    ),
  ];
}
