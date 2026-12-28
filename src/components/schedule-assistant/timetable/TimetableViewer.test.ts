import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
afterEach(() => vi.unstubAllGlobals());
import {
  GroupLanguage,
  SectionConfigDefault_layoutAnyOf0 as Layout,
  Weekday,
} from "@/api/schedule-assistant/types.ts";
import { ToastProvider } from "@/components/toast";
import { i18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import {
  COMPACT_GROUPS_SLOT_ROW_CLASS,
  GROUPS_MEETING_BODY_CLASS,
  GROUPS_MEETING_CLASS,
  GROUPS_MEETING_TITLE_CLASS,
} from "./timetableGroupsGridLayout.ts";
import { TimetableViewer } from "./TimetableWorkspace.tsx";
import type { TimetableViewConfig } from "./timetableViewTypes.ts";

const config: TimetableViewConfig = {
  term: {
    name: "Fall",
    starting_day: Weekday.MONDAY,
    sections: [],
    periods: [
      {
        id: "main",
        name: "Main",
        name_ru: "Основной",
        ...{ start_date: "2026-09-01", end_date: "2026-12-31" },
      },
    ],
    main_period: "main",
    time_grids: [
      {
        id: "main",
        name: "Main",
        name_ru: "Основная",
        days: [Weekday.MONDAY],
        time_slots: [],
      },
    ],
    main_time_grid: "main",
  },
  courses: [],
  instructors: [],
  rooms: [],
  students_groups: [],
};

describe("group timetable card layout constraints", () => {
  it.each([
    [Layout.groups, "Algorithms", "Алгоритмы"],
    [Layout.compact_groups, "DSA", "АиСД"],
  ] as const)(
    "shows a shared meeting in each track's language in %s",
    async (layout, english, russian) => {
      vi.stubGlobal("matchMedia", () => ({
        matches: true,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }));
      vi.stubGlobal(
        "ResizeObserver",
        class {
          observe() {}
          disconnect() {}
        },
      );
      vi.useFakeTimers();
      const container = document.createElement("div");
      const root = createRoot(container);
      const audience = ["A", "B", "C"];
      const viewerConfig: TimetableViewConfig = {
        term: {
          ...config.term,
          periods: [
            {
              ...config.term.periods[0],
              start_date: "2026-09-07",
              end_date: "2026-09-13",
            },
          ],
          time_grids: [
            {
              ...config.term.time_grids[0],
              time_slots: [{ start_time: "09:00:00", end_time: "10:30:00" }],
            },
          ],
          sections: [
            {
              code: "core",
              name: "Core",
              default_layout: layout,
              programs: [
                {
                  code: "MS",
                  name: "Masters",
                  language: GroupLanguage.en,
                  groups: [],
                  tracks: [
                    { code: "AA", name: "AA", groups: ["A", "B"] },
                    {
                      code: "CC",
                      name: "CC",
                      groups: ["C"],
                      language: GroupLanguage.ru,
                    },
                  ],
                },
              ],
            },
          ],
        },
        instructors: [
          { id: "teacher", name_en: "Alex Kim", name_ru: "Ким Алексей" },
        ],
        students_groups: audience.map((code) => ({ code })),
        courses: [
          {
            name: "Algorithms",
            name_ru: "Алгоритмы",
            short_name: "DSA",
            short_name_ru: "АиСД",
            section_code: "core",
            instructors: [],
            components: [
              {
                tag: "lec",
                audience,
                sessions: [
                  {
                    audience,
                    weekly_pattern: [
                      {
                        weekday: Weekday.MONDAY,
                        start_time: "09:00:00",
                        end_time: "10:30:00",
                        instructor: "teacher",
                        edits: [],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      };
      async function render(current: TimetableViewConfig) {
        await act(async () =>
          root.render(
            createElement(
              I18nProvider,
              { i18n },
              createElement(
                ToastProvider,
                null,
                createElement(TimetableViewer, {
                  mode: "view",
                  config: current,
                }),
              ),
            ),
          ),
        );
        await act(async () => vi.advanceTimersByTimeAsync(30));
        return [
          ...container.querySelectorAll<HTMLElement>("[data-meeting-id]"),
        ];
      }
      try {
        const cards = await render(viewerConfig);
        expect(cards).toHaveLength(2);
        expect(cards[0].closest("td")?.colSpan).toBe(2);
        expect(cards[0].textContent).toContain(english);
        expect(cards[0].textContent).toContain("Alex Kim");
        expect(cards[1].textContent).toContain(russian);
        expect(
          cards[1].querySelector("[title='Алгоритмы (lec)']"),
        ).not.toBeNull();
        expect(cards[1].textContent).toContain("Ким Алексей");
        expect(cards[0].dataset.meetingId).toBe(cards[1].dataset.meetingId);
        const updated = structuredClone(viewerConfig);
        updated.term.sections![0].programs[0].tracks[1].language = null;
        const merged = await render(updated);
        expect(merged).toHaveLength(1);
        expect(merged[0].closest("td")?.colSpan).toBe(3);
        expect(merged[0].textContent).toContain(english);
        const russianProgram = structuredClone(updated);
        russianProgram.term.sections![0].programs[0].language =
          GroupLanguage.ru;
        russianProgram.instructors![0].name_ru = null;
        const [card] = await render(russianProgram);
        expect(card.textContent).toContain(russian);
        expect(card.textContent).toContain("Alex Kim");
      } finally {
        await act(async () => root.unmount());
        vi.useRealTimers();
      }
    },
  );

  it("keeps intrinsic-width sticky titles inside a shrinkable grid column", () => {
    expect(GROUPS_MEETING_CLASS.split(" ")).toContain("min-w-0");
    expect(GROUPS_MEETING_BODY_CLASS.split(" ")).toEqual(
      expect.arrayContaining(["min-w-0", "grid-cols-[minmax(0,1fr)]"]),
    );
    expect(GROUPS_MEETING_TITLE_CLASS.split(" ")).toEqual(
      expect.arrayContaining([
        "max-w-full",
        "min-w-0",
        "wrap-anywhere",
        "whitespace-normal",
        "line-clamp-3",
        "overflow-hidden",
      ]),
    );
  });

  it("preserves a shrinkable title track and footer space in compact rows", () => {
    expect(GROUPS_MEETING_BODY_CLASS.split(" ")).toEqual(
      expect.arrayContaining([
        "min-h-0",
        "flex-1",
        "grid-rows-[minmax(0,1fr)_auto]",
      ]),
    );
    expect(COMPACT_GROUPS_SLOT_ROW_CLASS).not.toContain(
      "[&_.meeting-body]:grid-rows-",
    );
    expect(COMPACT_GROUPS_SLOT_ROW_CLASS.split(" ")).toEqual(
      expect.arrayContaining([
        "[&_.meeting-body]:gap-0",
        "[&_.meeting-footer]:gap-0",
        "[&_.meeting-title]:line-clamp-1",
        "[&_.meeting-title]:max-h-[1.25em]",
        "[&_td]:h-16!",
      ]),
    );
  });
});

describe("read-only timetable capability boundary", () => {
  it.each([true, false])(
    "mounts public viewer without configuration or query providers (desktop=%s)",
    (desktop) => {
      vi.stubGlobal("matchMedia", (query: string) => ({
        matches: desktop,
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      }));
      const html = renderToStaticMarkup(
        createElement(
          I18nProvider,
          { i18n },
          createElement(
            ToastProvider,
            null,
            createElement(TimetableViewer, { mode: "view", config }),
          ),
        ),
      );
      for (const label of ["Add class", "Edit", "Export XLSX", "Unscheduled"])
        expect(html).not.toContain(label);
    },
  );
});
