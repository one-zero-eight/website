import { describe, expect, it } from "vitest";
import type {
  SchemaSemesterHistorySchema,
  SchemaStudentHoursSummarySchema,
} from "@/api/sport/types.ts";
import {
  getSportHoursProgress,
  hasPassedFitnessTest,
} from "./sport-progress-utils";

const hours: SchemaStudentHoursSummarySchema = {
  semester_id: 42,
  debt: 0,
  hours_from_groups: 13.5,
  self_sport_hours: 4,
  required_hours: 30,
};

function semester(
  semesterId: number,
  passed: boolean,
  complete = true,
): SchemaSemesterHistorySchema {
  return {
    semester_id: semesterId,
    semester_name: "F26",
    semester_start: "2026-08-31",
    semester_end: "2026-12-20",
    required_hours: 30,
    total_hours: 30,
    trainings: [],
    fitness_tests: [
      {
        session: {
          id: 1,
          semester_id: semesterId,
          retake: false,
          date: "2026-10-14",
          teacher: "Trainer",
        },
        exercise_results: [],
        total_score: 40,
        max_score: 40,
        passed,
        is_complete: complete,
      },
    ],
  };
}

describe("sport hours checklist", () => {
  it("includes self-sport and fractional hours", () => {
    expect(getSportHoursProgress(hours)).toEqual({
      paidDebt: 0,
      semesterHours: 17.5,
      debtComplete: true,
      hoursComplete: false,
    });
  });
  it("pays debt before counting semester hours", () => {
    expect(
      getSportHoursProgress({ ...hours, debt: 14, hours_from_groups: 6 }),
    ).toEqual({
      paidDebt: 10,
      semesterHours: 0,
      debtComplete: false,
      hoursComplete: false,
    });
    expect(
      getSportHoursProgress({ ...hours, debt: 14, hours_from_groups: 20 }),
    ).toEqual({
      paidDebt: 14,
      semesterHours: 10,
      debtComplete: true,
      hoursComplete: false,
    });
  });
  it("checks both tasks at the target and caps excess hours", () => {
    for (const hoursFromGroups of [40, 50]) {
      expect(
        getSportHoursProgress({
          ...hours,
          debt: 14,
          hours_from_groups: hoursFromGroups,
        }),
      ).toEqual({
        paidDebt: 14,
        semesterHours: 30,
        debtComplete: true,
        hoursComplete: true,
      });
    }
  });
  it("handles a zero-hour requirement without division or an unfinished task", () => {
    expect(
      getSportHoursProgress({
        ...hours,
        required_hours: 0,
        hours_from_groups: 0,
        self_sport_hours: 0,
      }),
    ).toEqual({
      paidDebt: 0,
      semesterHours: 0,
      debtComplete: true,
      hoursComplete: true,
    });
  });
});

describe("fitness checklist", () => {
  it("does not count a previous semester's successful test", () => {
    expect(
      hasPassedFitnessTest([semester(41, true), semester(42, false)], 42),
    ).toBe(false);
    expect(hasPassedFitnessTest([semester(41, true)], 42)).toBe(false);
    expect(hasPassedFitnessTest([], 42)).toBe(false);
  });
  it("requires a complete and passed test", () => {
    expect(hasPassedFitnessTest([semester(42, true, false)], 42)).toBe(false);
    expect(hasPassedFitnessTest([semester(42, false)], 42)).toBe(false);
    expect(hasPassedFitnessTest([semester(42, true)], 42)).toBe(true);
  });
  it("counts any successful attempt, including a retake", () => {
    const history = semester(42, false);
    const passed = semester(42, true).fitness_tests[0];
    history.fitness_tests.push({
      ...passed,
      session: { ...passed.session, retake: true },
    });
    expect(hasPassedFitnessTest([history], 42)).toBe(true);
  });
});
