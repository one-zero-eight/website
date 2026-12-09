import {
  Weekday,
  type SchemaDateRange,
  type SchemaTermPeriod,
  type SchemaTermTimeGrid,
} from "@/api/schedule-assistant/types.ts";

/** Periods and time grids of a term (editor config or public timetable). */
export type TermCalendar = {
  periods: SchemaTermPeriod[];
  main_period: string;
  time_grids: SchemaTermTimeGrid[];
  main_time_grid: string;
};

/** The period with the main dates of the term; programs without their own period study in it. */
export function termMainPeriod(term: TermCalendar): SchemaTermPeriod {
  const period = term.periods.find(
    (candidate) => candidate.id === term.main_period,
  );
  if (!period) {
    throw new Error(`Main period ${term.main_period} is not in term periods`);
  }
  return period;
}

/** Dates of the main period. */
export function termSemester(term: TermCalendar): SchemaDateRange {
  const period = termMainPeriod(term);
  return { start_date: period.start_date, end_date: period.end_date };
}

/** The time grid of programs without their own grid; instructor preferences use it. */
export function termMainGrid(term: TermCalendar): SchemaTermTimeGrid {
  const timeGrid = term.time_grids.find(
    (candidate) => candidate.id === term.main_time_grid,
  );
  if (!timeGrid) {
    throw new Error(
      `Main time grid ${term.main_time_grid} is not in term time grids`,
    );
  }
  return timeGrid;
}

/** Weekdays on which any time grid teaches, in week order. */
export function termTeachingDays(term: TermCalendar): Weekday[] {
  const days = new Set(term.time_grids.flatMap((timeGrid) => timeGrid.days));
  return Object.values(Weekday).filter((day) => days.has(day));
}

/** Bounding window of all periods. */
export function termTeachingWindow(term: TermCalendar): SchemaDateRange {
  const main = termSemester(term);
  return term.periods.reduce(
    (window, period) => ({
      start_date:
        period.start_date < window.start_date
          ? period.start_date
          : window.start_date,
      end_date:
        period.end_date > window.end_date ? period.end_date : window.end_date,
    }),
    main,
  );
}

const DAY_MS = 86_400_000;

/** Days since the epoch for a valid YYYY-MM-DD date, otherwise NaN. */
export function dateToDay(value: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
  const timestamp = Date.parse(`${value}T00:00:00Z`);
  if (!Number.isFinite(timestamp)) return NaN;
  if (new Date(timestamp).toISOString().slice(0, 10) !== value) return NaN;
  return timestamp / DAY_MS;
}
