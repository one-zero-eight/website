import type { SchemaTermPeriod } from "@/api/schedule-assistant/types.ts";
import { useLingui } from "@lingui/react/macro";
import { localizedPeriodName } from "./localizedNames.ts";
import type { WeekRange } from "./timetableViewerModel.ts";

export function TimetableWeekPeriodLabel({
  periods,
  week,
}: {
  periods: SchemaTermPeriod[];
  week: WeekRange | undefined;
}) {
  const { i18n } = useLingui();
  if (!week) return null;
  const activePeriods = periods.filter(
    (period) => period.start_date <= week.end && period.end_date >= week.start,
  );
  if (!activePeriods.length) return null;

  return (
    <span
      key={i18n.locale}
      className="shrink-0 rounded border border-[#d8dfeb] bg-[#edf4ff] px-2 py-1 text-xs font-medium text-[#1d3f70]"
    >
      {activePeriods.map((period) => localizedPeriodName(period)).join(" / ")}
    </span>
  );
}
