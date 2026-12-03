import type { RequestHandler } from "msw";
import type { Persona } from "../../personas.ts";
import { accountsHandlers } from "./accounts.ts";
import { boardGamesHandlers } from "./board-games.ts";
import { clubsHandlers } from "./clubs.ts";
import { eventsHandlers } from "./events.ts";
import { mapsHandlers } from "./maps.ts";
import {
  formsHandlers,
  guardHandlers,
  studentAffairsHandlers,
} from "./misc.ts";
import { printersHandlers } from "./printers.ts";
import { roomBookingHandlers } from "./room-booking.ts";
import { scheduleAssistantHandlers } from "./schedule-assistant.ts";
import { scheduleHandlers } from "./schedule.ts";
import { searchHandlers } from "./search.ts";
import { sportHandlers } from "./sport.ts";
import { tabletennisHandlers } from "./tabletennis.ts";
import { timerHandlers } from "./timer.ts";
import { when2meetHandlers } from "./when2meet.ts";

export { buildAccountUser } from "./accounts.ts";

/** Mocks of every API the app calls, answering as the given persona. */
export function buildHandlers(persona: Persona): RequestHandler[] {
  return [
    ...accountsHandlers(persona),
    ...boardGamesHandlers(persona),
    ...clubsHandlers(persona),
    ...eventsHandlers(persona),
    ...formsHandlers(),
    ...guardHandlers(persona),
    ...mapsHandlers(),
    ...printersHandlers(),
    ...roomBookingHandlers(persona),
    ...scheduleAssistantHandlers(persona),
    ...scheduleHandlers(persona),
    ...searchHandlers(persona),
    ...sportHandlers(persona),
    ...studentAffairsHandlers(),
    ...tabletennisHandlers(persona),
    ...timerHandlers(persona),
    ...when2meetHandlers(persona),
  ];
}
