import { Weekday } from "@/api/schedule-assistant/types.ts";
import { describe, expect, it } from "vitest";
import {
  audienceTeachingDays,
  programResolvedTimeSlots,
  programSemesterRange,
  resolveAudienceSemester,
  termResolvedTimeSlots,
  termSemesterRange,
} from "./programTimeSlots.ts";
import type { TimetableViewConfig } from "./timetableViewTypes.ts";
import { buildCalendarGrid } from "./timetableCalendarModel.ts";

const universityProgram = {
  code: "BS_Y1",
  name: "BS Year 1",
  groups: ["B26-01"],
  tracks: [],
};
const mfaiProgram = {
  code: "MFAI",
  name: "MFAI",
  groups: ["MFAI-01"],
  tracks: [],
  period: "mfai_1",
  time_grid: "mfai",
};

const config: TimetableViewConfig = {
  term: {
    name: "Fall 2026",
    starting_day: Weekday.MONDAY,
    sections: [
      {
        code: "core",
        name: "Core",
        programs: [universityProgram, mfaiProgram],
      },
    ],
    periods: [
      {
        id: "main",
        name: "Main",
        name_ru: "Основной",
        ...{ start_date: "2026-08-24", end_date: "2026-12-27" },
      },
      ...[
        {
          id: "mfai_1",
          name: "MFAI semester 1",
          start_date: "2026-09-01",
          end_date: "2027-01-25",
        },
      ],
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
      {
        days: [Weekday.SATURDAY],
        ...{
          id: "mfai",
          name: "MFAI",
          time_slots: [{ start_time: "09:30:00", end_time: "11:00:00" }],
        },
      },
    ],
    main_time_grid: "main",
  },
};

describe("program periods and time grids", () => {
  it("keeps each program's weekdays independent and intersects joint audiences", () => {
    expect([...audienceTeachingDays(config, ["@MFAI"])]).toEqual([
      Weekday.SATURDAY,
    ]);
    expect([...audienceTeachingDays(config, ["B26-01"])]).toEqual([
      Weekday.MONDAY,
    ]);
    expect([...audienceTeachingDays(config, ["B26-01", "MFAI-01"])]).toEqual(
      [],
    );
  });

  it("shows the selected program's calendar with its own days and pairs", () => {
    const grid = buildCalendarGrid(
      config,
      [],
      [{ key: "2027-01-11", start: "2027-01-11", end: "2027-01-17" }],
      "core",
      "MFAI",
    );
    expect(grid?.slots).toEqual([
      { start: "09:30", end: "11:00", label: "09:30–11:00" },
    ]);
    expect(grid?.weeks[0].days.map((day) => day.day)).toEqual(["Sat"]);
  });

  it("uses the referenced time grid, otherwise the term slots", () => {
    const termSlots = termResolvedTimeSlots(config);
    expect(programResolvedTimeSlots(config, mfaiProgram, termSlots)).toEqual([
      { start: "09:30", end: "11:00", label: "09:30-11:00" },
    ]);
    expect(
      programResolvedTimeSlots(config, universityProgram, termSlots),
    ).toEqual(termSlots);
  });

  it("uses the referenced period, otherwise the term semester", () => {
    const termRange = termSemesterRange(config);
    expect(programSemesterRange(config, mfaiProgram, termRange)).toEqual({
      start_date: "2026-09-01",
      end_date: "2027-01-25",
    });
    expect(programSemesterRange(config, universityProgram, termRange)).toEqual(
      termRange,
    );
  });

  it("intersects audience windows across programs", () => {
    expect(resolveAudienceSemester(config, ["@MFAI"])).toEqual({
      start_date: "2026-09-01",
      end_date: "2027-01-25",
    });
    expect(resolveAudienceSemester(config, ["B26-01", "MFAI-01"])).toEqual({
      start_date: "2026-09-01",
      end_date: "2026-12-27",
    });
  });
});
