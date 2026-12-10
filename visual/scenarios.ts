import { expect } from "@playwright/test";
import type {
  SchemaSemesterHistorySchema,
  SchemaStudentHoursSummarySchema,
} from "../src/api/sport/types.ts";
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
  "/sign-in-callback": { personas: ["anon"] },
  "/timer/": { personas: ["anon"] },
  "/timer/latest": { skip: "Redirects to the last used timer mode" },
  "/timer/pomodoro": { personas: ["anon"] },
  "/timer/hackathon/": {
    personas: ["anon", "student"],
    personaVariants: { anon: authWall },
  },
  "/timer/hackathon/$id": {
    url: `/timer/hackathon/${ids.timerId}`,
    personas: ["anon", "student"],
    personaVariants: { anon: authWall },
  },
  "/timer/join/$code": {
    url: "/timer/join/00000000-0000-4000-8000-000000000001",
    personas: ["anon"],
    personaVariants: { anon: authWall },
  },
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
      states: {
        createTerm: async (page) => {
          await page
            .getByTitle("Выбрать или создать семестр")
            .selectOption("__create_term__");
          await expect(page.getByRole("dialog")).toBeVisible();
        },
        calendarDraft: async (page) => {
          await page
            .getByRole("button", { name: "Добавить период", exact: true })
            .click();
          await page
            .getByRole("button", { name: "Добавить сетку", exact: true })
            .click();
          await expect(
            page.getByRole("button", {
              name: "Сохранить периоды",
              exact: true,
            }),
          ).toBeVisible();
        },
      },
    },
  ],
  "/schedule-assistant/for-instructors": {
    skip: "Layout of /schedule-assistant/for-instructors/",
  },
  "/schedule-assistant/for-instructors/": {
    personas: ["anon", "staff"],
    personaVariants: { anon: authWall },
  },

  "/catix/": [
    { personas: ["anon", "student"], personaVariants: { anon: authWall } },
    {
      name: "chat",
      url: `/catix?chat=${ids.askChatId}`,
      personas: ["student"],
    },
  ],
  "/catix/ask": { skip: "Redirects to /catix" },
  "/catix/how-it-works": { personas: ["anon"] },
  "/catix/mcp": { personas: ["anon"] },
  "/catix/admin/": { personas: ["student", "admin"] },
  "/catix/admin/abuse": { personas: ["admin"] },
  "/catix/admin/admins": { personas: ["admin"] },
  "/catix/admin/proposals": {
    personas: ["admin"],
    states: {
      connect: (page) =>
        page
          .getByRole("button", { name: /^(Connect|Подключить)$/ })
          .first()
          .click(),
    },
  },
  "/catix/admin/max/$chatId": {
    url: `/catix/admin/max/${ids.maxChatId}`,
    personas: ["admin"],
  },
  "/catix/admin/telegram/$chatId": {
    url: `/catix/admin/telegram/${ids.telegramChatId}`,
    personas: ["admin"],
  },

  "/sport/": [
    {
      personas: ["anon", "sport-trainer"],
      personaVariants: { anon: authWall },
    },
    {
      personas: ["student"],
      states: {
        debt: async (page) => {
          await page.route("**/students/*/hours-summary", (route) =>
            route.fulfill({
              json: {
                semester_id: 42,
                debt: 14,
                hours_from_groups: 6,
                self_sport_hours: 4,
                required_hours: 30,
              } satisfies SchemaStudentHoursSummarySchema,
            }),
          );
          await page.reload();
          const debt = page.getByText(/Clear debt of 14|Закрыть долг 14/);
          await expect(debt).toBeVisible();
          await expect(
            page.getByText(/Earn 30 sport hours|Набрать 30 спорт-часов/),
          ).toBeVisible();
          const fitness = page
            .getByText(/Pass the fitness test|Сдать фитнес-тест/)
            .locator("..");
          await expect(
            fitness.getByTitle(/^(Completed|Выполнено)$/),
          ).toHaveCount(0);
          const deadline = await page
            .locator("p")
            .filter({ hasText: /Deadline:|Дедлайн:/ })
            .boundingBox();
          expect(deadline!.y + deadline!.height).toBeLessThan(
            (await debt.boundingBox())!.y,
          );
        },
        completed: async (page) => {
          await page.route("**/students/*/hours-summary", (route) =>
            route.fulfill({
              json: {
                semester_id: 42,
                debt: 14,
                hours_from_groups: 40,
                self_sport_hours: 4,
                required_hours: 30,
              } satisfies SchemaStudentHoursSummarySchema,
            }),
          );
          await page.route("**/students/*/semester-history", (route) =>
            route.fulfill({
              json: [
                {
                  semester_id: 42,
                  semester_name: "F26",
                  semester_start: "2026-08-31",
                  semester_end: "2026-12-20",
                  required_hours: 30,
                  total_hours: 44,
                  trainings: [],
                  fitness_tests: [
                    {
                      session: {
                        id: 701,
                        semester_id: 42,
                        date: "2026-10-14",
                        retake: false,
                        teacher: "Trainer",
                      },
                      exercise_results: [],
                      total_score: 40,
                      max_score: 40,
                      passed: true,
                      is_complete: true,
                    },
                  ],
                },
              ] satisfies SchemaSemesterHistorySchema[],
            }),
          );
          await page.reload();
          await expect(
            page.getByText(/Clear debt of 14|Закрыть долг 14/),
          ).toBeVisible();
          await expect(
            page.getByText(/Earn 30 sport hours|Набрать 30 спорт-часов/),
          ).toBeVisible();
          await expect(page.getByTitle(/^(Completed|Выполнено)$/)).toHaveCount(
            3,
          );
        },
        "fitness-error": async (page) => {
          await page.route("**/students/*/semester-history", (route) =>
            route.fulfill({ status: 500, json: { detail: "Test error" } }),
          );
          await page.reload();
          await expect(
            page.getByText(
              /Fitness test results could not be loaded|Не удалось загрузить результаты фитнес-теста/,
            ),
          ).toBeVisible();
          await page.unroute("**/students/*/semester-history");
          await page
            .getByRole("button", { name: /Retry|Повторить/, exact: true })
            .click();
          await expect(
            page.getByText(
              /Fitness test results could not be loaded|Не удалось загрузить результаты фитнес-теста/,
            ),
          ).toHaveCount(0);
          await expect(
            page.getByText(/Pass the fitness test|Сдать фитнес-тест/),
          ).toBeVisible();
        },
      },
    },
  ],
  "/sport/history": { personas: ["student"] },
  "/sport/info": { personas: ["anon", "admin"] },
  "/sport/profile": { personas: ["student"] },
  "/sport/trainer": { personas: ["sport-trainer"] },
  "/sport/fitness-test/": [
    {
      personas: ["anon", "sport-trainer", "sport-admin", "sport-admin-trainer"],
      personaVariants: { anon: authWall },
    },
    {
      name: "standalone",
      personas: ["sport-admin"],
      states: {
        created: async (page) => {
          await page
            .getByRole("button", { name: /Create session|Создать сессию/ })
            .click();
          await page.getByText(/No students yet|Студентов пока нет/).waitFor();
        },
        "added-student": async (page) => {
          await page
            .getByRole("button", { name: /Create session|Создать сессию/ })
            .click();
          const search = page.getByRole("textbox", {
            name: /Add a student|Добавить студента/,
          });
          await search.fill("1001");
          await page
            .getByRole("button", { name: /1001 · Ivan Petrov/ })
            .waitFor();
          await search.press("Enter");
          const choice = page.getByLabel("1001 · Ivan Petrov · Tilt", {
            exact: true,
          });
          await expect(choice).toBeFocused();
          await choice.click();
          await page
            .getByRole("option", { name: "No touch", exact: true })
            .click();
          const number = page.getByLabel("1001 · Ivan Petrov · Crunches", {
            exact: true,
          });
          await number.pressSequentially("42");
          await expect(page.locator("table .loading-spinner")).toHaveCount(0);
          await page.reload();
          await expect(
            page.getByLabel("1001 · Ivan Petrov · Crunches", { exact: true }),
          ).toHaveValue("42");
          await expect(
            page.getByLabel("1001 · Ivan Petrov · Tilt", { exact: true }),
          ).toHaveText("No touch");
        },
      },
    },
  ],
  "/sport/fitness-test/$sessionId": [
    {
      url: `/sport/fitness-test/${ids.fitnessSessionId}`,
      personas: ["sport-trainer"],
    },
    {
      url: `/sport/fitness-test/${ids.fitnessSessionId}`,
      personas: ["sport-admin", "sport-admin-trainer"],
      states: {
        results: async (page) => {
          const filter = page.getByRole("checkbox", {
            name: /Show only incomplete|Показать только незаполненные/,
          });
          const search = page.getByRole("textbox", {
            name: /Add a student|Добавить студента/,
          });
          const filterBox = await filter.boundingBox();
          const searchBox = await search.boundingBox();
          expect(searchBox!.y + searchBox!.height).toBeLessThan(filterBox!.y);
          await expect(
            page.getByText(
              /Every change is saved automatically|Каждое изменение/,
            ),
          ).toHaveCount(0);
          await expect(
            page
              .locator("label")
              .filter({ hasText: /Add a student|Добавить студента/ }),
          ).toHaveClass(/sr-only/);
          let finishSaving!: () => void;
          const saving = new Promise<void>((resolve) => {
            finishSaving = resolve;
          });
          await page.route(
            "**/fitness-test/sessions/*/results",
            async (route) => {
              await saving;
              await route.fallback();
            },
          );
          const number = page.getByLabel("1001 · Ivan Petrov · Crunches", {
            exact: true,
          });
          const saved = number.locator("..").getByTitle(/^(Saved|Сохранено)$/);
          await expect(saved).toHaveCount(0);
          try {
            await number.fill("42");
            await expect(
              number.locator("..").locator(".loading-spinner"),
            ).toBeVisible();
            await expect(saved).toHaveCount(0);
            await expect(
              page.getByText(
                /All changes saved|Все изменения сохранены|^(Saving|Сохранение)\.\.\.$/,
              ),
            ).toHaveCount(0);
          } finally {
            finishSaving();
          }
          await expect(saved).toBeVisible();
          await expect(saved).toHaveCount(0, { timeout: 5000 });
          await page
            .getByLabel("1001 · Ivan Petrov · Crunches", { exact: true })
            .press("Enter");
        },
        scrolled: async (page) => {
          const table = page.locator("table");
          const studentIds = (
            await table.locator("tbody th").allTextContents()
          ).map(Number);
          expect(studentIds).toEqual([...studentIds].sort((a, b) => a - b));
          const studentCell = table
            .locator("tbody tr")
            .first()
            .locator("td")
            .first();
          await expect(studentCell).toContainText("Ivan Petrov");
          await expect(studentCell).toContainText(
            "fitness.student1@example.test",
          );
          const pageContent = page.locator(
            '[data-scroll-restoration-id="content"]',
          );
          const content = await pageContent.boundingBox();
          const tableArea = await table.locator("..").boundingBox();
          if (content!.width < 576) {
            expect(Math.abs(tableArea!.x - content!.x)).toBeLessThan(1);
            expect(Math.abs(tableArea!.width - content!.width)).toBeLessThan(1);
          }
          expect(
            await table.locator("..").evaluate((element) => {
              const style = getComputedStyle(element);
              return (
                style.overflowX === "auto" &&
                element.clientHeight >= element.scrollHeight - 1
              );
            }),
          ).toBe(true);
          const firstId = table.locator("tbody th").first();
          const before = await firstId.boundingBox();
          await table.locator("..").evaluate((element) => {
            element.scrollLeft = element.scrollWidth;
          });
          expect(
            await pageContent.evaluate(
              (element) => element.scrollWidth <= element.clientWidth,
            ),
          ).toBe(true);
          await pageContent.evaluate((element) => {
            const table = element.querySelector("table")!;
            element.scrollTop +=
              table.getBoundingClientRect().top -
              element.getBoundingClientRect().top +
              160;
          });
          await expect
            .poll(async () => {
              const header = await page
                .locator("[data-fitness-header]")
                .boundingBox();
              const pageBounds = await pageContent.boundingBox();
              return Math.abs(header!.y - pageBounds!.y);
            })
            .toBeLessThan(1);
          const stickyHeader = page.locator("[data-fitness-header]");
          await expect(stickyHeader).toHaveCSS("position", "sticky");
          await expect(stickyHeader).toHaveCSS("transform", "none");
          const widths = await table.locator("thead th").evaluateAll((cells) =>
            cells.map((cell) => ({
              x: cell.getBoundingClientRect().x,
              width: cell.getBoundingClientRect().width,
            })),
          );
          const headings = await stickyHeader
            .locator(":scope > div > div")
            .evaluateAll((cells) =>
              cells.map((cell) => ({
                x: cell.getBoundingClientRect().x,
                width: cell.getBoundingClientRect().width,
              })),
            );
          headings.forEach((heading, index) => {
            expect(Math.abs(heading.x - widths[index].x)).toBeLessThan(1);
            expect(Math.abs(heading.width - widths[index].width)).toBeLessThan(
              1,
            );
          });
          const crunches = await page
            .getByLabel("1001 · Ivan Petrov · Crunches", { exact: true })
            .boundingBox();
          const pushups = await page
            .getByLabel("1001 · Ivan Petrov · Push-ups", { exact: true })
            .boundingBox();
          expect(
            pushups!.x - crunches!.x - crunches!.width,
          ).toBeLessThanOrEqual(5);
          if (content!.width >= 900) {
            expect(crunches!.width).toBeLessThanOrEqual(96);
            expect(pushups!.width).toBeLessThanOrEqual(96);
            expect(tableArea!.width).toBeLessThan(content!.width);
          }
          const headerId = await stickyHeader
            .getByText("ID", { exact: true })
            .boundingBox();
          expect(Math.abs(headerId!.x - before!.x)).toBeLessThan(1);
          const after = await firstId.boundingBox();
          expect(Math.abs(after!.x - before!.x)).toBeLessThan(1);
          expect(
            await page.evaluate(
              () => document.documentElement.scrollWidth <= window.innerWidth,
            ),
          ).toBe(true);
        },
        "missing-results": async (page) => {
          const number = page.getByLabel(
            "1004 · Student 04 Example · Crunches",
            { exact: true },
          );
          const choice = page.getByLabel("1004 · Student 04 Example · Tilt", {
            exact: true,
          });
          const time = page.getByLabel("1004 · Student 04 Example · Run", {
            exact: true,
          });
          await expect(number).toHaveAttribute("type", "number");
          await expect(number).toHaveClass(/input-warning/);
          await expect(choice).toHaveClass(/border-warning/);
          await expect(time).toHaveClass(/input-warning/);
          await number.fill("0");
          await expect(choice).toHaveClass(/border-warning/);
          await expect(time).toHaveClass(/input-warning/);
          await choice.click();
          await page
            .getByRole("option", { name: "No touch", exact: true })
            .click();
          await time.fill("00:00");
          await expect(page.locator("table .loading-spinner")).toHaveCount(0);
          await page.reload();
          await expect(number).toHaveValue("0");
          await expect(number).not.toHaveClass(/input-warning/);
          await expect(choice).not.toHaveClass(/border-warning/);
          await expect(time).not.toHaveClass(/input-warning/);
          await number.clear();
          await expect(number).toHaveClass(/input-warning/);
          await choice.click();
          await page
            .getByRole("option", { name: /Not recorded|Не заполнено/ })
            .click();
          await time.clear();
          await expect(page.locator("table .loading-spinner")).toHaveCount(0);
          await page.reload();
          await expect(number).toHaveClass(/input-warning/);
          await expect(choice).toHaveClass(/border-warning/);
          await expect(time).toHaveClass(/input-warning/);
        },
        filtered: async (page) => {
          const filter = page.getByRole("checkbox", {
            name: /Show only incomplete|Показать только незаполненные/,
          });
          await filter.check();
          await expect(page.locator("tbody tr")).toHaveCount(37);
          await expect(
            page.getByLabel("1001 · Ivan Petrov · Crunches", { exact: true }),
          ).toHaveCount(0);
          await page
            .getByLabel("1004 · Student 04 Example · Tilt", { exact: true })
            .click();
          await page
            .getByRole("option", { name: "No touch", exact: true })
            .click();
          await page
            .getByLabel("1004 · Student 04 Example · Push-ups", { exact: true })
            .fill("0");
          await page
            .getByLabel("1004 · Student 04 Example · Run", { exact: true })
            .fill("00:00");
          const number = page.getByLabel(
            "1004 · Student 04 Example · Crunches",
            { exact: true },
          );
          await number.pressSequentially("42", { delay: 150 });
          await expect(page.locator("table .loading-spinner")).toHaveCount(0);
          // Finishing the last field must not remove focus after the first digit.
          await expect(number).toBeFocused();
          await expect(number).toHaveValue("42");
          await number.press("Enter");
          await expect(
            page.getByLabel("1005 · Student 05 Example · Crunches", {
              exact: true,
            }),
          ).toBeFocused();
          await expect(number).toHaveCount(0);
          await expect(page.locator("tbody tr")).toHaveCount(36);
          await filter.uncheck();
          await expect(number).toHaveValue("42");
          await expect(page.locator("tbody tr")).toHaveCount(40);
          await expect(
            page.locator("table").getByTitle(/^(Saved|Сохранено)$/),
          ).toHaveCount(0, { timeout: 5000 });
        },
        "select-keyboard": async (page) => {
          const choice = page.getByLabel("1001 · Ivan Petrov · Tilt", {
            exact: true,
          });
          await choice.click();
          const popup = page.getByRole("listbox");
          await expect(popup).toBeVisible();
          await expect(popup).toHaveClass(/bg-base-100/);
          await expect(popup).toHaveCSS("opacity", "1");
          await expect(page.locator("table").getByRole("listbox")).toHaveCount(
            0,
          );
          expect((await choice.boundingBox())!.height).toBeGreaterThanOrEqual(
            40,
          );
          await page.keyboard.press("Home");
          await page.keyboard.press("ArrowDown");
          await expect(
            page.getByRole("option", { name: "No touch", exact: true }),
          ).toBeFocused();
          await page.keyboard.press("Enter");
          await expect(choice).toHaveText("No touch");
          await expect(choice).toBeFocused();
          await choice.press("Tab");
          await expect(
            page.getByLabel("1001 · Ivan Petrov · Crunches", { exact: true }),
          ).toBeFocused();
          await choice.click();
          const firstId = await page.locator("tbody th").first().boundingBox();
          const trigger = await choice.boundingBox();
          expect(trigger!.x).toBeGreaterThanOrEqual(
            firstId!.x + firstId!.width - 1,
          );
          await page.keyboard.press("Escape");
          await expect(popup).toHaveCount(0);
          await expect(choice).toBeFocused();
          await choice.press("ArrowDown");
          await expect(popup).toBeVisible();
          await expect(
            page.locator("table").getByTitle(/^(Saved|Сохранено)$/),
          ).toHaveCount(0, { timeout: 5000 });
        },
        "invalid-number": async (page) => {
          const number = page.getByLabel("1001 · Ivan Petrov · Crunches", {
            exact: true,
          });
          const requests: unknown[] = [];
          page.on("request", (request) => {
            if (
              request.method() === "PATCH" &&
              request.url().endsWith("/results")
            )
              requests.push(request.postDataJSON());
          });
          await number.focus();
          await number.press("ControlOrMeta+A");
          await number.press("-");
          await expect(number).toHaveClass(/input-error/);
          expect(requests).toHaveLength(0);
          await number.fill("35");
          await expect(page.locator("table .loading-spinner")).toHaveCount(0);
          await expect(
            page.locator("table").getByTitle(/^(Saved|Сохранено)$/),
          ).toHaveCount(0, { timeout: 5000 });
        },
        "save-error": async (page) => {
          await page.route("**/fitness-test/sessions/*/results", (route) =>
            route.fulfill({
              status: 503,
              contentType: "application/json",
              body: JSON.stringify({ detail: "Test: connection unavailable" }),
            }),
          );
          await page
            .getByLabel("1001 · Ivan Petrov · Crunches", { exact: true })
            .fill("42");
          await page.getByText(/Test: connection unavailable/).waitFor();
          await expect(
            page.locator("table").getByTitle(/^(Saved|Сохранено)$/),
          ).toHaveCount(0);
        },
        suggestions: async (page) => {
          await page
            .getByRole("textbox", { name: /Add a student|Добавить студента/ })
            .fill("Student");
          await page
            .getByRole("button", { name: /1010 · Student 10 Example/ })
            .click({ trial: true });
        },
      },
    },
  ],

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
