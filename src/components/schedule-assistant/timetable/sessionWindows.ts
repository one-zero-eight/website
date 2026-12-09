import type {
  SchemaDateRange,
  SchemaSessionActiveWindow,
  SchemaTermPeriod,
} from "@/api/schedule-assistant/types.ts";
import { expandStudentGroupSelectors } from "@/components/schedule-assistant/config/studentGroupSelectors.ts";
import {
  buildGroupToProgramMap,
  programSemesterRange,
  termSemesterRange,
} from "./programTimeSlots.ts";
import type { TimetableViewConfig } from "./timetableViewTypes.ts";

export function activeForPeriod(periodId: string): SchemaSessionActiveWindow {
  return { period: periodId };
}

export function periodIdFromActive(
  active?: SchemaSessionActiveWindow | null,
): string | null {
  return active && "period" in active ? active.period : null;
}

/** Resolve a stored period reference by id. */
export function matchSessionPeriod(
  config: TimetableViewConfig,
  periodId?: string | null,
): SchemaTermPeriod | null {
  if (periodId == null) return null;
  return config.term.periods.find((period) => period.id === periodId) ?? null;
}

/** The explicit series bounds before intersecting audience teaching windows. */
export function sessionWindowRange(
  config: TimetableViewConfig,
  active?: SchemaSessionActiveWindow | null,
): SchemaDateRange | null {
  if (!active) return null;
  const range =
    "period" in active ? matchSessionPeriod(config, active.period) : active;
  if (!range || range.start_date > range.end_date) return null;
  return { start_date: range.start_date, end_date: range.end_date };
}

/** Intersect audience program windows, then apply an optional session range.
 * Program teaching windows replace, rather than intersect, the term default.
 */
export function resolveSessionWindow(
  config: TimetableViewConfig,
  audience: string[],
  active?: SchemaSessionActiveWindow | null,
): SchemaDateRange | null {
  const termRange = termSemesterRange(config);
  const groupToProgram = buildGroupToProgramMap(config);
  const groups = expandStudentGroupSelectors(config, audience);
  const windows = groups.length
    ? groups.map((group) =>
        programSemesterRange(config, groupToProgram.get(group), termRange),
      )
    : [termRange];
  const window = sessionWindowRange(config, active);
  if (active != null && !window) return null;
  if (window) windows.push(window);

  const first = windows[0];
  if (!first) return null;
  let start = first.start_date;
  let end = first.end_date;
  for (const range of windows) {
    if (!range) return null;
    if (range.start_date > start) start = range.start_date;
    if (range.end_date < end) end = range.end_date;
  }
  if (start > end) return null;
  return { start_date: start, end_date: end };
}
