import {
  ClubType,
  LinkType,
  UserRole,
  type SchemaClub,
  type SchemaLeader,
} from "../../../src/api/clubs/types.ts";
import type { Persona } from "../../personas.ts";
import { ids } from "../data/ids.ts";
import { MY_ACCOUNT_ID } from "../data/me.ts";
import { users } from "../data/people.ts";
import { tiptapDoc } from "../data/rich-text.ts";
import { api } from "../http.ts";
import { notAuthenticated, notFound } from "./common.ts";

function club(
  index: number,
  slug: string,
  title: string,
  type: ClubType,
  shortDescription: string,
  extra: Partial<SchemaClub> = {},
): SchemaClub {
  return {
    id: `66a0c0000000000000000${String(index).padStart(3, "0")}`,
    is_active: true,
    slug,
    title,
    short_description: shortDescription,
    description: tiptapDoc({
      heading: `About ${title}`,
      paragraphs: [
        shortDescription,
        "We meet every week, everyone is welcome — no experience needed. Follow the channel to know about the next meeting.",
      ],
      bullets: [
        "Weekly meetings",
        "Tournaments and trips",
        "Friendly community",
      ],
    }),
    logo_file_id: index % 3 === 0 ? null : `logo-${slug}`,
    type,
    leader_innohassle_id: users[index % users.length].id,
    links: [
      {
        type: LinkType.telegram_channel,
        link: `https://t.me/${slug}_iu`,
        label: null,
      },
      {
        type: LinkType.telegram_chat,
        link: `https://t.me/${slug}_iu_chat`,
        label: "Chat",
      },
    ],
    sport_id: null,
    pending_update: null,
    ...extra,
  };
}

export const clubs: SchemaClub[] = [
  club(
    1,
    ids.clubSlug,
    "Chess Club",
    ClubType.hobby,
    "Blitz evenings, lectures on openings and university championships.",
  ),
  club(
    2,
    ids.clubWithUpdateSlug,
    "Robotics Lab",
    ClubType.tech,
    "Build robots and drones, take part in competitions.",
    {
      pending_update: {
        submitted_at: "2026-10-12T15:00:00Z",
        title: "Robotics & Drones Lab",
        short_description:
          "Build robots and drones, compete in RoboCup and drone races.",
      },
    },
  ),
  club(
    3,
    "football",
    "Football",
    ClubType.sport,
    "Friendly matches and the university league.",
    { sport_id: "1" },
  ),
  club(
    4,
    "choir",
    "Хор Иннополиса",
    ClubType.art,
    "Поём классику и современные песни, выступаем на праздниках.",
  ),
  club(
    5,
    "ctf",
    "CTF Team",
    ClubType.tech,
    "Capture-the-flag competitions in information security.",
  ),
  club(
    6,
    "photo",
    "Photo Club",
    ClubType.art,
    "Photo walks, workshops and exhibitions.",
  ),
  club(
    7,
    "running",
    "Running club",
    ClubType.sport,
    "Morning and evening runs around Innopolis.",
    { sport_id: "5" },
  ),
  club(
    8,
    "board-games",
    "Board Games",
    ClubType.hobby,
    "Board games nights every Friday.",
  ),
  club(9, "old-radio", "Radio Club", ClubType.hobby, "Amateur radio.", {
    is_active: false,
  }),
];

const leaders: Record<string, SchemaLeader | null> = Object.fromEntries(
  clubs.map((item) => {
    const user = users.find(
      (candidate) => candidate.id === item.leader_innohassle_id,
    );
    return [
      item.id,
      user
        ? {
            innohassle_id: user.id,
            name: user.innopolis_info?.name ?? null,
            email: user.innopolis_info?.email ?? null,
            telegram_alias: user.telegram_info?.username ?? null,
          }
        : null,
    ];
  }),
);

export function clubsHandlers(persona: Persona) {
  return [
    api.clubs.get("/users/me", ({ response }) =>
      persona.account
        ? response(200).json({
            innohassle_id: MY_ACCOUNT_ID,
            role: persona.clubs.admin ? UserRole.admin : UserRole.default,
            leader_in_clubs: clubs.filter((item) =>
              persona.clubs.leaderIn.includes(item.slug),
            ),
          })
        : notAuthenticated(),
    ),
    api.clubs.get("/clubs/", ({ response }) => response(200).json(clubs)),
    api.clubs.get("/clubs/by-slug/{slug}", ({ params, response }) => {
      const found = clubs.find((item) => item.slug === params.slug);
      return found ? response(200).json(found) : notFound();
    }),
    api.clubs.get("/clubs/by-id/{id}", ({ params, response }) => {
      const found = clubs.find((item) => item.id === params.id);
      return found ? response(200).json(found) : notFound();
    }),
    api.clubs.get("/clubs/pending-updates", ({ response }) =>
      response(200).json(clubs.filter((item) => item.pending_update)),
    ),
    api.clubs.get("/leaders/", ({ response }) => response(200).json(leaders)),
    api.clubs.get("/leaders/by-club-slug/{slug}", ({ params, response }) => {
      const found = clubs.find((item) => item.slug === params.slug);
      return found
        ? response(200).json(leaders[found.id!] ?? null)
        : notFound();
    }),
  ];
}
