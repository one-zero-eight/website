import { expandStudentGroupSelectors } from "@/components/schedule-assistant/config/studentGroupSelectors.ts";
import { termTeachingWindow } from "@/components/schedule-assistant/config/termCalendar.ts";
import type {
  SchemaDateRange,
  SchemaSessionActiveWindow,
  SchemaTermPeriod,
} from "@/api/schedule-assistant/types.ts";
import { periodIdFromActive } from "./sessionWindows.ts";
import type { TimetableViewConfig } from "./timetableViewTypes.ts";
import {
  buildWeeks,
  type Meeting,
  type WeekRange,
} from "./timetableViewerModel.ts";

/** Named windows relevant to the selected programs and their series; the main period needs no extra badge. */
export function timetablePeriods(
  config: TimetableViewConfig,
  sectionCode: string,
  programCode?: string | null,
): SchemaTermPeriod[] {
  const programs = (config.term.sections ?? [])
    .filter((section) => section.code === sectionCode)
    .flatMap((section) => section.programs)
    .filter((program) => !programCode || program.code === programCode);
  const groups = new Set(
    programs.flatMap((program) => [
      ...program.groups,
      ...program.tracks.flatMap((track) => track.groups),
    ]),
  );
  const periodIds = new Set(
    programs.flatMap((program) => (program.period ? [program.period] : [])),
  );
  for (const course of config.courses ?? []) {
    if (programs.length && course.section_code !== sectionCode) continue;
    for (const component of course.components) {
      for (const series of component.sessions ?? []) {
        const periodId = periodIdFromActive(series.active);
        if (!periodId) continue;
        const audience = series.audience?.length
          ? series.audience
          : component.audience;
        if (
          programs.length &&
          audience?.length &&
          !expandStudentGroupSelectors(config, audience).some((group) =>
            groups.has(group),
          )
        )
          continue;
        periodIds.add(periodId);
      }
    }
  }
  return config.term.periods
    .filter(
      (period) =>
        period.id !== config.term.main_period && periodIds.has(period.id),
    )
    .sort((a, b) => a.start_date.localeCompare(b.start_date));
}

/** Include empty teaching weeks so a not-yet-placed period remains reachable. */
export function buildTeachingWeeks(
  config: TimetableViewConfig,
  meetings: Meeting[],
): WeekRange[] {
  if (config.term.periods.length <= 1) return buildWeeks(meetings);

  const { start_date: start, end_date: end } = termTeachingWindow(config.term);
  const weeks = new Map(buildWeeks(meetings).map((week) => [week.key, week]));
  const current = new Date(`${start}T00:00:00Z`);
  current.setUTCDate(current.getUTCDate() - ((current.getUTCDay() + 6) % 7));
  while (current.toISOString().slice(0, 10) <= end) {
    const monday = current.toISOString().slice(0, 10);
    const sunday = new Date(current);
    sunday.setUTCDate(sunday.getUTCDate() + 6);
    weeks.set(monday, {
      key: monday,
      start: monday,
      end: sunday.toISOString().slice(0, 10),
    });
    current.setUTCDate(current.getUTCDate() + 7);
  }
  return [...weeks.values()].sort((a, b) => a.start.localeCompare(b.start));
}

export function periodForWeekBoundary(
  blocks: SchemaTermPeriod[],
  week: WeekRange,
) {
  return blocks.filter(
    (block) => block.start_date >= week.start && block.start_date <= week.end,
  );
}

type CourseWithSeriesBlocks = {
  components: {
    sessions?: { active?: SchemaSessionActiveWindow | null }[] | null;
  }[];
};

export function coursePeriodIds(course: CourseWithSeriesBlocks): string[] {
  return [
    ...new Set(
      course.components.flatMap((component) =>
        (component.sessions ?? []).flatMap((series) => {
          const blockId = periodIdFromActive(series.active);
          return blockId ? [blockId] : [];
        }),
      ),
    ),
  ];
}

export function courseMatchesPeriod(
  course: CourseWithSeriesBlocks,
  blockId: string,
) {
  if (blockId === "all") return true;
  const sessions = course.components.flatMap(
    (component) => component.sessions ?? [],
  );
  return (
    !sessions.length ||
    sessions.some((series) => {
      const seriesBlockId = periodIdFromActive(series.active);
      return seriesBlockId == null || seriesBlockId === blockId;
    })
  );
}

export function rangesEqual(
  first: SchemaDateRange | null | undefined,
  second: SchemaDateRange | null | undefined,
) {
  if (!first || !second) return !first && !second;
  return (
    first.start_date === second.start_date && first.end_date === second.end_date
  );
}
