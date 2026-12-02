import {
  ReservationStatus,
  UserRole,
  type SchemaReservationOut,
} from "../../../src/api/board-games/types.ts";
import type { Persona } from "../../personas.ts";
import { MY_ACCOUNT_ID } from "../data/me.ts";
import { people, users } from "../data/people.ts";
import { api } from "../http.ts";
import { notAuthenticated } from "./common.ts";

const games = [
  {
    title: "Catan",
    description: "Trade, build and settle the island of Catan.",
    total: 3,
    available: 1,
    storage: 1,
    photo: true,
  },
  {
    title: "Codenames",
    description: "Give one-word clues to find your agents.",
    total: 2,
    available: 2,
    storage: 2,
    photo: true,
  },
  {
    title: "Каркассон",
    description: "Стройте города, дороги и монастыри.",
    total: 2,
    available: 0,
    storage: 0,
    photo: true,
  },
  {
    title: "Dixit",
    description: "Guess the card by an association.",
    total: 1,
    available: 1,
    storage: 1,
    photo: false,
  },
  {
    title: "Twilight Imperium",
    description:
      "An epic game of galactic conquest for 3–6 players. Takes a whole evening.",
    total: 1,
    available: 0,
    storage: 0,
    photo: true,
  },
  {
    title: "Uno",
    description: null,
    total: 4,
    available: 3,
    storage: 3,
    photo: false,
  },
].map((game, index) => ({
  id: `66b0b000000000000000000${index}`,
  title: game.title,
  description: game.description,
  total_copies: game.total,
  has_photo: game.photo,
  available_copies: game.available,
  available_in_storage: game.storage,
}));

function reservation(
  index: number,
  gameIndex: number,
  status: ReservationStatus,
  user: { id: string; email: string; telegram: string | null },
  extra: Partial<SchemaReservationOut> = {},
): SchemaReservationOut {
  return {
    id: `66b0c000000000000000000${index}`,
    board_game_id: games[gameIndex].id,
    user_innohassle_id: user.id,
    user_email: user.email,
    status,
    tg_alias: user.telegram,
    return_date: null,
    when_available: null,
    comments: null,
    admin_comment: null,
    created_at: "2026-10-12T17:00:00Z",
    ...extra,
  };
}

export function boardGamesHandlers(persona: Persona) {
  const account = persona.account;
  const me = account
    ? {
        id: MY_ACCOUNT_ID,
        email: account.email,
        telegram: account.telegram ? "innohassle_user" : null,
      }
    : null;
  const others = users.slice(0, 3).map((user, index) => ({
    id: user.id,
    email: people[index].email,
    telegram: people[index].telegram,
  }));
  const myReservations = me
    ? [
        reservation(1, 0, ReservationStatus.taken, me, {
          return_date: "2026-10-17",
          comments: "For the dorm game night",
        }),
        reservation(2, 1, ReservationStatus.reserved, me, {
          when_available: "2026-10-15T18:00:00Z",
        }),
      ]
    : [];

  return [
    api.boardGames.get("/users/me", ({ response }) =>
      me
        ? response(200).json({
            innohassle_id: me.id,
            role: persona.boardGames.admin ? UserRole.admin : UserRole.default,
          })
        : notAuthenticated(),
    ),
    api.boardGames.get("/board-games", ({ response }) =>
      response(200).json(
        games.map(({ available_in_storage: _, ...game }) => game),
      ),
    ),
    api.boardGames.get("/users/me/reservations", ({ response }) =>
      me ? response(200).json(myReservations) : notAuthenticated(),
    ),
    api.boardGames.get("/admin/board-games", ({ response }) =>
      response(200).json(games),
    ),
    api.boardGames.get("/admin/reservations", ({ response }) =>
      response(200).json([
        ...myReservations,
        reservation(3, 2, ReservationStatus.taken, others[0], {
          return_date: "2026-10-13",
          admin_comment: "Overdue, reminded in Telegram",
        }),
        reservation(4, 4, ReservationStatus.taken, others[1], {
          return_date: "2026-10-20",
        }),
        reservation(5, 0, ReservationStatus.returned, others[2], {
          created_at: "2026-10-01T12:00:00Z",
        }),
      ]),
    ),
  ];
}
