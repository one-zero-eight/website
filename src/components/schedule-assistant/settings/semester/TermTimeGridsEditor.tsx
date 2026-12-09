import { formatApiErrorMessage } from "@/api/helpers/create-query-client";
import { type SchemaTermTimeGrid } from "@/api/schedule-assistant/types.ts";
import { termMainGrid } from "@/components/schedule-assistant/config/termCalendar.ts";
import {
  TERM_WEEKDAY_KEYS,
  TERM_WEEKDAY_LABEL_RU,
  normalizeTermWeekdays,
  termWeekdayKeysToWeekdays,
  toggleTermWeekday,
} from "@/components/schedule-assistant/settings/weekdays.ts";
import { cn } from "@/lib/ui/cn";
import {
  formatTermTimeSlots,
  parseTermTimeSlotsText,
  useSemesterSettings,
  useUpdateTermMutation,
} from "@/components/schedule-assistant/config/useConfig.tsx";
import { useSettingsSaveStatusContext } from "@/components/schedule-assistant/settings/settingsSaveStatus.tsx";
import { useTermId } from "@/components/schedule-assistant/terms/TermContext.tsx";
import { useEffect, useId, useState } from "react";
import { programsReferencing } from "./TermPeriodsEditor.tsx";

/** Time grid being edited: slots stay as text until saved. */
type TimeGridDraft = Omit<SchemaTermTimeGrid, "time_slots"> & {
  slotsText: string;
};

function toDraft(timeGrid: SchemaTermTimeGrid): TimeGridDraft {
  return {
    id: timeGrid.id,
    name: timeGrid.name,
    name_ru: timeGrid.name_ru,
    days: timeGrid.days,
    slotsText: formatTermTimeSlots(timeGrid.time_slots),
  };
}

function validateTimeGrids(timeGrids: TimeGridDraft[]): string | null {
  for (const timeGrid of timeGrids) {
    if (!timeGrid.name.trim()) return "У каждой сетки должно быть название.";
    if (!timeGrid.days.length)
      return `Выберите учебные дни в сетке «${timeGrid.name}».`;
    if (
      timeGrid.slotsText
        .split("\n")
        .some(
          (line) =>
            line.trim() &&
            !/^\s*([01]\d|2[0-3]):[0-5]\d\s*-\s*([01]\d|2[0-3]):[0-5]\d\s*$/.test(
              line,
            ),
        )
    ) {
      return `В сетке «${timeGrid.name}» укажите каждый таймслот в формате 09:00-10:30.`;
    }
    const slots = parseTermTimeSlotsText(timeGrid.slotsText);
    if (!slots.length) return `Добавьте таймслоты в сетку «${timeGrid.name}».`;
    if (slots.some((slot) => !(slot.start_time < slot.end_time)))
      return `В сетке «${timeGrid.name}» таймслот заканчивается раньше, чем начинается.`;
  }
  return null;
}

export function TermTimeGridsEditor() {
  const termId = useTermId();
  const { term } = useSemesterSettings();
  const {
    mutate: updateTerm,
    isPending,
    error,
    reset,
  } = useUpdateTermMutation();
  const [draft, setDraft] = useState<TimeGridDraft[] | null>(null);
  const fieldId = useId();
  const { setFieldDirty } = useSettingsSaveStatusContext();
  const timeGrids = draft ?? (term?.time_grids ?? []).map(toDraft);
  const isDirty =
    draft !== null &&
    JSON.stringify(draft) !==
      JSON.stringify((term?.time_grids ?? []).map(toDraft));
  const validationError = validateTimeGrids(timeGrids);

  useEffect(() => {
    setFieldDirty(fieldId, isDirty);
    return () => setFieldDirty(fieldId, false);
  }, [fieldId, isDirty, setFieldDirty]);

  if (!term) return null;

  function handleChange(timeGridId: string, patch: Partial<TimeGridDraft>) {
    setDraft(
      timeGrids.map((timeGrid) =>
        timeGrid.id === timeGridId ? { ...timeGrid, ...patch } : timeGrid,
      ),
    );
  }

  function handleAdd() {
    if (!term) return;
    setDraft([
      ...timeGrids,
      {
        id: crypto.randomUUID(),
        name: `Time grid ${timeGrids.length}`,
        name_ru: `Сетка занятий ${timeGrids.length}`,
        days: [...termMainGrid(term).days],
        slotsText: formatTermTimeSlots(termMainGrid(term).time_slots),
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
          time_grids: draft.map((timeGrid) => ({
            id: timeGrid.id,
            name: timeGrid.name.trim(),
            name_ru: timeGrid.name_ru?.trim() || null,
            days: timeGrid.days,
            time_slots: parseTermTimeSlotsText(timeGrid.slotsText),
          })),
        },
      },
      { onSuccess: () => setDraft(null) },
    );
  }

  return (
    <section className="border-base-300 rounded-box @container/grids flex shrink-0 flex-col gap-3 border p-3">
      <div className="flex flex-col gap-1">
        <h3 className="text-sm font-semibold">Сетки занятий</h3>
        <p className="text-base-content/60 text-xs">
          Сетка задаёт учебные дни и таймслоты занятий. Основную сетку
          используют программы без своей сетки. Отдельную сетку можно выбрать в
          настройках программы.
        </p>
      </div>
      <fieldset disabled={isPending} className="flex min-w-0 flex-col gap-2">
        {[...timeGrids]
          .sort(
            (a, b) =>
              Number(b.id === term.main_time_grid) -
              Number(a.id === term.main_time_grid),
          )
          .map((timeGrid) => {
            const isMain = timeGrid.id === term.main_time_grid;
            const usedBy = programsReferencing(term, "time_grid", timeGrid.id);
            const weekdays = normalizeTermWeekdays(timeGrid.days);
            return (
              <div
                key={timeGrid.id}
                className="border-base-300 rounded-box flex min-w-0 flex-col gap-2 border p-2"
              >
                <div className="grid grid-cols-1 gap-2 @2xl/grids:grid-cols-3">
                  <label className="flex min-w-0 flex-col gap-1 text-xs">
                    <span className="flex items-center gap-1">
                      Название (EN){" "}
                      {isMain ? (
                        <span className="badge badge-primary badge-xs">
                          Основная
                        </span>
                      ) : null}
                    </span>
                    <input
                      className="input input-bordered input-sm w-full"
                      value={timeGrid.name}
                      onChange={(event) =>
                        handleChange(timeGrid.id, { name: event.target.value })
                      }
                    />
                  </label>
                  <label className="flex min-w-0 flex-col gap-1 text-xs">
                    <span>Название (RU)</span>
                    <input
                      className="input input-bordered input-sm w-full"
                      value={timeGrid.name_ru ?? ""}
                      onChange={(event) =>
                        handleChange(timeGrid.id, {
                          name_ru: event.target.value,
                        })
                      }
                    />
                  </label>
                  <label className="flex min-w-0 flex-col gap-1 text-xs">
                    <span>Таймслоты</span>
                    <textarea
                      className="textarea textarea-bordered textarea-sm w-full font-mono"
                      rows={Math.max(3, timeGrid.slotsText.split("\n").length)}
                      placeholder="09:30-11:00"
                      value={timeGrid.slotsText}
                      onChange={(event) =>
                        handleChange(timeGrid.id, {
                          slotsText: event.target.value,
                        })
                      }
                    />
                  </label>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-xs">Учебные дни</span>
                  <div className="flex flex-wrap gap-1">
                    {TERM_WEEKDAY_KEYS.map((key) => (
                      <button
                        key={key}
                        type="button"
                        className={cn(
                          "btn btn-sm",
                          weekdays.includes(key)
                            ? "btn-secondary"
                            : "btn-outline",
                        )}
                        onClick={() =>
                          handleChange(timeGrid.id, {
                            days: termWeekdayKeysToWeekdays(
                              toggleTermWeekday(weekdays, key),
                            ),
                          })
                        }
                      >
                        {TERM_WEEKDAY_LABEL_RU[key]}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-base-content/60 text-xs">
                    {usedBy.length
                      ? `Программы: ${usedBy.join(", ")}`
                      : isMain
                        ? "Программы без своей сетки"
                        : "Не используется программами"}
                  </span>
                  {!isMain ? (
                    <button
                      type="button"
                      className="btn btn-ghost btn-error btn-sm"
                      disabled={usedBy.length > 0}
                      title={
                        usedBy.length
                          ? "Сначала уберите сетку у программ"
                          : undefined
                      }
                      onClick={() =>
                        setDraft(
                          timeGrids.filter(
                            (candidate) => candidate.id !== timeGrid.id,
                          ),
                        )
                      }
                    >
                      Удалить
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })}
      </fieldset>
      <button
        type="button"
        className="btn btn-outline btn-sm self-start"
        disabled={isPending}
        onClick={handleAdd}
      >
        Добавить сетку
      </button>
      {validationError && draft !== null ? (
        <p className="text-error text-sm">{validationError}</p>
      ) : null}
      {error ? (
        <div className="alert alert-error alert-soft text-sm">
          Ошибка сохранения сеток: {formatApiErrorMessage(error)}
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
            Сохранить сетки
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
