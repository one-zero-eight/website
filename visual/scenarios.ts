import { expandCases, type RouteEntry, type RoutePath } from "./cases.ts";
import { ids } from "./mocks/data/ids.ts";
import { fakeJwt } from "./support/environment.ts";
import type { VariantFilter } from "./variants.ts";

/**
 * Every route of the app and how to shoot it. The type requires all routes:
 * a new page fails the typecheck until it is added here (or skipped with a reason).
 *
 * Personas are only those the page content differs for. The sidebar differs
 * for everyone: it is covered by /dashboard and /menu.
 */

/** The auth wall looks the same everywhere: one theme and locale is enough. */
const authWall: VariantFilter = { themes: ["light"], locales: ["en"] };

export const routes: Record<RoutePath, RouteEntry> = {
  "/": { skip: "Redirects to /dashboard" },
  "/dashboard": { personas: ["anon", "student", "staff", "admin"] },
  "/menu": { personas: ["anon", "student", "staff", "admin"] },
  "/about": {
    personas: ["anon"],
    // The photo carousel scrolls by itself
    mask: (page) => [
      page
        .locator("section")
        .filter({ has: page.locator("[data-carousel-item]") }),
    ],
  },
  "/42": { personas: ["anon"] },
  "/debug": {
    personas: ["student"],
    // Build ids and hashes differ in every build
    mask: (page) => [page.getByText(/^[0-9a-f]{12,}$/)],
  },
  "/dorms": { personas: ["anon"] },
  "/extension": { personas: ["anon"] },
  "/scholarship": { personas: ["anon"] },
  "/start": { personas: ["anon"] },
  "/timer": { personas: ["anon"] },
  "/workshops": { personas: ["anon"] },
  "/calendar": {
    personas: ["anon", "student"],
    personaVariants: { anon: authWall },
  },
  "/maps": { personas: ["anon"] },
  "/forms": { personas: ["student", "staff"] },
  "/forms/submit": {
    url: `/forms/submit?slug=${ids.formSlug}`,
    personas: ["anon", "student"],
    personaVariants: { anon: authWall },
  },
  "/timetable": { personas: ["anon"] },
  "/tv": [
    {
      name: "pairing",
      personas: ["anon"],
      variants: { viewports: ["desktop"] },
    },
    {
      name: "room",
      personas: ["anon"],
      variants: { viewports: ["desktop"] },
      storage: {
        roomTvAccessToken: JSON.stringify(fakeJwt("room-tv")),
        roomTvId: JSON.stringify(ids.roomId),
      },
    },
  ],

  "/account/": { skip: "Redirects to /" },
  "/account/connect-telegram": {
    personas: ["anon", "student"],
    personaVariants: { anon: authWall },
  },
  "/account/token": {
    personas: ["anon", "student"],
    personaVariants: { anon: authWall },
  },

  "/admin/": { personas: ["student", "admin"] },
  "/admin/academic-calendars": { personas: ["admin"] },
  "/admin/predefined": { personas: ["admin"] },
  "/admin/rooms": { personas: ["admin"] },
  "/admin/users/": { personas: ["admin"] },
  "/admin/users/$id": {
    url: `/admin/users/${ids.userId}`,
    personas: ["admin"],
  },

  "/board-games/": {
    personas: ["anon", "student"],
    personaVariants: { anon: authWall },
  },
  "/board-games/admin": { skip: "Layout of the admin pages below" },
  "/board-games/admin/": { personas: ["student", "admin"] },
  "/board-games/admin/reservations": { personas: ["admin"] },

  "/clubs/": { personas: ["anon", "student", "clubs-leader", "admin"] },
  "/clubs/league": { personas: ["anon"] },
  "/clubs/new": { personas: ["anon"] },
  "/clubs/admin": { personas: ["student", "admin"] },
  "/clubs/review/": { personas: ["student", "admin"] },
  "/clubs/$slug/": {
    url: `/clubs/${ids.clubSlug}`,
    personas: ["anon", "student", "clubs-leader", "admin"],
  },
  "/clubs/$slug/edit": {
    url: `/clubs/${ids.clubSlug}/edit`,
    personas: ["student", "clubs-leader"],
  },
  "/clubs/$slug/review": {
    url: `/clubs/${ids.clubWithUpdateSlug}/review`,
    personas: ["admin"],
  },

  "/events/": { personas: ["anon", "student", "events-manager"] },
  "/events/p/$id": {
    url: `/events/p/${ids.eventId}`,
    personas: ["anon", "student"],
  },
  "/events/drafts/": { personas: ["events-manager"] },
  "/events/drafts/$id": {
    url: `/events/drafts/${ids.eventDraftId}`,
    personas: ["events-manager"],
  },
  "/events/submissions/": { personas: ["events-moderator"] },
  "/events/submissions/$id": {
    url: `/events/submissions/${ids.eventSubmissionId}`,
    personas: ["events-moderator"],
  },

  "/guard/": { personas: ["anon"] },
  "/guard/copy": { personas: ["student"] },
  "/guard/create": { personas: ["student"] },
  "/guard/files": { personas: ["student"] },
  "/guard/google/files/$slug/join": {
    url: `/guard/google/files/${ids.guardFileSlug}/join`,
    personas: ["anon", "student"],
    personaVariants: { anon: authWall },
  },

  "/music-room/": { personas: ["anon", "student"] },
  "/music-room/instructions": { personas: ["anon"] },

  "/printers/": { personas: ["anon"] },
  "/printers/print": { personas: ["student"] },
  "/printers/scan": { personas: ["student"] },

  "/room-booking/": { personas: ["student", "staff"] },
  "/room-booking/list": { personas: ["student"] },
  "/room-booking/rules": { personas: ["anon"] },
  "/room-booking/rooms/": { personas: ["student"] },
  "/room-booking/rooms/$room": {
    url: `/room-booking/rooms/${ids.roomId}`,
    personas: ["student"],
  },
  "/rooms/$room": { skip: "Redirects to /room-booking/rooms/$room" },

  "/schedule/": { personas: ["anon"] },
  "/schedule/$category": [
    { name: "core-courses", url: "/schedule/core-courses", personas: ["anon"] },
    { name: "electives", url: "/schedule/electives", personas: ["anon"] },
    { name: "sports", url: "/schedule/sports", personas: ["anon"] },
  ],
  "/schedule/event-groups/$alias": {
    url: `/schedule/event-groups/${ids.eventGroupAlias}`,
    personas: ["anon", "student"],
    states: {
      export: (page) =>
        page.getByRole("button", { name: /^(Export|Экспорт)$/ }).click(),
    },
  },

  "/search/$": { skip: "Redirects to /catix/$" },
  "/schedule-assistant": { skip: "Layout of the schedule assistant pages" },
  "/schedule-assistant/": {
    skip: "Redirects to /schedule-assistant/timetable",
  },
  "/schedule-assistant/timetable": { personas: ["student", "admin"] },
  "/schedule-assistant/bookings": { personas: ["admin"] },
  "/schedule-assistant/checks": { personas: ["admin"] },
  "/schedule-assistant/settings/": {
    skip: "Redirects to /schedule-assistant/settings/courses",
  },
  "/schedule-assistant/settings/$settingsTab": [
    {
      name: "courses",
      url: "/schedule-assistant/settings/courses",
      personas: ["admin"],
    },
    {
      name: "groups",
      url: "/schedule-assistant/settings/groups",
      personas: ["admin"],
    },
    {
      name: "instructors",
      url: "/schedule-assistant/settings/instructors",
      personas: ["admin"],
    },
    {
      name: "rooms",
      url: "/schedule-assistant/settings/rooms",
      personas: ["admin"],
    },
    {
      name: "semester",
      url: "/schedule-assistant/settings/semester",
      personas: ["admin"],
    },
  ],
  "/schedule-assistant/for-instructors": {
    skip: "Layout of /schedule-assistant/for-instructors/",
  },
  "/schedule-assistant/for-instructors/": {
    personas: ["anon", "staff"],
    personaVariants: { anon: authWall },
  },

  "/catix/": { skip: "Redirects to /catix/ask" },
  "/catix/ask": [
    { personas: ["anon", "student"], personaVariants: { anon: authWall } },
    {
      name: "chat",
      url: `/catix/ask?chat=${ids.askChatId}`,
      personas: ["student"],
    },
  ],
  "/catix/admin/": { personas: ["student", "admin"] },
  "/catix/admin/abuse": { personas: ["admin"] },
  "/catix/admin/admins": { personas: ["admin"] },
  "/catix/admin/proposals": { personas: ["admin"] },
  "/catix/admin/max/$chatId": {
    url: `/catix/admin/max/${ids.maxChatId}`,
    personas: ["admin"],
  },
  "/catix/admin/telegram/$chatId": {
    url: `/catix/admin/telegram/${ids.telegramChatId}`,
    personas: ["admin"],
  },

  "/sport/": {
    personas: ["anon", "student", "sport-trainer"],
    personaVariants: { anon: authWall },
  },
  "/sport/history": { personas: ["student"] },
  "/sport/info": { personas: ["anon", "admin"] },
  "/sport/profile": { personas: ["student"] },
  "/sport/trainer": { personas: ["sport-trainer"] },

  "/student-affairs/": { skip: "Redirects to /student-affairs/sign-in" },
  // Signed-in users are redirected to the external helpdesk
  "/student-affairs/sign-in": { personas: ["anon"], variants: authWall },
  "/student-affairs/sign-out": { skip: "Signs out and redirects" },

  "/tabletennis/": {
    personas: ["anon", "student"],
    personaVariants: { anon: authWall },
  },
  "/tabletennis/matches": {
    personas: ["anon", "student"],
    personaVariants: { anon: authWall },
  },
  "/tabletennis/players": { personas: ["anon"] },
  "/tabletennis/tournaments": { personas: ["anon", "admin"] },

  "/when2meet/": {
    personas: ["anon", "student"],
    personaVariants: { anon: authWall },
  },
  "/when2meet/new": { personas: ["student"] },
  "/when2meet/$meetingId/": {
    url: `/when2meet/${ids.meetingId}`,
    personas: ["anon", "student"],
    personaVariants: { anon: authWall },
  },
  "/when2meet/$meetingId/edit": {
    url: `/when2meet/${ids.meetingId}/edit`,
    personas: ["student"],
  },
};

export const cases = expandCases(routes);
