import { useLingui } from "@lingui/react/macro";

import type {
  SchemaCourseConfig,
  SchemaDateRange,
  SchemaScheduleConfig,
  SchemaWeeklyPatternSlot,
} from "@/api/schedule-assistant/types.ts";
import {
  SelectDropdown,
  type SelectDropdownOption,
} from "@/components/common/SelectDropdown.tsx";
import type { TermWeekdayKey } from "@/components/schedule-assistant/settings/weekdays.ts";
import { cn } from "@/lib/ui/cn";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  startTransition,
} from "react";

import { buildInstructorPickerOptions } from "./instructorPickerOptions.ts";
import {
  instructorIds,
  instructorValue,
  type MeetingRef,
} from "./meetingEditUtils.ts";
import {
  buildMeetingPickerIndex,
  type MeetingPickerIndex,
} from "./meetingPickerIndex.ts";
import { weeklyPickerSlots } from "./meetingPickerSchedule.ts";
import type { Meeting } from "./timetableViewerModel.ts";

export function InstructorPicker({
  config,
  meetings,
  meetingIndex,
  extraMeetings,
  pickerSelection,
  value,
  weekday,
  date,
  weeklySlot,
  active,
  audienceTokens,
  start,
  end,
  courseInstructors,
  instructorPool,
  excludeRef,
  excludeInstanceId,
  onChange,
  placeholder,
  allowEmpty = true,
  className,
  triggerClassName,
  menuClassName,
  matchTriggerWidth = false,
  showHintOnTrigger = true,
}: {
  config: SchemaScheduleConfig;
  meetings: Meeting[];
  meetingIndex: MeetingPickerIndex | null;
  extraMeetings?: Meeting[];
  pickerSelection?: Meeting[];
  value: string | string[] | null | undefined;
  weekday: TermWeekdayKey;
  date?: string;
  weeklySlot?: SchemaWeeklyPatternSlot;
  active?: SchemaDateRange | null;
  audienceTokens?: string[];
  start: string;
  end: string;
  courseInstructors?: SchemaCourseConfig["instructors"];
  instructorPool?: unknown[] | null;
  excludeRef?: MeetingRef | null;
  excludeInstanceId?: string | null;
  onChange: (value: string | string[] | null) => void;
  placeholder?: string;
  allowEmpty?: boolean;
  className?: string;
  triggerClassName?: string;
  menuClassName?: string;
  matchTriggerWidth?: boolean;
  showHintOnTrigger?: boolean;
}) {
  const { t, i18n } = useLingui();
  const selectedIds = useMemo(() => instructorIds(value), [value]);
  const [statusReady, setStatusReady] = useState(false);

  useEffect(() => {
    if (statusReady) return;
    let cancelled = false;
    let innerFrame = 0;
    const outerFrame = requestAnimationFrame(() => {
      innerFrame = requestAnimationFrame(() => {
        startTransition(() => {
          if (!cancelled) setStatusReady(true);
        });
      });
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(outerFrame);
      cancelAnimationFrame(innerFrame);
    };
  }, [
    courseInstructors,
    date,
    end,
    excludeInstanceId,
    excludeRef,
    instructorPool,
    meetingIndex,
    start,
    statusReady,
    value,
    weekday,
    weeklySlot,
    audienceTokens,
  ]);

  const [pickerOpen, setPickerOpen] = useState(false);
  const buildOptions = useCallback(
    (selection?: Meeting[]): SelectDropdownOption[] => {
      const explicitDate = date?.trim();
      const slots = explicitDate
        ? [{ date: explicitDate, start, end }]
        : weeklySlot
          ? weeklyPickerSlots(
              config,
              weeklySlot,
              audienceTokens ?? [],
              "instructor",
              active,
            )
          : [];
      const dates = slots.map((slot) => slot.date);
      const empty = allowEmpty ? [{ value: "", label: "—" }] : [];
      const hasExtras = Boolean(extraMeetings?.length);
      const meetingsForStatus = hasExtras
        ? [...meetings, ...extraMeetings!]
        : meetings;
      const indexForStatus = hasExtras
        ? buildMeetingPickerIndex(meetingsForStatus)
        : meetingIndex;
      return [
        ...empty,
        ...buildInstructorPickerOptions({
          config,
          meetings: meetingsForStatus,
          dates,
          weekly: Boolean(weeklySlot) || Boolean(selection?.length),
          selection,
          slots,
          start: start.slice(0, 5),
          end: end.slice(0, 5) || undefined,
          weekday,
          courseInstructors,
          instructorPool,
          excludeRef,
          excludeInstanceId,
          includeInstructorIds: selectedIds,
          index: indexForStatus,
          includeStatus: statusReady,
        }),
      ];
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      active,
      allowEmpty,
      config,
      courseInstructors,
      date,
      end,
      excludeInstanceId,
      excludeRef,
      extraMeetings,
      instructorPool,
      meetingIndex,
      meetings,
      start,
      statusReady,
      selectedIds,
      weekday,
      weeklySlot,
      audienceTokens,
      i18n.locale,
    ],
  );

  const options = useMemo(() => buildOptions(), [buildOptions]);
  const activeSelection = pickerOpen ? pickerSelection : undefined;
  const menuOptions = useMemo(
    () => (activeSelection?.length ? buildOptions(activeSelection) : options),
    [activeSelection, buildOptions, options],
  );

  const selectedOptions = selectedIds.map((id) =>
    options.find((option) => option.value === id),
  );
  const multiple = selectedIds.length > 1;

  function handleToggle(id: string) {
    const next = selectedIds.includes(id)
      ? selectedIds.filter((selected) => selected !== id)
      : [...selectedIds, id];
    if (allowEmpty || next.length) onChange(instructorValue(next));
  }

  return (
    <SelectDropdown
      value={selectedIds[0] ?? ""}
      onChange={(id) => onChange(id || null)}
      multiSelect={{ values: selectedIds, onToggle: handleToggle }}
      options={menuOptions}
      triggerOption={selectedOptions[0]}
      triggerContent={
        multiple ? (
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            {selectedIds.map((id, index) => {
              const option = selectedOptions[index];
              return (
                <span key={id} className="flex min-w-0 items-center gap-1.5">
                  {option?.startAdornment}
                  <span
                    data-select-value
                    className="wrap-anywhere whitespace-normal"
                  >
                    {option?.label ?? id}
                  </span>
                </span>
              );
            })}
          </span>
        ) : undefined
      }
      onOpenChange={setPickerOpen}
      placeholder={placeholder ?? t`Instructor`}
      searchable
      matchTriggerWidth={matchTriggerWidth}
      showHintOnTrigger={showHintOnTrigger}
      className={cn("w-full min-w-0", className)}
      triggerClassName={cn(
        "btn-sm w-full justify-between",
        multiple && "h-auto py-1.5",
        triggerClassName,
      )}
      menuClassName={cn("min-w-[min(100vw-2rem,22rem)]", menuClassName)}
    />
  );
}
