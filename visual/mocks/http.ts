import { createOpenApiHttp } from "openapi-msw";
import type { paths as AccountsPaths } from "../../src/api/accounts/types.ts";
import type { paths as BoardGamesPaths } from "../../src/api/board-games/types.ts";
import type { paths as ClubsPaths } from "../../src/api/clubs/types.ts";
import type { paths as EventsPaths } from "../../src/api/events/types.ts";
import type { paths as FormsPaths } from "../../src/api/forms/types.ts";
import type { paths as GuardPaths } from "../../src/api/guard/types.ts";
import type { paths as MapsPaths } from "../../src/api/maps/types.ts";
import type { paths as MusicRoomPaths } from "../../src/api/music-room/types.ts";
import type { paths as PrintersPaths } from "../../src/api/printers/types.ts";
import type { paths as RoomBookingPaths } from "../../src/api/room-booking/types.ts";
import type { paths as ScheduleAssistantPaths } from "../../src/api/schedule-assistant/types.ts";
import type { paths as SchedulePaths } from "../../src/api/schedule/types.ts";
import type { paths as SearchPaths } from "../../src/api/search/types.ts";
import type { paths as SportPaths } from "../../src/api/sport/types.ts";
import type { paths as StudentAffairsPaths } from "../../src/api/student-affairs/types.ts";
import type { paths as TabletennisPaths } from "../../src/api/tabletennis/types.ts";
import type { paths as TimerPaths } from "../../src/api/timer/types.ts";
import type { paths as When2meetPaths } from "../../src/api/when2meet/types.ts";
import { apiUrls } from "../env.ts";

/** Typed MSW handler factories, one per API the app talks to. */
export const api = {
  accounts: createOpenApiHttp<AccountsPaths>({ baseUrl: apiUrls.accounts }),
  boardGames: createOpenApiHttp<BoardGamesPaths>({
    baseUrl: apiUrls.boardGames,
  }),
  clubs: createOpenApiHttp<ClubsPaths>({ baseUrl: apiUrls.clubs }),
  events: createOpenApiHttp<EventsPaths>({ baseUrl: apiUrls.events }),
  forms: createOpenApiHttp<FormsPaths>({ baseUrl: apiUrls.forms }),
  guard: createOpenApiHttp<GuardPaths>({ baseUrl: apiUrls.guard }),
  maps: createOpenApiHttp<MapsPaths>({ baseUrl: apiUrls.maps }),
  musicRoom: createOpenApiHttp<MusicRoomPaths>({ baseUrl: apiUrls.musicRoom }),
  printers: createOpenApiHttp<PrintersPaths>({ baseUrl: apiUrls.printers }),
  roomBooking: createOpenApiHttp<RoomBookingPaths>({
    baseUrl: apiUrls.roomBooking,
  }),
  schedule: createOpenApiHttp<SchedulePaths>({ baseUrl: apiUrls.schedule }),
  scheduleAssistant: createOpenApiHttp<ScheduleAssistantPaths>({
    baseUrl: apiUrls.scheduleAssistant,
  }),
  search: createOpenApiHttp<SearchPaths>({ baseUrl: apiUrls.search }),
  sport: createOpenApiHttp<SportPaths>({ baseUrl: apiUrls.sport }),
  studentAffairs: createOpenApiHttp<StudentAffairsPaths>({
    baseUrl: apiUrls.studentAffairs,
  }),
  tabletennis: createOpenApiHttp<TabletennisPaths>({
    baseUrl: apiUrls.tabletennis,
  }),
  timer: createOpenApiHttp<TimerPaths>({ baseUrl: apiUrls.timer }),
  when2meet: createOpenApiHttp<When2meetPaths>({ baseUrl: apiUrls.when2meet }),
};
