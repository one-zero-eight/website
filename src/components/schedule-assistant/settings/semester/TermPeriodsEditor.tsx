import { formatApiErrorMessage } from "@/api/helpers/create-query-client";
import type {
  SchemaScheduleConfig,
  SchemaTermConfig,
  SchemaTermPeriod,
} from "@/api/schedule-assistant/types.ts";
import {
  useConfig,
  useUpdateTermMutation,
} from "@/components/schedule-assistant/config/useConfig.tsx";
import { DateInput } from "@/components/schedule-assistant/DateInput.tsx";
import { useSettingsSaveStatusContext } from "@/components/schedule-assistant/settings/settingsSaveStatus.tsx";
import { useTermId } from "@/components/schedule-assistant/terms/TermContext.tsx";
import { periodIdFromActive } from "@/components/schedule-assistant/timetable/sessionWindows.ts";
import { useEffect, useId, useState } from "react";

/** Names of programs whose `field` references `id`. */
export function programsReferencing(
  term: SchemaTermConfig,
  field: "period" | "time_grid",
  id: string,
): string[] {
  return (term.sections ?? []).flatMap((section) =>
    section.programs
      .filter((program) => program[field] === id)
      .map((program) => program.name || program.code),
  );
}

function seriesReferencing(config: SchemaScheduleConfig, periodId: string) {
  return (config.courses ?? []).flatMap((course) =>
    course.components.flatMap((component) =>
      (component.sessions ?? [])
        .filter((series) => periodIdFromActive(series.active) === periodId)
        .map(() => course.name_ru || course.name),
    ),
  );
}

function usageLabel(
  period: SchemaTermPeriod,
  term: SchemaTermConfig,
  config: SchemaScheduleConfig,
): string {
  const programs = programsReferencing(term, "period", period.id);
  const courses = [...new Set(seriesReferencing(config, period.id))];
  const parts = [
    period.id === term.main_period ? "программы без своего периода" : "",
    programs.length ? `программы: ${programs.join(", ")}` : "",
    courses.length ? `серии курсов: ${courses.join(", ")}` : "",
  ].filter(Boolean);
  return parts.length ? `Используют ${parts.join("; ")}` : "Не используется";
}

function validatePeriods(periods: SchemaTermPeriod[]): string | null {
  for (const period of periods) {
    if (!period.name.trim()) return "У каждого периода должно быть название.";
    if (!period.start_date || !period.end_date)
      return `Укажите даты периода «${period.name}».`;
    if (period.start_date > period.end_date)
      return `Период «${period.name}» заканчивается раньше, чем начинается.`;
  }
  return null;
}

export function TermPeriodsEditor() {
  const termId = useTermId();
  const { config } = useConfig();
  const term = config?.term;
  const {
    mutate: updateTerm,
    isPending,
    error,
    reset,
  } = useUpdateTermMutation();
  const [draft, setDraft] = useState<SchemaTermPeriod[] | null>(null);
  const fieldId = useId();
  const { setFieldDirty } = useSettingsSaveStatusContext();
  const periods = draft ?? term?.periods ?? [];
  const isDirty =
    draft !== null &&
    JSON.stringify(draft) !== JSON.stringify(term?.periods ?? []);
  const validationError = validatePeriods(periods);

  useEffect(() => {
    setFieldDirty(fieldId, isDirty);
    return () => setFieldDirty(fieldId, false);
  }, [fieldId, isDirty, setFieldDirty]);

  if (!term || !config) return null;

  const mainPeriod = periods.find((period) => period.id === term.main_period);
  const otherPeriods = periods
    .filter((period) => period.id !== term.main_period)
    .sort((a, b) => a.start_date.localeCompare(b.start_date));

  function handleChange(periodId: string, patch: Partial<SchemaTermPeriod>) {
    setDraft(
      periods.map((period) =>
        period.id === periodId ? { ...period, ...patch } : period,
      ),
    );
  }

  function handleAdd() {
    if (!mainPeriod) return;
    setDraft([
      ...periods,
      {
        id: crypto.randomUUID(),
        name: `Period ${periods.length}`,
        name_ru: `Период ${periods.length}`,
        start_date: mainPeriod.start_date,
        end_date: mainPeriod.end_date,
      },
    ]);
  }

  function handleSave() {
    if (!term || !draft || validationError) return;
    updateTerm(
      {
        params: { path: { term_id: termId } },
        body: {
          ...term,
          periods: draft.map((period) => ({
            ...period,
            name: period.name.trim(),
            name_ru: period.name_ru?.trim() || null,
          })),
        },
      },
      { onSuccess: () => setDraft(null) },
    );
  }

  function renderPeriod(period: SchemaTermPeriod, isMain: boolean) {
    if (!term || !config) return null;
    const usage = usageLabel(period, term, config);
    const isUsed =
      programsReferencing(term, "period", period.id).length > 0 ||
      seriesReferencing(config, period.id).length > 0;
    return (
      <div
        key={period.id}
        className="border-base-300 rounded-box flex min-w-0 flex-col gap-2 border p-2"
      >
        <div className="grid grid-cols-1 gap-2 @2xl/periods:grid-cols-4">
          <label className="flex min-w-0 flex-col gap-1 text-xs">
            <span className="flex items-center gap-1">
              Название (EN)
              {isMain ? (
                <span className="badge badge-primary badge-xs">Основной</span>
              ) : null}
            </span>
            <input
              className="input input-bordered input-sm w-full"
              value={period.name}
              onChange={(event) =>
                handleChange(period.id, { name: event.target.value })
              }
            />
          </label>
          <label className="flex min-w-0 flex-col gap-1 text-xs">
            <span>Название (RU)</span>
            <input
              className="input input-bordered input-sm w-full"
              value={period.name_ru ?? ""}
              onChange={(event) =>
                handleChange(period.id, { name_ru: event.target.value })
              }
            />
          </label>
          <label className="flex min-w-0 flex-col gap-1 text-xs">
            <span>Начало</span>
            <DateInput
              showWeekday
              value={period.start_date}
              max={period.end_date || undefined}
              onChange={(start_date) => handleChange(period.id, { start_date })}
            />
          </label>
          <label className="flex min-w-0 flex-col gap-1 text-xs">
            <span>Окончание</span>
            <DateInput
              showWeekday
              value={period.end_date}
              min={period.start_date || undefined}
              onChange={(end_date) => handleChange(period.id, { end_date })}
            />
          </label>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-base-content/60 text-xs">{usage}</span>
          {isMain ? null : (
            <button
              type="button"
              className="btn btn-ghost btn-error btn-sm"
              disabled={isUsed}
              title={
                isUsed
                  ? "Сначала уберите период у программ и серий занятий"
                  : undefined
              }
              onClick={() =>
                setDraft(
                  periods.filter((candidate) => candidate.id !== period.id),
                )
              }
            >
              Удалить
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <section className="border-base-300 rounded-box @container/periods flex shrink-0 flex-col gap-3 border p-3">
      <div className="flex flex-col gap-1">
        <h3 className="text-sm font-semibold">Периоды</h3>
        <p className="text-base-content/60 text-xs">
          Основной период — даты семестра. Программа со своими датами учёбы
          выбирает свой период в настройках программы. Серия занятий может идти
          только в одном периоде, например в «Блоке 2». Периоды могут
          пересекаться и выходить за даты основного.
        </p>
      </div>
      <fieldset disabled={isPending} className="flex min-w-0 flex-col gap-2">
        {mainPeriod ? renderPeriod(mainPeriod, true) : null}
        {otherPeriods.map((period) => renderPeriod(period, false))}
      </fieldset>
      <button
        type="button"
        className="btn btn-outline btn-sm self-start"
        disabled={isPending}
        onClick={handleAdd}
      >
        Добавить период
      </button>
      {validationError && draft !== null ? (
        <p className="text-error text-sm">{validationError}</p>
      ) : null}
      {error ? (
        <div className="alert alert-error alert-soft text-sm">
          Ошибка сохранения периодов: {formatApiErrorMessage(error)}
        </div>
      ) : null}
      {draft !== null ? (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={isPending || !!validationError || !isDirty}
            onClick={handleSave}
          >
            {isPending ? (
              <span className="loading loading-spinner loading-sm" />
            ) : null}
            Сохранить периоды
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={isPending}
            onClick={() => {
              setDraft(null);
              reset();
            }}
          >
            Отменить
          </button>
        </div>
      ) : null}
    </section>
  );
}
