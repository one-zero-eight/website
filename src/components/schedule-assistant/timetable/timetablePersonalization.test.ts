import { describe, expect, it } from "vitest";
import {
  Weekday,
  type SchemaPublicTimetable,
} from "@/api/schedule-assistant/types.ts";
import { publicTimetableConfig } from "./publicTimetableConfig.ts";
import { personalColumnRailStyle } from "./timetableGroupsGridLayout.ts";
import {
  listPersonalMeetingsByDay,
  nearestPersonalMeeting,
  personalTimetableGroups,
  resolvePersonalInstructorId,
  shouldAutoNavigatePersonalGroups,
} from "./timetablePersonalization.ts";
import {
  createSelectionStore,
  meetingHighlightBits,
} from "./timetableSelectionStore.ts";
import { buildMeetings, type Meeting } from "./timetableViewerModel.ts";

const publicData: SchemaPublicTimetable = {
  term: {
    name: "Fall",
    starting_day: Weekday.MONDAY,
    sections: [
      {
        code: "core",
        name: "Core",
        programs: [{ code: "BS", name: "BS", groups: ["B", "A"] }],
      },
    ],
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
        time_slots: [{ start_time: "09:00:00", end_time: "10:30:00" }],
      },
    ],
    main_time_grid: "main",
  },
  students_groups: [{ code: "A", name: "Group A" }],
  instructors: [
    {
      id: "teacher",
      name_en: "Teacher",
      email: "teacher@innopolis.ru",
    },
  ],
  courses: [
    {
      name: "Math",
      section_code: "core",
      notes: "Bring a laptop",
      components: [
        {
          tag: "lec",
          audience: ["B"],
          sessions: [
            {
              audience: ["B"],
              dates_pattern: [
                {
                  date: "2026-09-07",
                  start_time: "09:00:00",
                  end_time: "10:30:00",
                },
              ],
            },
          ],
        },
      ],
    },
  ],
};
const config = publicTimetableConfig(publicData);
const meeting: Meeting = {
  instance_id: "a",
  course: "Math",
  tag: "lec",
  groups: ["B"],
  date: "2026-09-07",
  start: "09:00",
  end: "10:30",
  room: "101",
  instructors: "teacher",
  section: "core",
};

describe("public timetable display data", () => {
  it("builds meetings without any private config fields", () => {
    const meetings = buildMeetings(config);
    expect(meetings).toHaveLength(1);
    expect(meetings[0].notes).toBe("Bring a laptop");
    expect(meetings[0]).not.toHaveProperty("instructor_pool");
    expect(config.students_groups?.[0]).not.toHaveProperty("students");
    expect(config.courses?.[0].components[0]).not.toHaveProperty(
      "instructor_pool",
    );
  });
});

describe("personal timetable navigation", () => {
  it("orders own groups by timetable hierarchy and ignores unknown ids", () => {
    expect(
      personalTimetableGroups(config, ["A", "unknown", "B", "B"]).map(
        (group) => [group.groupId, group.label],
      ),
    ).toEqual([
      ["B", "B"],
      ["A", "Group A"],
    ]);
  });
  it("prefers a current-week meeting, ignores cancellations and other groups", () => {
    const group = personalTimetableGroups(config, ["B"])[0];
    const current = { ...meeting, date: "2026-09-11" };
    expect(
      nearestPersonalMeeting(
        [
          { ...meeting, cancelled: true, date: "2026-09-09" },
          { ...meeting, groups: ["A"], date: "2026-09-09" },
          { ...meeting, date: "2026-09-14" },
          current,
        ],
        group,
        "2026-09-09",
      ),
    ).toBe(current);
  });
  it("chooses the nearest available week when this week is empty", () => {
    const group = personalTimetableGroups(config, ["B"])[0];
    const next = { ...meeting, date: "2026-09-14" };
    expect(
      nearestPersonalMeeting(
        [{ ...meeting, date: "2026-08-31" }, next],
        group,
        "2026-09-09",
      ),
    ).toBe(next);
  });
  it("groups personal meetings by day within the selected week", () => {
    const monEarly = {
      ...meeting,
      date: "2026-09-07",
      start: "09:00",
      instance_id: "mon-early",
    };
    const monLate = {
      ...meeting,
      date: "2026-09-07",
      start: "11:00",
      instance_id: "mon-late",
    };
    const wed = { ...meeting, date: "2026-09-09", instance_id: "wed" };
    const nextWeek = {
      ...meeting,
      date: "2026-09-14",
      instance_id: "next-week",
    };
    const otherGroup = {
      ...meeting,
      date: "2026-09-08",
      groups: ["A"],
      instance_id: "other",
    };
    expect(
      listPersonalMeetingsByDay(
        [wed, monLate, nextWeek, otherGroup, monEarly],
        ["B"],
        "2026-09-07",
      ).map((day) => [
        day.date,
        day.meetings.map((item) => item.meeting.instance_id),
      ]),
    ).toEqual([
      ["2026-09-07", ["mon-early", "mon-late"]],
      ["2026-09-09", ["wed"]],
    ]);
  });
  it("labels studying groups and merges teaching meetings by email", () => {
    const studying = {
      ...meeting,
      instance_id: "study",
      instructors: "other",
    };
    const teaching = {
      ...meeting,
      instance_id: "teach",
      groups: ["A"],
      instructors: "teacher",
    };
    const both = {
      ...meeting,
      instance_id: "both",
      start: "12:00",
      instructors: "teacher",
    };
    expect(resolvePersonalInstructorId(config, "teacher@innopolis.ru")).toBe(
      "teacher",
    );
    expect(
      listPersonalMeetingsByDay(
        [teaching, studying, both],
        ["B"],
        "2026-09-07",
        {
          groupLabelsById: new Map([["B", "Group B"]]),
          instructors: config.instructors,
          instructorId: "teacher",
        },
      ).map((day) =>
        day.meetings.map((item) => [
          item.meeting.instance_id,
          item.roles,
          item.ownGroupLabels,
        ]),
      ),
    ).toEqual([
      [
        ["study", ["studying"], ["Group B"]],
        ["teach", ["teaching"], []],
        ["both", ["studying", "teaching"], ["Group B"]],
      ],
    ]);
  });
  it("auto-navigates once, after readiness, without overriding users or deep links", () => {
    const options = {
      ready: true,
      handled: false,
      userNavigated: false,
      groups: personalTimetableGroups(config, ["B"]),
    };
    expect(shouldAutoNavigatePersonalGroups(options)).toBe(true);
    for (const override of [
      { ready: false },
      { handled: true },
      { userNavigated: true },
      { focusMeetingId: "a" },
      { groups: [] },
    ]) {
      expect(
        shouldAutoNavigatePersonalGroups({ ...options, ...override }),
      ).toBe(false);
    }
  });
});

describe("personal column rail alignment", () => {
  it("uses compact column widths for merged cells and headers", () => {
    expect(personalColumnRailStyle(11, [5], 2, 100)?.backgroundPosition).toBe(
      "500px 0, 598px 0",
    );
    expect(personalColumnRailStyle(1, [0], 4, 100)?.backgroundPosition).toBe(
      "0px 0, 96px 0",
    );
  });
  it.each([
    { groupCount: 1, index: 0, railPx: 4 },
    { groupCount: 2, index: 0, railPx: 2 },
    { groupCount: 11, index: 0, railPx: 2 },
    { groupCount: 11, index: 5, railPx: 2 },
    { groupCount: 11, index: 10, railPx: 2 },
  ])(
    "aligns $railPx px rails for group $index of $groupCount",
    ({ groupCount, index, railPx }) => {
      const style = personalColumnRailStyle(groupCount, [index], railPx)!;
      expect(style.backgroundPosition).toBe(
        `${index * 135}px 0, ${(index + 1) * 135 - railPx}px 0`,
      );
      expect(style.backgroundOrigin).toBe("border-box");
      expect(style.backgroundClip).toBe("border-box");
    },
  );
});

describe("independent personal highlighting", () => {
  it("retains personal marks through selections and clears them on sign-out", () => {
    const store = createSelectionStore();
    store.setPersonalGroups(["B"]);
    expect(meetingHighlightBits(store, meeting)).toBe(4);
    store.setSelection({
      type: "meeting",
      value: "a",
      course: "Math",
      focusTag: "lec",
    });
    expect(meetingHighlightBits(store, meeting)).toBe(7);
    store.setSelection({ type: "group", value: "A" });
    expect(meetingHighlightBits(store, meeting)).toBe(4);
    store.setPersonalGroups([]);
    expect(meetingHighlightBits(store, meeting)).toBe(0);
    expect(store.getSelection()).toEqual({ type: "group", value: "A" });
  });
  it("does not highlight unrelated groups", () => {
    const store = createSelectionStore();
    store.setPersonalGroups(["A"]);
    expect(meetingHighlightBits(store, meeting)).toBe(0);
  });
});
