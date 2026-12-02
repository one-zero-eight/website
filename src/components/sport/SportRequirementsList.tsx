import { $sport } from "@/api/sport";
import type { SchemaStudentHoursSummarySchema } from "@/api/sport/types.ts";
import { cn } from "@/lib/ui/cn";
import { Trans, useLingui } from "@lingui/react/macro";
import type { ReactNode } from "react";
import {
  getSportHoursProgress,
  hasPassedFitnessTest,
} from "./sport-progress-utils";

export function SportRequirementsList({
  hours,
  studentId,
}: {
  hours: SchemaStudentHoursSummarySchema;
  studentId: number;
}) {
  const { i18n } = useLingui();
  const {
    data: history,
    isPending,
    isError,
    refetch,
  } = $sport.useQuery("get", "/students/{student_id}/semester-history", {
    params: { path: { student_id: studentId } },
  });
  const progress = getSportHoursProgress(hours);
  const debt = i18n.number(hours.debt);
  const requiredHours = i18n.number(hours.required_hours);
  const fitnessPassed =
    history != null && hasPassedFitnessTest(history, hours.semester_id);

  return (
    <ul className="mx-auto flex w-fit max-w-full flex-col gap-2 text-sm">
      {hours.debt > 0 && (
        <SportRequirement complete={progress.debtComplete}>
          <Trans>Clear debt of {debt} sport hours</Trans>
        </SportRequirement>
      )}
      <SportRequirement complete={progress.hoursComplete}>
        <Trans>Earn {requiredHours} sport hours</Trans>
      </SportRequirement>
      <SportRequirement complete={fitnessPassed} pending={isPending}>
        <Trans>Pass the fitness test</Trans>
        {isError && (
          <div className="text-error mt-1 flex flex-wrap items-center gap-2">
            <span>
              <Trans>Fitness test results could not be loaded.</Trans>
            </span>
            <button
              type="button"
              className="btn btn-xs btn-ghost"
              onClick={() => refetch()}
            >
              <Trans>Retry</Trans>
            </button>
          </div>
        )}
      </SportRequirement>
    </ul>
  );
}

function SportRequirement({
  complete,
  pending = false,
  children,
}: {
  complete: boolean;
  pending?: boolean;
  children: ReactNode;
}) {
  const { t } = useLingui();
  return (
    <li className="flex items-start gap-2">
      {pending ? (
        <span className="skeleton size-5 shrink-0 rounded-full" />
      ) : (
        <span
          className={cn(
            "shrink-0 text-xl",
            complete
              ? "icon-[material-symbols--check-circle] text-success"
              : "icon-[material-symbols--radio-button-unchecked] text-base-content/40",
          )}
          title={complete ? t`Completed` : t`Not completed`}
        />
      )}
      <div className="min-w-0">{children}</div>
    </li>
  );
}
