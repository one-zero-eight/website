import { describe, expect, it } from "vitest";
import {
  Weekday,
  PlacementStatus,
  type SchemaComponent,
  type SchemaCourseConfig,
  type SchemaDateRange,
  type SchemaScheduleConfig,
  type SchemaWeeklyPatternSlot,
} from "@/api/schedule-assistant/types.ts";
import {
  applyCreateMeetingToCourse,
  courseComponentOptions,
  defaultCreatePlacement,
  findMatchingSessionSeries,
  previewCreateSeriesAction,
} from "./createMeetingUtils.ts";
import { draftMeetingsFromWeeklySlots } from "./sessionSeriesRows.tsx";

const first: SchemaDateRange = {
  start_date: "2026-09-01",
  end_date: "2026-09-15",
};
const second: SchemaDateRange = {
  start_date: "2026-09-16",
  end_date: "2026-09-30",
};
const slot: SchemaWeeklyPatternSlot = {
  weekday: Weekday.TUESDAY,
  start_time: "09:00:00",
  end_time: "10:30:00",
};
const config = {
  term: {
    starting_day: Weekday.MONDAY,
    sections: [],
    periods: [
      {
        id: "main",
        name: "Main",
        name_ru: "Основной",
        ...{ start_date: first.start_date, end_date: second.end_date },
      },
    ],
    main_period: "main",
    time_grids: [
      {
        id: "main",
        name: "Main",
        name_ru: "Основная",
        days: Object.values(Weekday),
        time_slots: [],
      },
    ],
    main_time_grid: "main",
  },
  students_groups: [{ code: "G" }],
} as unknown as SchemaScheduleConfig;
function componentFor(): SchemaComponent {
  return {
    tag: "lec",
    audience: ["G"],
    per_group: false,
    per_week: 1,
    instructor_pool: [],
    sessions: [
      {
        audience: ["G"],
        active: first,
        weekly_pattern: [slot],
      },
      {
        audience: ["G"],
        active: second,
        dates_pattern: [
          { date: "2026-09-22", start_time: "09:00:00", end_time: "10:30:00" },
        ],
      },
    ],
  };
}

describe("window-aware create matching", () => {
  it("matches exact stored ranges, including null, rather than equal audiences alone", () => {
    const component = componentFor();
    expect(
      findMatchingSessionSeries(component, ["G"], config, "core", {
        ...second,
      }),
    ).toBe(component.sessions![1]);
    expect(
      findMatchingSessionSeries(component, ["G"], config, "core", null),
    ).toBeNull();
    expect(
      previewCreateSeriesAction(component, ["G"], config, "core", second),
    ).toBe("append");
    expect(
      previewCreateSeriesAction(component, ["G"], config, "core", null),
    ).toBe("create");
    const course = {
      name: "Math",
      section_code: "core",
      components: [component],
    } as SchemaCourseConfig;
    expect(
      defaultCreatePlacement(course, 0, ["G"], config, "groups", second),
    ).toBe("dates_pattern");
    expect(
      defaultCreatePlacement(course, 0, ["G"], config, "calendar", first),
    ).toBe("weekly");
  });

  it("appends only to the matching block and preserves sibling windows and source data", () => {
    const course = {
      name: "Math",
      section_code: "core",
      components: [componentFor()],
    } as SchemaCourseConfig;
    const original = structuredClone(course);
    const updated = applyCreateMeetingToCourse(course, config, {
      courseIdx: 0,
      componentIdx: 0,
      audience: ["G"],
      active: second,
      placement: "dates_pattern",
      occurrences: [
        { date: "2026-09-29", start_time: "11:00", end_time: "12:30" },
      ],
    })!;
    expect(updated.components[0].sessions).toHaveLength(2);
    expect(updated.components[0].sessions![0]).toEqual(
      original.components[0].sessions![0],
    );
    expect(updated.components[0].sessions![1].dates_pattern).toHaveLength(2);
    expect(updated.components[0].sessions![1].active).toEqual(second);
    expect(course).toEqual(original);
    const unrestricted = applyCreateMeetingToCourse(updated, config, {
      courseIdx: 0,
      componentIdx: 0,
      audience: ["G"],
      active: null,
      placement: "weekly",
      weeklySlots: [slot],
    })!;
    expect(unrestricted.components[0].sessions).toHaveLength(3);
    expect(unrestricted.components[0].sessions![2].active).toBeNull();
  });

  it("uses the same selected window in component option status and append preview", () => {
    const component = componentFor();
    component.sessions = [component.sessions![0]];
    const course = {
      name: "Math",
      section_code: "core",
      components: [component],
    } as SchemaCourseConfig;
    expect(
      courseComponentOptions(
        [course],
        config,
        {
          Math: [
            {
              status: PlacementStatus.empty,
              placed: 0,
              required: 1,
              by_group: {},
            },
          ],
        },
        undefined,
        second,
      )[0],
    ).toMatchObject({ status: "empty", seriesAction: "create" });
    expect(
      courseComponentOptions(
        [course],
        config,
        {
          Math: [
            {
              status: PlacementStatus.covered,
              placed: 1,
              required: 1,
              by_group: {},
            },
          ],
        },
        undefined,
        first,
      )[0],
    ).toMatchObject({ status: "covered", seriesAction: "append" });
  });
});

describe("draft resource conflicts", () => {
  it("limits peer draft resource conflicts to the current window and ignores locked siblings", () => {
    const drafts = draftMeetingsFromWeeklySlots(
      config,
      [slot, slot, slot],
      ["G"],
      1,
      new Set(),
      1,
      second,
    );
    expect(drafts.map((meeting) => meeting.date)).toEqual([
      "2026-09-22",
      "2026-09-29",
    ]);
    expect(
      drafts.every((meeting) => meeting.instance_id.startsWith("draft:wp:2:")),
    ).toBe(true);
  });
});
