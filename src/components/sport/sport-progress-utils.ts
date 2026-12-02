import type {
  SchemaSemesterHistorySchema,
  SchemaStudentHoursSummarySchema,
} from "@/api/sport/types.ts";

export function getSportHoursProgress(hours: SchemaStudentHoursSummarySchema) {
  const earned = Math.max(0, hours.hours_from_groups + hours.self_sport_hours);
  return {
    paidDebt: Math.min(earned, hours.debt),
    semesterHours: Math.min(
      Math.max(0, earned - hours.debt),
      hours.required_hours,
    ),
    debtComplete: earned >= hours.debt,
    hoursComplete: earned >= hours.debt + hours.required_hours,
  };
}

export function hasPassedFitnessTest(
  history: SchemaSemesterHistorySchema[],
  semesterId: number,
) {
  return (
    history
      .find((semester) => semester.semester_id === semesterId)
      ?.fitness_tests.some((result) => result.is_complete && result.passed) ??
    false
  );
}
