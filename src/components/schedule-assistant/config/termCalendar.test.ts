import { Weekday } from "@/api/schedule-assistant/types.ts";
import { describe, expect, it } from "vitest";
import {
  dateToDay,
  termMainGrid,
  termSemester,
  termTeachingDays,
  termTeachingWindow,
  type TermCalendar,
} from "./termCalendar.ts";

const term: TermCalendar = {
  periods: [
    {
      id: "block_2",
      name: "Block 2",
      start_date: "2026-10-26",
      end_date: "2026-12-27",
    },
    {
      id: "main",
      name: "Main",
      start_date: "2026-08-24",
      end_date: "2026-12-27",
    },
    {
      id: "mfai",
      name: "MFAI",
      start_date: "2026-09-01",
      end_date: "2027-01-25",
    },
  ],
  main_period: "main",
  time_grids: [
    {
      id: "main",
      name: "Main",
      days: [Weekday.FRIDAY, Weekday.MONDAY],
      time_slots: [{ start_time: "09:00:00", end_time: "10:30:00" }],
    },
    {
      id: "mfai",
      name: "MFAI",
      days: [Weekday.SATURDAY, Weekday.MONDAY],
      time_slots: [{ start_time: "09:30:00", end_time: "11:00:00" }],
    },
  ],
  main_time_grid: "main",
};

describe("term calendar", () => {
  it("resolves the main period and time grid", () => {
    expect(termSemester(term)).toEqual({
      start_date: "2026-08-24",
      end_date: "2026-12-27",
    });
    expect(termMainGrid(term).id).toBe("main");
  });

  it("unites the days of every time grid in week order", () => {
    expect(termTeachingDays(term)).toEqual([
      Weekday.MONDAY,
      Weekday.FRIDAY,
      Weekday.SATURDAY,
    ]);
  });

  it("bounds every period", () => {
    expect(termTeachingWindow(term)).toEqual({
      start_date: "2026-08-24",
      end_date: "2027-01-25",
    });
  });

  it("rejects invalid dates", () => {
    expect(dateToDay("2026-01-02") - dateToDay("2026-01-01")).toBe(1);
    expect(Number.isNaN(dateToDay("2026-02-30"))).toBe(true);
  });
});
