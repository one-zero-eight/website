import { readFileSync } from "node:fs";

/**
 * API base URLs as the app is built with them: the committed `.env` of the
 * checked-out code. The mocks match requests by these URLs.
 */
function readDotEnv(): Record<string, string> {
  const content = readFileSync(new URL("../.env", import.meta.url), "utf8");
  const env: Record<string, string> = {};
  for (const line of content.split("\n")) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (match) env[match[1]] = match[2].replace(/^["']|["']$/g, "");
  }
  return env;
}

const dotEnv = readDotEnv();

function requireEnv(name: string) {
  const value = dotEnv[name];
  if (!value) throw new Error(`${name} is not set in .env`);
  return value.replace(/\/$/, "");
}

export const apiUrls = {
  accounts: requireEnv("VITE_ACCOUNTS_API_URL"),
  schedule: requireEnv("VITE_SCHEDULE_API_URL"),
  search: requireEnv("VITE_SEARCH_API_URL"),
  maps: requireEnv("VITE_MAPS_API_URL"),
  musicRoom: requireEnv("VITE_MUSIC_ROOM_API_URL"),
  roomBooking: requireEnv("VITE_BOOKING_API_URL"),
  events: requireEnv("VITE_EVENTS_API_URL"),
  guard: requireEnv("VITE_GUARD_API_URL"),
  clubs: requireEnv("VITE_CLUBS_API_URL"),
  boardGames: requireEnv("VITE_BOARD_GAMES_API_URL"),
  studentAffairs: requireEnv("VITE_STUDENT_AFFAIRS_API_URL"),
  forms: requireEnv("VITE_FORMS_API_URL"),
  tabletennis: requireEnv("VITE_TABLETENNIS_API_URL"),
  timer: requireEnv("VITE_TIMER_API_URL"),
  scheduleAssistant: requireEnv("VITE_SCHEDULE_ASSISTANT_API_URL"),
  printers: requireEnv("VITE_PRINTERS_API_URL"),
  sport: requireEnv("VITE_INNOSPORT_API_URL"),
  minio: requireEnv("VITE_MINIO_URL"),
  when2meet: requireEnv("VITE_WHEN2MEET_API_URL"),
};
