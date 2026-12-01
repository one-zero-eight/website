import type { SchemaPlayer } from "../../../src/api/tabletennis/types.ts";
import type { Persona } from "../../personas.ts";
import { MY_ACCOUNT_ID } from "../data/me.ts";
import { api } from "../http.ts";
import { notAuthenticated } from "./common.ts";

/*
 * The table tennis API describes most responses as free-form objects: the
 * shapes below follow what the components read.
 */

const nicknames = [
  "Ivan P.",
  "Timur",
  "Alina",
  "Daniil V.",
  "Мария",
  "Kirill",
  "Sofia R.",
  "Ruslan",
];
const statuses = [
  "advanced",
  "advanced",
  "beginner",
  "advanced",
  "beginner",
  "beginner",
  "advanced",
  "beginner",
];

const players: (SchemaPlayer & { is_active: boolean })[] = nicknames.map(
  (nickname, index) => ({
    id: `66d0d000000000000000000${index}`,
    innohassle_id:
      index === 0 ? MY_ACCOUNT_ID : `66d0e000000000000000000${index}`,
    nickname,
    rating: 1600 - index * 45 + (index % 3) * 20,
    ratings: {
      "2026-09-12": 1500 - index * 30,
      "2026-09-26": 1540 - index * 35,
      "2026-10-10": 1600 - index * 45 + (index % 3) * 20,
    },
    wins: 12 - index,
    losses: 3 + index,
    last_game: "2026-10-10T18:00:00Z",
    status: statuses[index],
    placeholder: false,
    is_active: true,
  }),
);

function gamePlayer(index: number, score: number) {
  const player = players[index];
  return {
    innohassle_id: player.innohassle_id,
    nickname: player.nickname,
    rating: player.rating,
    registered: true,
    score,
  };
}

const tours = [
  {
    id: "tour-sep",
    name: "September cup",
    date: "2026-09-26",
    players: players.slice(0, 6).map((player) => player.innohassle_id),
    active: false,
    games: { val_game_ids: [], cval_game_ids: [], total_count: 3 },
  },
  {
    id: "tour-oct",
    name: "Октябрьский турнир",
    date: "2026-10-10",
    players: players.slice(0, 8).map((player) => player.innohassle_id),
    active: false,
    games: { val_game_ids: [], cval_game_ids: [], total_count: 2 },
  },
];

const myGames = [
  {
    game_id: "g1",
    tour_id: "tour-sep",
    tournament_name: "September cup",
    finished: true,
    finished_at: "2026-09-26T18:20:00Z",
    player1: gamePlayer(0, 3),
    player2: gamePlayer(1, 1),
  },
  {
    game_id: "g2",
    tour_id: "tour-sep",
    tournament_name: "September cup",
    finished: true,
    finished_at: "2026-09-26T18:50:00Z",
    player1: gamePlayer(2, 3),
    player2: gamePlayer(0, 2),
  },
  {
    game_id: "g3",
    tour_id: "tour-oct",
    tournament_name: "Октябрьский турнир",
    finished: true,
    finished_at: "2026-10-10T18:10:00Z",
    player1: gamePlayer(0, 3),
    player2: gamePlayer(4, 0),
  },
];

export function tabletennisHandlers(persona: Persona) {
  return [
    api.tabletennis.get("/isadmin", ({ response }) =>
      response(200).json({ is_admin: persona.tabletennis.admin }),
    ),
    api.tabletennis.get("/get-player", ({ response }) =>
      persona.account ? response(200).json(players[0]) : notAuthenticated(),
    ),
    api.tabletennis.get("/players", ({ response }) =>
      response(200).json({ total: players.length, players }),
    ),
    api.tabletennis.get("/get-tours", ({ response }) =>
      response(200).json(tours),
    ),
    api.tabletennis.get("/my-games", ({ response }) =>
      persona.account
        ? response(200).json({ games: myGames })
        : notAuthenticated(),
    ),
  ];
}
