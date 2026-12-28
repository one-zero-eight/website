import { formatApiErrorMessage } from "@/api/helpers/create-query-client";
import {
  localizedSectionName,
  meetingCourseShortTitle,
  meetingCourseTitle,
} from "./localizedNames.ts";
import { scheduleAssistantFetch } from "@/api/schedule-assistant";
import { useTermId } from "@/components/schedule-assistant/terms/TermContext.tsx";
import {
  GroupLanguage,
  SchemaScheduleConfig as EditableScheduleConfig,
  Weekday,
} from "@/api/schedule-assistant/types.ts";
import { SelectDropdown } from "@/components/common/SelectDropdown.tsx";
import Tooltip from "@/components/common/Tooltip.tsx";
import { DetailFullscreenModal } from "@/components/schedule-assistant/DetailFullscreenModal.tsx";
import { ReturnToChecksLink } from "@/components/schedule-assistant/checks/ReturnToChecksLink.tsx";
import {
  getScheduleSections,
  useConfig,
  usePlacementStatus,
} from "@/components/schedule-assistant/config/useConfig.tsx";
import type { TermWeekdayKey } from "@/components/schedule-assistant/settings/weekdays.ts";
import { useToast } from "@/components/toast";
import { cn } from "@/lib/ui/cn";
import { t } from "@lingui/core/macro";
import { Trans, useLingui } from "@lingui/react/macro";
import clsx from "clsx";
import {
  memo,
  createContext,
  useContext,
  startTransition,
  useCallback,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Link } from "@tanstack/react-router";
import { useMediaQuery } from "usehooks-ts";

import { CalendarCourseLegendPanel } from "./CalendarCourseLegendPanel.tsx";
import { buildCalendarCourseLegend } from "./calendarCourseLegend.ts";
import { CreateClassModal } from "./CreateClassModal.tsx";
import { buildTeachingWeeks } from "./timetableBlocks.ts";
import {
  createSelectionStore,
  SelectionStoreContext,
  useGroupHeaderHighlight,
  useMeetingHighlightBits,
  useProgramSelected,
  useResourceHeaderSelected,
  useSelectionSnapshot,
  useSelectionStore,
  usePersonalGroup,
  usePersonalGroupSet,
} from "./timetableSelectionStore.ts";
import {
  buildMeetingPickerIndex,
  type MeetingPickerIndex,
} from "./meetingPickerIndex.ts";
import {
  dateForWeekdayInWeekRange,
  suggestPlacementResources,
  type CreateMeetingCellContext,
  type CreateMeetingPreset,
  type CreateMeetingViewContext,
  type PlacementMap,
  type PlacementResourceSuggestion,
} from "./createMeetingUtils.ts";
import { EditClassModal } from "./EditClassModal.tsx";
import { MeetingDetailPanel } from "./MeetingDetailPanel.tsx";
import { InstructorDetailPanel } from "./InstructorDetailPanel.tsx";
import type { TimetableViewConfig as SchemaScheduleConfig } from "./timetableViewTypes.ts";
import { instructorIds, parseMeetingInstanceId } from "./meetingEditUtils.ts";
import {
  findProgramByNameOrCode,
  programSlotLabelForTermRow,
  programSemesterRange,
  resolveProgramTimeColumns,
  termSemesterRange,
  toMinutes as slotToMinutes,
} from "./programTimeSlots.ts";
import {
  buildCalendarGrid,
  formatCalendarWeekRange,
} from "./timetableCalendarModel.ts";
import { TimetableCalendarTable } from "./TimetableCalendarTable.tsx";
import {
  COMPACT_GROUPS_COL_PX,
  COMPACT_GROUPS_COL_WIDTH,
  COMPACT_GROUPS_SLOT_ROW_CLASS,
  GROUPS_CELL_PAD,
  GROUPS_COL_PX,
  GROUPS_COL_WIDTH,
  GROUPS_DAY_ROW_INNER_CLASS,
  GROUPS_DAY_ROW_STICKY_STYLE,
  GROUPS_GRID_HEADER_HEIGHT_DEFAULT,
  GROUPS_HEAD_PAD,
  meetingColorStyle,
  GROUPS_MEETING_BODY_CLASS,
  GROUPS_MEETING_CLASS,
  GROUPS_MEETING_FOOTER_CLASS,
  GROUPS_MEETING_LINE_CLASS,
  GROUPS_MEETING_TITLE_CLASS,
  GROUPS_PROGRAM_SEPARATOR,
  GROUPS_PROGRAM_TITLE_STICKY_CLASS,
  GROUPS_PROGRAM_TITLE_STICKY_STYLE,
  personalColumnRailStyle,
  GROUPS_SLOT_ROW_CLASS,
  GROUPS_SLOT_TIME_PAD,
  GROUPS_TABLE_CLASS,
  GROUPS_TABLE_HEAD_CLASS,
  GROUPS_TIME_COL_PX,
  GROUPS_TIME_COL_WIDTH,
} from "./timetableGroupsGridLayout.ts";
import {
  TimetableLayoutSelector,
  type TimetableLayoutMode,
} from "./TimetableLayoutSelector.tsx";
import {
  TimetableSidebarMenu,
  type PersonalLessonsState,
} from "./TimetableSidebarMenu.tsx";
import {
  buildUnarrangedComponentGroups,
  flattenUnarrangedGroups,
  findUnarrangedLesson,
  placementLabel,
  type UnarrangedComponentGroup,
  type UnarrangedLessonItem,
} from "./unarrangedLessons.ts";
import { scrollMeetingIntoCenter } from "./timetableMeetingScroll.ts";
import {
  personalTimetableGroups,
  nearestPersonalMeeting,
  shouldAutoNavigatePersonalGroups,
  type PersonalTimetableGroup,
} from "./timetablePersonalization.ts";
import {
  isTodayWeekdayInDisplayedWeek,
  todayGroupsDayRowClass,
  todayGroupsDayProgramCellClass,
  todayGroupsSlotCellClass,
  todayGroupsSlotTimeClass,
} from "./timetableTodayHighlight.ts";
import {
  WEEK_RELATIVE_DOT_CLASS,
  buildColumns,
  buildCourseColors,
  buildGrid,
  buildGroupSizeMap,
  buildInstructorLabelById,
  buildMeetings,
  buildRoomCapacityMap,
  cellSignature,
  colorBySubject,
  columnsForTab,
  compactGroupRows,
  dayKey as dayKeyFromModel,
  instructorDetailTooltip,
  meetingRoomLoadLabel,
  meetingRoomLoadOverCapacity,
  meetingSelectionKey,
  mergedMeetingsForCell,
  rebuildMeetingsForChangedCourses,
  resolveInstructorLabel,
  roomFillPercent,
  scheduleAssistantDetailTooltip,
  todayIsoDate,
  weekIndexForDate,
  weekRelativeLabel,
  weekRelativeToToday,
  weekdayLabel,
  type BuiltGrid,
  type Column,
  type Meeting,
  type MergedRow,
  type Selection,
  type TimetableGridRow,
  type WeekRange,
  type WeekRelativePosition,
} from "./timetableViewerModel.ts";

type InnerTab = "instructor" | "room" | string;
const ACTIVE_TAB_STORAGE_KEY = "schedule-assistant:timetable-active-tab";

function shallowStringRecordEqual(
  a: Record<string, unknown>,
  b: Record<string, unknown>,
) {
  const aKeys = Object.keys(a);
  const bKeys = Object.keys(b);
  if (aKeys.length !== bKeys.length) return false;
  for (const key of aKeys) {
    if (a[key] !== b[key]) return false;
  }
  return true;
}

function courseColorsEqual(
  a: Record<string, { bg: string; border: string }>,
  b: Record<string, { bg: string; border: string }>,
) {
  const aKeys = Object.keys(a);
  const bKeys = Object.keys(b);
  if (aKeys.length !== bKeys.length) return false;
  for (const key of aKeys) {
    const prev = a[key];
    const next = b[key];
    if (!next || prev.bg !== next.bg || prev.border !== next.border)
      return false;
  }
  return true;
}

function columnsEqual(a: Column[], b: Column[]) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const prev = a[i];
    const next = b[i];
    if (
      prev.yearLabel !== next.yearLabel ||
      prev.groupId !== next.groupId ||
      prev.groupLabel !== next.groupLabel ||
      prev.language !== next.language ||
      prev.programCode !== next.programCode
    ) {
      return false;
    }
  }
  return true;
}

function weeksEqual(a: WeekRange[], b: WeekRange[]) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (
      a[i].key !== b[i].key ||
      a[i].start !== b[i].start ||
      a[i].end !== b[i].end
    ) {
      return false;
    }
  }
  return true;
}

type MeetingCardProps = {
  row: MergedRow;
  grid: BuiltGrid;
  span?: number;
  hideClassTag?: boolean;
  hideRoomCapacity?: boolean;
  preferShortCourseName?: boolean;
  language?: GroupLanguage;
  selectMeeting: (valueKey: string, course: string, focusTag?: string) => void;
  openMeetingEdit?: (meeting: Meeting) => void;
  selectInstructorCell: (name: string) => void;
  selectRoomCell: (room: string) => void;
  courseColors: Record<string, { bg: string; border: string }>;
  roomCapacityById: Record<string, number>;
  groupSizeById: Record<string, number | null | undefined>;
  instructorLabelById: Record<string, string>;
};

function meetingCardPropsEqual(
  prev: MeetingCardProps,
  next: MeetingCardProps,
): boolean {
  if ((prev.span ?? 1) !== (next.span ?? 1)) return false;
  if (prev.hideClassTag !== next.hideClassTag) return false;
  if (prev.hideRoomCapacity !== next.hideRoomCapacity) return false;
  if (prev.preferShortCourseName !== next.preferShortCourseName) return false;
  if (prev.language !== next.language) return false;
  if (prev.row.sign !== next.row.sign || prev.row.count !== next.row.count)
    return false;
  const pm = prev.row.sample;
  const nm = next.row.sample;
  if (
    pm.instance_id !== nm.instance_id ||
    pm.course !== nm.course ||
    pm.course_name_ru !== nm.course_name_ru ||
    pm.course_short_name_ru !== nm.course_short_name_ru ||
    pm.course_short_name !== nm.course_short_name ||
    pm.notes !== nm.notes ||
    pm.tag !== nm.tag ||
    pm.room !== nm.room ||
    pm.start !== nm.start ||
    pm.end !== nm.end ||
    pm.off_grid !== nm.off_grid ||
    pm.off_grid_offset_minutes !== nm.off_grid_offset_minutes ||
    pm.grid_row_start !== nm.grid_row_start ||
    pm.date !== nm.date ||
    (pm.override_fields?.join("\0") ?? "") !==
      (nm.override_fields?.join("\0") ?? "") ||
    ((typeof pm.instructors === "string"
      ? [pm.instructors]
      : pm.instructors
    )?.join("\0") ?? "") !==
      ((typeof nm.instructors === "string"
        ? [nm.instructors]
        : nm.instructors
      )?.join("\0") ?? "")
  ) {
    return false;
  }
  if (prev.grid !== next.grid) return false;
  if (prev.courseColors !== next.courseColors) return false;
  if (prev.roomCapacityById !== next.roomCapacityById) return false;
  if (prev.groupSizeById !== next.groupSizeById) return false;
  if (prev.instructorLabelById !== next.instructorLabelById) return false;
  if (prev.selectMeeting !== next.selectMeeting) return false;
  if (prev.openMeetingEdit !== next.openMeetingEdit) return false;
  if (prev.selectInstructorCell !== next.selectInstructorCell) return false;
  if (prev.selectRoomCell !== next.selectRoomCell) return false;
  return true;
}

type UtilizationMeetingCardProps = MeetingCardProps & {
  mode: "instructor" | "room";
};

function utilizationMeetingCardPropsEqual(
  prev: UtilizationMeetingCardProps,
  next: UtilizationMeetingCardProps,
): boolean {
  if (prev.mode !== next.mode) return false;
  return meetingCardPropsEqual(prev, next);
}

type TimetableViewerProps = {
  focusMeetingId?: string;
  onFocusMeetingHandled?: () => void;
  returnFromChecks?: boolean;
  personalGroups?: string[];
  personalLessons?: PersonalLessonsState;
  userEmail?: string | null;
  sidebarAction?: "composer" | "student";
  showDashboardBack?: boolean;
} & (
  | { mode: "view"; config: SchemaScheduleConfig }
  | {
      mode: "edit";
      config: EditableScheduleConfig | null;
      termId: string;
      placements?: PlacementMap;
    }
);

const EMPTY_PERSONAL_GROUPS: string[] = [];
const TimetableEditConfigContext = createContext<EditableScheduleConfig | null>(
  null,
);

export function TimetableViewer(props: TimetableViewerProps) {
  const {
    config,
    focusMeetingId,
    onFocusMeetingHandled,
    returnFromChecks,
    personalGroups = EMPTY_PERSONAL_GROUPS,
    personalLessons,
    userEmail,
    sidebarAction,
    showDashboardBack = false,
  } = props;
  const editConfig = props.mode === "edit" ? props.config : null;
  const editTermId = props.mode === "edit" ? props.termId : null;
  const storageKey =
    props.mode === "edit"
      ? ACTIVE_TAB_STORAGE_KEY
      : "public:timetable-active-tab";
  const { showError } = useToast();
  const { t, i18n } = useLingui();
  const [notice, setNotice] = useState<
    { kind: "empty" } | { kind: "error"; message: string } | null
  >(null);
  const [weeks, setWeeks] = useState<WeekRange[]>([]);
  const [weekIndex, setWeekIndex] = useState(0);
  const [columns, setColumns] = useState<Column[]>([]);
  const [allMeetings, setAllMeetings] = useState<Meeting[]>([]);
  const deferredMeetings = useDeferredValue(allMeetings);
  const meetingPickerIndex = useMemo(
    () => buildMeetingPickerIndex(deferredMeetings),
    [deferredMeetings],
  );
  const coursesSnapshotRef = useRef<SchemaScheduleConfig["courses"] | null>(
    null,
  );
  const termSnapshotRef = useRef<SchemaScheduleConfig["term"] | null>(null);
  const meetingsSnapshotRef = useRef<Meeting[]>([]);
  meetingsSnapshotRef.current = allMeetings;
  const meetingsRebuildIdRef = useRef(0);
  const [courseColors, setCourseColors] = useState<
    Record<string, { bg: string; border: string }>
  >({});
  const [activeTab, setActiveTab] = useState<InnerTab>(
    () => localStorage.getItem(storageKey) || "core",
  );
  const [activeProgramCode, setActiveProgramCode] = useState<string | null>(
    null,
  );
  const [layoutMode, setLayoutMode] = useState<TimetableLayoutMode>("groups");
  const [exportPending, setExportPending] = useState(false);
  const [placeTargetKey, setPlaceTargetKey] = useState<string | null>(null);
  const [hoverPlaceCell, setHoverPlaceCell] =
    useState<CreateMeetingCellContext | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [roomCapacityById, setRoomCapacityById] = useState<
    Record<string, number>
  >({});
  const [groupSizeById, setGroupSizeById] = useState<
    Record<string, number | null | undefined>
  >({});
  const instructorLabelById = useMemo(
    () => (config ? buildInstructorLabelById(config) : {}),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [config, i18n.locale],
  );
  const [isMiddleDragScrolling, setIsMiddleDragScrolling] = useState(false);
  const [scrollToMeetingId, setScrollToMeetingId] = useState<string | null>(
    null,
  );
  const gridWrapRef = useRef<HTMLDivElement | null>(null);
  const dragScrollStateRef = useRef<{
    startX: number;
    startY: number;
    startScrollLeft: number;
    startScrollTop: number;
    horizontalScrollEl: HTMLElement;
  } | null>(null);
  const activeWeekStartRef = useRef<string | null>(null);
  const appliedFocusMeetingIdRef = useRef<string | null>(null);
  const pendingMeetingScrollRef = useRef(false);
  const userNavigatedRef = useRef(false);
  const personalNavigationHandledRef = useRef(false);
  const automaticScrollPendingRef = useRef(false);
  const initialSectionViewRef = useRef(false);
  const [scrollToGroupId, setScrollToGroupId] = useState<string | null>(null);
  const ownGroups = useMemo(
    () => (config ? personalTimetableGroups(config, personalGroups) : []),
    [config, personalGroups],
  );

  const selectionStore = useMemo(() => createSelectionStore(), []);
  const isLgUp = useMediaQuery("(min-width: 1024px)");

  useLayoutEffect(() => {
    selectionStore.setPersonalGroups(personalGroups);
  }, [selectionStore, personalGroups]);

  useEffect(() => {
    if (!config) return;
    const sections = getScheduleSections(config);
    const sectionCodes = sections.map((section) => section.code);
    if (!sectionCodes.length) return;
    const validTabs = new Set<InnerTab>([
      ...sectionCodes,
      "instructor",
      "room",
    ]);
    setActiveTab((current) => {
      const next = validTabs.has(current)
        ? current
        : (sectionCodes[0] as InnerTab);
      localStorage.setItem(storageKey, next);
      if (
        (next !== current || !initialSectionViewRef.current) &&
        next !== "instructor" &&
        next !== "room"
      ) {
        const section = sections.find((candidate) => candidate.code === next);
        const defaultLayout = section?.default_layout as
          | TimetableLayoutMode
          | null
          | undefined;
        if (
          defaultLayout === "groups" ||
          defaultLayout === "compact_groups" ||
          defaultLayout === "calendar"
        ) {
          setLayoutMode(defaultLayout);
        }
      }
      initialSectionViewRef.current = true;
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config?.term?.sections]);

  const isUtilizationTab = activeTab === "instructor" || activeTab === "room";
  const activeSectionPrograms = useMemo(
    () =>
      getScheduleSections(config).find((section) => section.code === activeTab)
        ?.programs ?? [],
    [activeTab, config],
  );

  useEffect(() => {
    setActiveProgramCode((current) => {
      if (activeSectionPrograms.some((program) => program.code === current)) {
        return current;
      }
      return activeSectionPrograms[0]?.code ?? null;
    });
  }, [activeSectionPrograms]);

  const handleExportXlsx = useCallback(async () => {
    if (!editTermId || isUtilizationTab || exportPending) return;
    setExportPending(true);
    try {
      const {
        data,
        error: downloadError,
        response,
      } = await scheduleAssistantFetch.GET(
        "/terms/{term_id}/schedule/export.xlsx",
        {
          params: { path: { term_id: editTermId } },
          parseAs: "blob",
        },
      );
      if (downloadError || !data) {
        throw downloadError ?? new Error(t`Failed to export the timetable`);
      }
      const disposition = response.headers.get("content-disposition") ?? "";
      const utfMatch = /filename\*=UTF-8''([^;]+)/i.exec(disposition);
      const asciiMatch = /filename="([^"]+)"/i.exec(disposition);
      const termLabel = String(config?.term?.name || "").trim();
      const fallbackName = termLabel ? `${termLabel}.xlsx` : "Schedule.xlsx";
      const filename = utfMatch
        ? decodeURIComponent(utfMatch[1]!)
        : asciiMatch?.[1] || fallbackName;
      const blob = data as Blob;
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      showError(t`Export error`, formatApiErrorMessage(e));
    } finally {
      setExportPending(false);
    }
  }, [config, exportPending, isUtilizationTab, showError, t, editTermId]);

  useEffect(() => {
    if (isUtilizationTab && layoutMode === "calendar") {
      setLayoutMode("groups");
    }
  }, [isUtilizationTab, layoutMode]);

  useEffect(() => {
    activeWeekStartRef.current = weeks[weekIndex]?.start ?? null;
  }, [weeks, weekIndex]);

  useEffect(() => {
    if (!config) {
      meetingsRebuildIdRef.current += 1;
      setAllMeetings([]);
      setColumns([]);
      setWeeks([]);
      setWeekIndex(0);
      activeWeekStartRef.current = null;
      coursesSnapshotRef.current = null;
      setNotice(null);
      return;
    }

    const rebuildId = ++meetingsRebuildIdRef.current;
    // Yield so modal close can paint before the heavy rebuild.
    const timer = window.setTimeout(() => {
      if (rebuildId !== meetingsRebuildIdRef.current) return;
      try {
        const nextCourses = config.courses ?? [];
        const prevCourses = coursesSnapshotRef.current;
        const termUnchanged = termSnapshotRef.current === config.term;
        const previousMeetings = meetingsSnapshotRef.current;

        const changedIndexes: number[] = [];
        if (
          prevCourses &&
          previousMeetings.length > 0 &&
          prevCourses.length === nextCourses.length
        ) {
          for (let i = 0; i < nextCourses.length; i++) {
            if (prevCourses[i] !== nextCourses[i]) changedIndexes.push(i);
          }
        }

        const coursesUnchanged =
          termUnchanged &&
          !!prevCourses &&
          previousMeetings.length > 0 &&
          prevCourses.length === nextCourses.length &&
          changedIndexes.length === 0;

        const useIncremental =
          termUnchanged &&
          changedIndexes.length > 0 &&
          changedIndexes.length <= 3 &&
          changedIndexes.length < nextCourses.length;

        let meetings = previousMeetings;
        if (!coursesUnchanged) {
          meetings = useIncremental
            ? rebuildMeetingsForChangedCourses(
                previousMeetings,
                config,
                changedIndexes,
              )
            : buildMeetings(config);
        }

        if (!meetings.length && config.term.periods.length <= 1) {
          setAllMeetings([]);
          setWeeks([]);
          setColumns([]);
          coursesSnapshotRef.current = null;
          setNotice({ kind: "empty" });
          return;
        }
        if (!config.term)
          throw new Error(
            t`config.yaml does not look like a schedule config (no term).`,
          );
        const cols = buildColumns(config);
        if (!cols.length)
          throw new Error(t`Failed to build group columns from the config.`);

        const nextWeeks = coursesUnchanged
          ? null
          : buildTeachingWeeks(config, meetings);
        const nextColors = coursesUnchanged
          ? null
          : buildCourseColors(meetings, nextCourses);
        const nextRoomCapacity = buildRoomCapacityMap(config);
        const nextGroupSize = buildGroupSizeMap(config);

        if (rebuildId !== meetingsRebuildIdRef.current) return;

        // Commit meetings synchronously. Gating this inside startTransition + a
        // cancelled flag dropped creates when modal close re-ran the effect
        // after compute but before the transition flushed — and with no further
        // config change the table stayed stale until reload.
        if (!coursesUnchanged) {
          coursesSnapshotRef.current = nextCourses;
          termSnapshotRef.current = config.term;
          setAllMeetings(meetings);
          if (nextColors) {
            setCourseColors((prev) =>
              courseColorsEqual(prev, nextColors) ? prev : nextColors,
            );
          }
          const selected = selectionStore.getSelection();
          if (selected?.type === "meeting") {
            const stillVisible = meetings.some(
              (meeting) =>
                meeting.instance_id === selected.value && !meeting.cancelled,
            );
            if (!stillVisible) {
              queueMicrotask(() => selectionStore.setSelection(null));
            }
          }
          if (nextWeeks) {
            setWeeks((prev) =>
              weeksEqual(prev, nextWeeks) ? prev : nextWeeks,
            );
            setWeekIndex((currentIndex) => {
              const preservedStart = activeWeekStartRef.current;
              if (preservedStart) {
                const preservedIndex = nextWeeks.findIndex(
                  (week) => week.start === preservedStart,
                );
                if (preservedIndex >= 0) return preservedIndex;
              }
              if (!nextWeeks.length) return 0;
              if (!preservedStart) {
                return weekIndexForDate(nextWeeks, todayIsoDate());
              }
              return Math.min(currentIndex, nextWeeks.length - 1);
            });
          }
        }

        startTransition(() => {
          if (rebuildId !== meetingsRebuildIdRef.current) return;
          setRoomCapacityById((prev) =>
            shallowStringRecordEqual(prev, nextRoomCapacity)
              ? prev
              : nextRoomCapacity,
          );
          setGroupSizeById((prev) =>
            shallowStringRecordEqual(prev, nextGroupSize)
              ? prev
              : nextGroupSize,
          );
          setColumns((prev) => (columnsEqual(prev, cols) ? prev : cols));
          setNotice(null);
        });
      } catch (e: unknown) {
        if (rebuildId === meetingsRebuildIdRef.current) {
          setNotice({
            kind: "error",
            message: String((e as Error)?.message || e),
          });
        }
      }
    }, 0);

    return () => {
      window.clearTimeout(timer);
    };
  }, [config, selectionStore, t]);

  useEffect(() => {
    function handleGlobalEsc(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      const active = document.activeElement;
      if (
        active instanceof HTMLInputElement ||
        active instanceof HTMLTextAreaElement ||
        active instanceof HTMLSelectElement
      ) {
        active.blur();
        event.preventDefault();
        return;
      }
      selectionStore.setSelection(null);
    }

    window.addEventListener("keydown", handleGlobalEsc);
    return () => window.removeEventListener("keydown", handleGlobalEsc);
  }, [selectionStore]);

  useEffect(() => {
    const wrap = gridWrapRef.current;
    if (!wrap) return;
    const targetWrap = wrap;

    function calendarDaysScrollEl() {
      return targetWrap.querySelector<HTMLElement>("#calendar-days-scroll");
    }

    function horizontalScrollEl() {
      return calendarDaysScrollEl() ?? targetWrap;
    }

    function handleWrapMouseDown(event: MouseEvent) {
      if (event.button !== 1) return;
      event.preventDefault();
      dragScrollStateRef.current = {
        startX: event.clientX,
        startY: event.clientY,
        startScrollLeft: horizontalScrollEl().scrollLeft,
        startScrollTop: targetWrap.scrollTop,
        horizontalScrollEl: horizontalScrollEl(),
      };
      setIsMiddleDragScrolling(true);
    }

    targetWrap.addEventListener("mousedown", handleWrapMouseDown, {
      capture: true,
      passive: false,
    });

    return () => {
      targetWrap.removeEventListener("mousedown", handleWrapMouseDown, {
        capture: true,
      });
    };
  }, []);

  useEffect(() => {
    function handleMouseMove(event: MouseEvent) {
      const dragState = dragScrollStateRef.current;
      const wrap = gridWrapRef.current;
      if (!dragState || !wrap) return;
      const dx = event.clientX - dragState.startX;
      const dy = event.clientY - dragState.startY;
      dragState.horizontalScrollEl.scrollLeft = dragState.startScrollLeft - dx;
      wrap.scrollTop = dragState.startScrollTop - dy;
    }

    function handleMouseUp() {
      if (!dragScrollStateRef.current) return;
      dragScrollStateRef.current = null;
      setIsMiddleDragScrolling(false);
    }

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, []);

  const grid: BuiltGrid | null = useMemo(() => {
    if (!config || !weeks.length) return null;
    const wk = weeks[weekIndex];
    if (!wk) return null;
    const visibleColumns = columnsForTab(
      activeTab,
      columns,
      deferredMeetings,
      config,
    );
    return buildGrid(
      config,
      deferredMeetings,
      wk.start,
      activeTab,
      visibleColumns,
    );
  }, [config, deferredMeetings, weeks, weekIndex, activeTab, columns]);

  const compactRows = useMemo(() => {
    if (layoutMode !== "compact_groups" || !config || isUtilizationTab) {
      return null;
    }
    const visibleColumns = columnsForTab(
      activeTab,
      columns,
      deferredMeetings,
      config,
    );
    return compactGroupRows(
      config,
      deferredMeetings,
      activeTab,
      visibleColumns,
    );
  }, [
    activeTab,
    columns,
    config,
    deferredMeetings,
    isUtilizationTab,
    layoutMode,
  ]);

  const calendarGrid = useMemo(() => {
    if (layoutMode !== "calendar" || isUtilizationTab) return null;
    if (!config || !weeks.length) return null;
    return buildCalendarGrid(
      config,
      deferredMeetings,
      weeks,
      activeTab,
      activeProgramCode ?? undefined,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    layoutMode,
    isUtilizationTab,
    config,
    deferredMeetings,
    weeks,
    activeTab,
    activeProgramCode,
    i18n.locale,
  ]);

  const showCalendarCourseLegend =
    layoutMode === "calendar" && !isUtilizationTab;
  const calendarCourseLegend = useMemo(() => {
    if (!showCalendarCourseLegend || !config) return [];
    return buildCalendarCourseLegend({
      config,
      meetings: deferredMeetings,
      sectionCode: activeTab,
      programCode: activeProgramCode,
      instructorLabelById,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    showCalendarCourseLegend,
    config,
    deferredMeetings,
    activeTab,
    activeProgramCode,
    instructorLabelById,
    i18n.locale,
  ]);

  // Sticky day-row `top` uses --sa-grid-header-height. Measuring thead on open
  // forces a full layout of the ~10k-node table. Prefer the CSS default and
  // only resync when idle / on resize.
  useEffect(() => {
    if (layoutMode === "calendar") return;

    const wrap = gridWrapRef.current;
    if (!wrap) return;

    let rafId = 0;
    let idleId = 0;
    let observer: ResizeObserver | null = null;

    const syncGridHeaderHeight = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const thead = wrap.querySelector<HTMLElement>("#table thead");
        if (!thead) return;
        const height = thead.offsetHeight;
        if (height <= 0) return;
        const next = `${height}px`;
        if (wrap.style.getPropertyValue("--sa-grid-header-height") === next) {
          return;
        }
        wrap.style.setProperty("--sa-grid-header-height", next);
      });
    };

    const startObserving = () => {
      const thead = wrap.querySelector<HTMLElement>("#table thead");
      if (!thead || observer) return;
      observer = new ResizeObserver(syncGridHeaderHeight);
      observer.observe(thead);
    };

    if (typeof window.requestIdleCallback === "function") {
      idleId = window.requestIdleCallback(startObserving, { timeout: 800 });
    } else {
      idleId = window.setTimeout(startObserving, 200) as unknown as number;
    }

    window.addEventListener("resize", syncGridHeaderHeight);

    return () => {
      cancelAnimationFrame(rafId);
      if (typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(idleId);
      } else {
        window.clearTimeout(idleId);
      }
      observer?.disconnect();
      window.removeEventListener("resize", syncGridHeaderHeight);
    };
  }, [
    layoutMode,
    activeTab,
    columns,
    grid,
    allMeetings,
    weeks,
    weekIndex,
    isUtilizationTab,
  ]);

  const prevLayoutModeRef = useRef(layoutMode);
  useEffect(() => {
    const enteredCalendar =
      layoutMode === "calendar" && prevLayoutModeRef.current !== "calendar";
    prevLayoutModeRef.current = layoutMode;
    if (!enteredCalendar || !calendarGrid) return;
    if (pendingMeetingScrollRef.current) return;
    const currentWeekRow = gridWrapRef.current?.querySelector(
      "[data-current-week]",
    );
    currentWeekRow?.scrollIntoView({ block: "start" });
  }, [layoutMode, calendarGrid]);

  const [editModalOpen, setEditModalOpen] = useState(false);

  const clearSelection = useCallback(() => {
    setEditModalOpen(false);
    selectionStore.setSelection(null);
  }, [selectionStore, setEditModalOpen]);

  const clearPlaceMode = useCallback(() => {
    setPlaceTargetKey(null);
    setHoverPlaceCell(null);
  }, []);

  const openMeetingEdit = useCallback(
    (meeting: Meeting) => {
      if (!parseMeetingInstanceId(meeting.instance_id)) return;
      setPlaceTargetKey(null);
      setHoverPlaceCell(null);
      selectionStore.setSelection({
        type: "meeting",
        value: meetingSelectionKey(meeting),
        course: meeting.course || "",
        focusTag: meeting.tag || undefined,
      });
      setEditModalOpen(true);
    },
    [selectionStore, setEditModalOpen],
  );

  const defaultLayoutForSection = useCallback(
    (sectionCode: string | undefined): TimetableLayoutMode | null => {
      if (!sectionCode || !config) return null;
      if (sectionCode === "instructor" || sectionCode === "room") {
        return "groups";
      }
      const section = getScheduleSections(config).find(
        (candidate) => candidate.code === sectionCode,
      );
      const defaultLayout = section?.default_layout as
        | TimetableLayoutMode
        | null
        | undefined;
      if (
        defaultLayout === "groups" ||
        defaultLayout === "compact_groups" ||
        defaultLayout === "calendar"
      ) {
        return defaultLayout;
      }
      return null;
    },
    [config],
  );

  const applySectionView = useCallback(
    (sectionCode: string | undefined) => {
      if (!sectionCode) return;
      setActiveTab(sectionCode as InnerTab);
      const nextLayout = defaultLayoutForSection(sectionCode);
      if (nextLayout) setLayoutMode(nextLayout);
    },
    [defaultLayoutForSection],
  );

  const applyTabChange = useCallback(
    (nextTab: InnerTab) => {
      setActiveTab(nextTab);
      localStorage.setItem(storageKey, nextTab);
      selectionStore.setSelection(null);
      setPlaceTargetKey(null);
      setHoverPlaceCell(null);
      if (nextTab === "instructor" || nextTab === "room") {
        setLayoutMode("groups");
        return;
      }
      const section = getScheduleSections(config).find(
        (candidate) => candidate.code === nextTab,
      );
      const defaultLayout = section?.default_layout as
        | TimetableLayoutMode
        | null
        | undefined;
      if (
        defaultLayout === "groups" ||
        defaultLayout === "compact_groups" ||
        defaultLayout === "calendar"
      ) {
        setLayoutMode(defaultLayout);
      }
    },
    [config, selectionStore, storageKey],
  );

  const selectMeeting = useCallback(
    (valueKey: string, course: string, focusTag?: string) => {
      setEditModalOpen(false);
      setPlaceTargetKey(null);
      setHoverPlaceCell(null);
      selectionStore.setSelection({
        type: "meeting",
        value: valueKey,
        course,
        focusTag: focusTag || undefined,
      });
    },
    [selectionStore, setEditModalOpen],
  );

  const selectInstructorCell = useCallback(
    (name: string) => {
      selectionStore.setSelection({ type: "instructor", value: name });
    },
    [selectionStore],
  );

  const selectRoomCell = useCallback(
    (room: string) => {
      selectionStore.setSelection({ type: "room", value: room });
    },
    [selectionStore],
  );

  const selectProgram = useCallback(
    (yearLabel: string) => {
      selectionStore.setSelection({ type: "program", value: yearLabel });
    },
    [selectionStore],
  );

  const selectGroup = useCallback(
    (groupId: string) => {
      selectionStore.setSelection({ type: "group", value: groupId });
    },
    [selectionStore],
  );

  const selectInstructorHeader = useCallback(
    (name: string) => {
      selectionStore.setSelection({ type: "instructor", value: name });
    },
    [selectionStore],
  );

  const selectRoomHeader = useCallback(
    (room: string) => {
      selectionStore.setSelection({ type: "room", value: room });
    },
    [selectionStore],
  );

  const navigateToMeeting = useCallback(
    (meeting: Meeting) => {
      userNavigatedRef.current = true;
      const nextWeek = weeks.length
        ? weekIndexForDate(weeks, meeting.date)
        : weekIndex;
      const weekChanged = Boolean(weeks.length) && nextWeek !== weekIndex;
      const nextTab = meeting.section as InnerTab | undefined;
      const nextLayout = defaultLayoutForSection(nextTab);
      const meetingProgram = config
        ? personalTimetableGroups(config, meeting.groups).find(
            (group) => group.sectionCode === nextTab,
          )?.programCode
        : undefined;
      if (meetingProgram) setActiveProgramCode(meetingProgram);
      const programChanged =
        nextLayout === "calendar" &&
        !!meetingProgram &&
        meetingProgram !== activeProgramCode;
      const tabChanged = Boolean(nextTab) && nextTab !== activeTab;
      const layoutChanged = Boolean(nextLayout) && nextLayout !== layoutMode;

      const applySelection = () => {
        setEditModalOpen(false);
        setPlaceTargetKey(null);
        setHoverPlaceCell(null);
        selectionStore.setSelection({
          type: "meeting",
          value: meeting.instance_id,
          course: meeting.course,
          focusTag: meeting.tag || undefined,
        });
      };

      // Defer selection: sync store updates re-render the detail panel and can
      // unmount the click target before document's click listener runs; that
      // listener then fails closest(".detail") and clears the new selection.
      // Also avoids ~370 useSyncExternalStore subscribers blocking scroll.
      if (!weekChanged && !tabChanged && !layoutChanged && !programChanged) {
        const scrolled = scrollMeetingIntoCenter(
          gridWrapRef.current,
          meeting.instance_id,
          meeting.date,
        );
        requestAnimationFrame(applySelection);
        if (!scrolled) {
          pendingMeetingScrollRef.current = true;
          setScrollToMeetingId(meeting.instance_id);
        }
        return;
      }

      pendingMeetingScrollRef.current = true;
      if (weeks.length) {
        setWeekIndex(nextWeek);
      }
      applySectionView(nextTab);
      requestAnimationFrame(applySelection);
      setScrollToMeetingId(meeting.instance_id);
    },
    [
      activeTab,
      activeProgramCode,
      config,
      applySectionView,
      defaultLayoutForSection,
      layoutMode,
      selectionStore,
      setEditModalOpen,
      weekIndex,
      weeks,
    ],
  );

  const navigateToPersonalGroup = useCallback(
    (group: PersonalTimetableGroup) => {
      const nextLayout =
        defaultLayoutForSection(group.sectionCode) ?? layoutMode;
      applySectionView(group.sectionCode);
      setActiveProgramCode(group.programCode);
      const meeting = nearestPersonalMeeting(
        allMeetings,
        group,
        todayIsoDate(),
      );
      if (nextLayout === "calendar" && meeting) {
        pendingMeetingScrollRef.current = true;
        setScrollToMeetingId(meeting.instance_id);
        setWeekIndex(weekIndexForDate(weeks, meeting.date));
      } else {
        setScrollToGroupId(group.groupId);
      }
    },
    [allMeetings, applySectionView, defaultLayoutForSection, layoutMode, weeks],
  );

  useEffect(() => {
    if (
      !shouldAutoNavigatePersonalGroups({
        ready: !!grid && allMeetings === deferredMeetings,
        handled: personalNavigationHandledRef.current,
        userNavigated: userNavigatedRef.current,
        focusMeetingId,
        groups: ownGroups,
      })
    )
      return;
    personalNavigationHandledRef.current = true;
    automaticScrollPendingRef.current = true;
    navigateToPersonalGroup(ownGroups[0]!);
  }, [
    allMeetings,
    deferredMeetings,
    focusMeetingId,
    grid,
    navigateToPersonalGroup,
    ownGroups,
  ]);

  useLayoutEffect(() => {
    if (!scrollToGroupId) return;
    const wrap = gridWrapRef.current;
    if (!wrap) return;
    const scroll = () => {
      const head = wrap.querySelector<HTMLElement>(
        `th.group-head[data-group-id="${CSS.escape(scrollToGroupId)}"]`,
      );
      if (!head) return false;
      head.scrollIntoView({ inline: "center", block: "nearest" });
      automaticScrollPendingRef.current = false;
      setScrollToGroupId(null);
      return true;
    };
    if (scroll()) return;
    const observer = new MutationObserver(() => {
      if (scroll()) observer.disconnect();
    });
    observer.observe(wrap, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [scrollToGroupId, activeTab, grid, layoutMode]);

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createCellContext, setCreateCellContext] =
    useState<CreateMeetingCellContext | null>(null);
  const [createPresetSnapshot, setCreatePresetSnapshot] =
    useState<CreateMeetingPreset | null>(null);

  const createViewContext = useMemo((): CreateMeetingViewContext => {
    const sectionCode =
      !isUtilizationTab && activeTab !== "instructor" && activeTab !== "room"
        ? activeTab
        : undefined;
    return {
      sectionCode,
      groupId: createCellContext?.groupId,
    };
  }, [activeTab, createCellContext?.groupId, isUtilizationTab]);

  const unarrangedViewContext = useMemo((): CreateMeetingViewContext => {
    const sectionCode =
      !isUtilizationTab && activeTab !== "instructor" && activeTab !== "room"
        ? activeTab
        : undefined;
    return { sectionCode };
  }, [activeTab, isUtilizationTab]);

  const placements = props.mode === "edit" ? props.placements : undefined;
  const unarrangedGroups = useMemo(() => {
    if (!editConfig || isUtilizationTab || !placements) return [];
    const courses = editConfig.courses ?? [];
    return buildUnarrangedComponentGroups(
      courses,
      editConfig,
      placements,
      unarrangedViewContext,
      instructorLabelById,
    );
  }, [
    editConfig,
    placements,
    instructorLabelById,
    isUtilizationTab,
    unarrangedViewContext,
  ]);

  const placePending = createModalOpen && Boolean(createPresetSnapshot);
  const unarrangedFreezeRef = useRef<UnarrangedComponentGroup[] | null>(null);
  if (placePending) {
    unarrangedFreezeRef.current ??= unarrangedGroups;
  } else {
    unarrangedFreezeRef.current = null;
  }
  const panelUnarrangedGroups = unarrangedFreezeRef.current ?? unarrangedGroups;

  const unarrangedItems = useMemo(
    () => flattenUnarrangedGroups(panelUnarrangedGroups),
    [panelUnarrangedGroups],
  );

  const placeTarget = useMemo(
    () => findUnarrangedLesson(unarrangedItems, placeTargetKey),
    [placeTargetKey, unarrangedItems],
  );

  const placeGhostPreview = useMemo((): PlacementResourceSuggestion | null => {
    if (!placeTarget || !hoverPlaceCell || !editConfig) return null;
    const course = editConfig.courses?.[placeTarget.courseIdx];
    if (!course) return null;
    return suggestPlacementResources({
      config: editConfig,
      meetings: allMeetings,
      index: meetingPickerIndex,
      cell: hoverPlaceCell,
      course,
      componentIdx: placeTarget.componentIdx,
      audience: placeTarget.audience,
      layoutMode,
    });
  }, [
    allMeetings,
    editConfig,
    hoverPlaceCell,
    layoutMode,
    meetingPickerIndex,
    placeTarget,
  ]);

  const placeGhostRoom = placeGhostPreview?.room?.trim() || "";
  const placeGhostInstructorIds = instructorIds(placeGhostPreview?.instructor);

  useEffect(() => {
    if (!placeTargetKey) return;
    if (!placeTarget) {
      setPlaceTargetKey(null);
      setHoverPlaceCell(null);
    }
  }, [placeTarget, placeTargetKey]);

  useEffect(() => {
    if (!placeTargetKey || createModalOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setPlaceTargetKey(null);
      setHoverPlaceCell(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [createModalOpen, placeTargetKey]);

  const handleSelectUnarranged = useCallback(
    (item: UnarrangedLessonItem) => {
      if (placeTargetKey === item.key) {
        clearPlaceMode();
        return;
      }
      selectionStore.setSelection(null);
      setPlaceTargetKey(item.key);
      setHoverPlaceCell(null);
      if (!isLgUp) setMobileMenuOpen(false);

      const scrollGroupId = item.groupIds[0];
      if (!scrollGroupId || layoutMode !== "groups") return;
      requestAnimationFrame(() => {
        const head = gridWrapRef.current?.querySelector(
          `th.group-head[data-group-id="${CSS.escape(scrollGroupId)}"]`,
        );
        head?.scrollIntoView({
          inline: "center",
          block: "nearest",
          behavior: "smooth",
        });
      });
    },
    [clearPlaceMode, isLgUp, layoutMode, placeTargetKey, selectionStore],
  );

  const handleEmptyCellClick = useCallback(
    (context: CreateMeetingCellContext) => {
      if (createModalOpen) return;
      setCreateCellContext(context);
      setCreatePresetSnapshot(
        placeTarget
          ? {
              courseIdx: placeTarget.courseIdx,
              componentIdx: placeTarget.componentIdx,
              audience: [...placeTarget.audience],
            }
          : null,
      );
      setHoverPlaceCell(null);
      setCreateModalOpen(true);
    },
    [createModalOpen, placeTarget],
  );

  const handleToolbarCreateClick = useCallback(() => {
    if (createModalOpen) return;
    setCreateCellContext(null);
    setCreatePresetSnapshot(null);
    setHoverPlaceCell(null);
    setCreateModalOpen(true);
  }, [createModalOpen]);

  const handleCreateModalOpenChange = useCallback((open: boolean) => {
    setCreateModalOpen(open);
    if (!open) {
      setCreateCellContext(null);
      setCreatePresetSnapshot(null);
    }
  }, []);

  useEffect(() => {
    if (!focusMeetingId) {
      appliedFocusMeetingIdRef.current = null;
      return;
    }
    if (!allMeetings.length || !weeks.length) return;
    if (appliedFocusMeetingIdRef.current === focusMeetingId) return;

    const meeting = allMeetings.find(
      (entry) => entry.instance_id === focusMeetingId,
    );
    if (!meeting) return;

    appliedFocusMeetingIdRef.current = focusMeetingId;
    pendingMeetingScrollRef.current = true;
    setWeekIndex(weekIndexForDate(weeks, meeting.date));
    applySectionView(meeting.section);
    const program = config
      ? personalTimetableGroups(config, meeting.groups).find(
          (group) => group.sectionCode === meeting.section,
        )?.programCode
      : undefined;
    if (program) setActiveProgramCode(program);
    selectionStore.setSelection({
      type: "meeting",
      value: meeting.instance_id,
      course: meeting.course,
      focusTag: meeting.tag || undefined,
    });
    setScrollToMeetingId(meeting.instance_id);
  }, [
    allMeetings,
    applySectionView,
    config,
    focusMeetingId,
    selectionStore,
    weeks,
  ]);

  useEffect(() => {
    if (!scrollToMeetingId) return;

    let cancelled = false;
    let attempts = 0;

    const tryScroll = () => {
      if (cancelled) return;
      const focusMeeting =
        meetingsSnapshotRef.current.find(
          (entry) => entry.instance_id === scrollToMeetingId,
        ) ?? null;
      const scrolled = scrollMeetingIntoCenter(
        gridWrapRef.current,
        scrollToMeetingId,
        focusMeeting?.date,
      );
      if (scrolled) {
        pendingMeetingScrollRef.current = false;
        automaticScrollPendingRef.current = false;
        setScrollToMeetingId(null);
        onFocusMeetingHandled?.();
        return;
      }
      attempts += 1;
      if (attempts < 45) {
        requestAnimationFrame(tryScroll);
      }
    };

    requestAnimationFrame(tryScroll);
    return () => {
      cancelled = true;
    };
  }, [
    scrollToMeetingId,
    grid,
    calendarGrid,
    weekIndex,
    activeTab,
    layoutMode,
    onFocusMeetingHandled,
  ]);

  useEffect(() => {
    const clearIgnoreSelectors = [
      ".meeting",
      ".year-head",
      ".group-head",
      ".clickable",
      ".detail",
      ".schedule-assistant-toolbar",
      "button",
      "input",
      "select",
      "summary",
      "details",
    ];
    const onDocClick = (ev: MouseEvent) => {
      // Prefer composedPath: a sync re-render can detach ev.target mid-click,
      // so closest() on the target alone misses ancestors that were in the path.
      const path = ev.composedPath();
      for (const node of path) {
        if (!(node instanceof Element)) continue;
        if (clearIgnoreSelectors.some((selector) => node.matches(selector))) {
          return;
        }
      }
      selectionStore.setSelection(null);
    };
    document.addEventListener("click", onDocClick);
    return () => document.removeEventListener("click", onDocClick);
  }, [selectionStore]);

  function handleUserNavigation() {
    userNavigatedRef.current = true;
    if (!automaticScrollPendingRef.current) return;
    automaticScrollPendingRef.current = false;
    pendingMeetingScrollRef.current = false;
    setScrollToGroupId(null);
    setScrollToMeetingId(null);
  }

  if (!config) {
    return (
      <div className="text-base-content/70 flex h-full items-center justify-center p-4 text-sm">
        <Trans>Upload config.yaml in the “Settings” tab.</Trans>
      </div>
    );
  }

  const weekNumber = weekIndex + 1;
  const weekCount = weeks.length;
  const weekRange = weeks[weekIndex]
    ? formatCalendarWeekRange(weeks[weekIndex]!.start, weeks[weekIndex]!.end)
    : "";
  const weekLabel = !weeks.length
    ? t`No weeks`
    : t`Week ${weekNumber}/${weekCount}: ${weekRange}`;
  const weekRelative: WeekRelativePosition | null = weeks[weekIndex]
    ? weekRelativeToToday(weeks[weekIndex]!)
    : null;
  return (
    <TimetableEditConfigContext.Provider value={editConfig}>
      <SelectionStoreContext.Provider value={selectionStore}>
        <div
          className="font-rubik text-base-content flex min-h-0 flex-1 flex-col leading-[1.45] antialiased"
          onPointerDownCapture={handleUserNavigation}
          onKeyDownCapture={handleUserNavigation}
          onWheelCapture={handleUserNavigation}
          onTouchMoveCapture={handleUserNavigation}
        >
          <div className="flex h-full min-h-0 w-full flex-1 flex-col gap-3 px-4 pt-4 pb-0">
            <div className="grid h-full min-h-0 w-full flex-1 grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_360px] lg:grid-rows-[minmax(0,1fr)]">
              <div className="-ml-4 flex min-h-0 min-w-0 flex-col overflow-hidden">
                {notice ? (
                  <div
                    className={cn(
                      "alert alert-soft mx-2 mt-2 shrink-0 py-2 text-sm",
                      notice.kind === "empty" && props.mode === "view"
                        ? "alert-info"
                        : "alert-error",
                    )}
                  >
                    {notice.kind === "error"
                      ? notice.message
                      : props.mode === "view"
                        ? t`There are no classes in the timetable yet.`
                        : t`No classes found in config.yaml.`}
                  </div>
                ) : null}

                <div
                  id="tableStage"
                  data-theme="light"
                  className="rounded-tr-box relative flex min-h-0 flex-1 flex-col overflow-hidden border border-[#d8dfeb] bg-white"
                >
                  {!personalLessons && ownGroups.length ? (
                    <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-[#d8dfeb] px-2 py-1 text-xs">
                      <span className="font-semibold text-emerald-700">
                        <Trans>My groups</Trans>
                      </span>
                      {ownGroups.map((group) => (
                        <button
                          type="button"
                          key={group.groupId}
                          className="btn btn-xs btn-ghost text-emerald-700"
                          onClick={() => navigateToPersonalGroup(group)}
                        >
                          {group.label}
                        </button>
                      ))}
                    </div>
                  ) : null}
                  <div className="schedule-assistant-toolbar flex shrink-0 flex-wrap items-center gap-2 border-b border-[#d8dfeb] px-2 py-1 text-sm">
                    {showDashboardBack ? (
                      <Link
                        to="/"
                        className="btn btn-sm btn-ghost btn-circle p-0"
                        title={t`Back`}
                      >
                        <span className="icon-[material-symbols--arrow-back-rounded] text-xl" />
                      </Link>
                    ) : null}
                    {returnFromChecks ? <ReturnToChecksLink /> : null}
                    {layoutMode === "calendar" &&
                    activeSectionPrograms.length > 1 ? (
                      <TimetableProgramTabs
                        programs={activeSectionPrograms}
                        activeProgramCode={activeProgramCode}
                        onProgramChange={(programCode) => {
                          setActiveProgramCode(programCode);
                          selectionStore.setSelection(null);
                          setPlaceTargetKey(null);
                          setHoverPlaceCell(null);
                        }}
                      />
                    ) : null}
                    {layoutMode !== "calendar" ? (
                      <div className="flex shrink-0 items-center gap-1.5">
                        <div className="join">
                          <button
                            type="button"
                            className="btn btn-xs join-item min-h-8 min-w-8 px-0"
                            title={t`Previous week`}
                            disabled={weekIndex <= 0 || !weeks.length}
                            onClick={() => {
                              if (weekIndex > 0) setWeekIndex((i) => i - 1);
                            }}
                          >
                            ‹
                          </button>
                          <span
                            className="join-item btn btn-xs btn-ghost no-animation text-base-content inline-flex h-auto min-h-8 max-w-[min(100vw-8rem,28rem)] min-w-[10.5rem] cursor-default items-center justify-center px-2 py-1 text-center text-sm leading-tight font-normal whitespace-nowrap normal-case"
                            role="status"
                          >
                            {weekLabel}
                          </span>
                          <button
                            type="button"
                            className="btn btn-xs join-item min-h-8 min-w-8 px-0"
                            title={t`Next week`}
                            disabled={
                              weekIndex >= weeks.length - 1 || !weeks.length
                            }
                            onClick={() => {
                              if (weekIndex < weeks.length - 1)
                                setWeekIndex((i) => i + 1);
                            }}
                          >
                            ›
                          </button>
                        </div>
                        {weekRelative ? (
                          <Tooltip content={weekRelativeLabel(weekRelative)}>
                            <span className="inline-flex size-5 shrink-0 items-center justify-center">
                              <span
                                className={clsx(
                                  "inline-block size-2.5 rounded-full",
                                  WEEK_RELATIVE_DOT_CLASS[weekRelative],
                                )}
                              />
                            </span>
                          </Tooltip>
                        ) : null}
                      </div>
                    ) : null}
                    <div className="ml-auto flex shrink-0 items-center gap-2">
                      {editConfig && !isUtilizationTab ? (
                        <button
                          type="button"
                          className="btn btn-primary btn-xs gap-1"
                          onClick={handleToolbarCreateClick}
                        >
                          <span className="icon-[material-symbols--add-rounded] text-base" />
                          <Trans>Add class</Trans>
                        </button>
                      ) : null}
                      {!isLgUp ? (
                        <button
                          type="button"
                          className="btn btn-xs btn-ghost gap-1"
                          onClick={() => setMobileMenuOpen(true)}
                        >
                          <span className="icon-[material-symbols--playlist-add-check-rounded] text-base" />
                          <Trans>Menu</Trans>
                        </button>
                      ) : null}
                      {editConfig ? (
                        <button
                          type="button"
                          className="btn btn-xs btn-ghost gap-1"
                          title={
                            isUtilizationTab
                              ? t`Export is not available on the instructor and location tabs`
                              : t`Export all sections to XLSX`
                          }
                          disabled={
                            isUtilizationTab || exportPending || !config
                          }
                          onClick={() => {
                            void handleExportXlsx();
                          }}
                        >
                          {exportPending ? (
                            <span className="loading loading-spinner loading-xs" />
                          ) : (
                            <span className="icon-[material-symbols--download-rounded] text-base" />
                          )}
                          <Trans>Export XLSX</Trans>
                        </button>
                      ) : null}
                      <TimetableLayoutSelector
                        layoutMode={layoutMode}
                        onLayoutModeChange={setLayoutMode}
                        calendarDisabled={isUtilizationTab}
                      />
                      <TimetableTabSelector
                        config={config}
                        activeTab={activeTab}
                        onTabChange={applyTabChange}
                      />
                    </div>
                  </div>

                  <div
                    id="gridWrap"
                    ref={gridWrapRef}
                    className={clsx(
                      "min-h-0 flex-1 [scrollbar-width:thin] overflow-auto overscroll-x-contain bg-white pb-4 [overflow-anchor:none]",
                      isMiddleDragScrolling ? "cursor-grabbing" : "cursor-auto",
                    )}
                    style={
                      {
                        "--sa-time-col-width": `${GROUPS_TIME_COL_PX}px`,
                        "--sa-grid-header-height":
                          GROUPS_GRID_HEADER_HEIGHT_DEFAULT,
                      } as React.CSSProperties
                    }
                  >
                    {!grid && !notice ? (
                      <div className="text-base-content/60 flex h-full min-h-48 items-center justify-center gap-2 text-sm">
                        <span className="skeleton h-24 w-3/4" />
                      </div>
                    ) : (
                      <div
                        className={cn(
                          showCalendarCourseLegend &&
                            "flex min-h-full min-w-max items-start",
                        )}
                      >
                        <div
                          className={cn(
                            showCalendarCourseLegend &&
                              "min-w-[min(72rem,calc(100vw-2rem))] shrink-0",
                          )}
                        >
                          <TimetableMainGrid
                            layoutMode={layoutMode}
                            isUtilizationTab={isUtilizationTab}
                            calendarGrid={calendarGrid}
                            grid={grid}
                            compactRows={compactRows}
                            activeWeek={weeks[weekIndex] ?? null}
                            columns={columns}
                            activeTab={activeTab}
                            allMeetings={allMeetings}
                            config={config}
                            courseColors={courseColors}
                            roomCapacityById={roomCapacityById}
                            groupSizeById={groupSizeById}
                            instructorLabelById={instructorLabelById}
                            selectMeeting={selectMeeting}
                            openMeetingEdit={
                              editConfig ? openMeetingEdit : undefined
                            }
                            selectInstructorCell={selectInstructorCell}
                            selectRoomCell={selectRoomCell}
                            selectInstructorHeader={selectInstructorHeader}
                            selectRoomHeader={selectRoomHeader}
                            selectProgram={selectProgram}
                            selectGroup={selectGroup}
                            clearSelection={clearSelection}
                            onEmptyCellClick={
                              !editConfig || isUtilizationTab
                                ? undefined
                                : handleEmptyCellClick
                            }
                            placeTarget={
                              layoutMode === "compact_groups"
                                ? null
                                : placeTarget
                            }
                            placeGhostRoom={placeGhostRoom}
                            placeGhostInstructorIds={placeGhostInstructorIds}
                            hoverPlaceCell={hoverPlaceCell}
                            onHoverPlaceCell={
                              placeTarget ? setHoverPlaceCell : undefined
                            }
                          />
                        </div>
                        {showCalendarCourseLegend ? (
                          <CalendarCourseLegendPanel
                            rows={calendarCourseLegend}
                            className="sticky top-0 w-lg shrink-0 self-start border-l border-[#d8dfeb] p-3"
                          />
                        ) : null}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <aside
                className="detail border-base-300 bg-base-100 rounded-box hidden min-h-0 w-full flex-col overflow-hidden border lg:col-start-2 lg:mb-4 lg:flex lg:h-[calc(100%-1rem)]"
                id="detail"
              >
                {isLgUp ? (
                  <div className="flex min-h-0 min-w-0 flex-1 [scrollbar-width:thin] flex-col gap-3 overflow-y-auto p-3">
                    <TimetableDetailPanel
                      allMeetings={allMeetings}
                      meetingPickerIndex={meetingPickerIndex}
                      config={config}
                      clearSelection={clearSelection}
                      onNavigateToMeeting={navigateToMeeting}
                      chrome="aside"
                      activeDate={weeks[weekIndex]?.start ?? todayIsoDate()}
                      editModalOpen={editModalOpen}
                      onEditModalOpenChange={setEditModalOpen}
                      unarrangedGroups={panelUnarrangedGroups}
                      placeTargetKey={placeTargetKey}
                      onSelectUnarranged={handleSelectUnarranged}
                      onCancelPlace={clearPlaceMode}
                      placePending={placePending}
                      showUnarranged={
                        !!editConfig &&
                        !!placements &&
                        !isUtilizationTab &&
                        layoutMode !== "compact_groups"
                      }
                      personalLessons={personalLessons}
                      ownGroups={ownGroups}
                      courseColors={courseColors}
                      userEmail={userEmail}
                      sidebarAction={sidebarAction}
                    />
                  </div>
                ) : null}
              </aside>
            </div>
          </div>
        </div>
        {!isLgUp ? (
          <TimetableMobileDetailModal
            allMeetings={allMeetings}
            meetingPickerIndex={meetingPickerIndex}
            config={config}
            clearSelection={clearSelection}
            onNavigateToMeeting={navigateToMeeting}
            editModalOpen={editModalOpen}
            onEditModalOpenChange={setEditModalOpen}
            unarrangedGroups={panelUnarrangedGroups}
            placeTargetKey={placeTargetKey}
            onSelectUnarranged={handleSelectUnarranged}
            onCancelPlace={clearPlaceMode}
            placePending={placePending}
            showUnarranged={
              !!editConfig &&
              !!placements &&
              !isUtilizationTab &&
              layoutMode !== "compact_groups"
            }
            personalLessons={personalLessons}
            ownGroups={ownGroups}
            courseColors={courseColors}
            userEmail={userEmail}
            sidebarAction={sidebarAction}
          />
        ) : null}
        {!isLgUp ? (
          <DetailFullscreenModal
            open={mobileMenuOpen}
            onOpenChange={setMobileMenuOpen}
            title={t`Menu`}
          >
            <TimetableSidebarMenu
              activeDate={weeks[weekIndex]?.start ?? todayIsoDate()}
              meetings={allMeetings}
              config={config}
              onNavigateToMeeting={(meeting) => {
                setMobileMenuOpen(false);
                navigateToMeeting(meeting);
              }}
              groups={panelUnarrangedGroups}
              selectedKey={placeTargetKey}
              onSelectUnarranged={handleSelectUnarranged}
              onCancelPlace={clearPlaceMode}
              placing={placePending}
              showUnarranged={
                !!editConfig &&
                !!placements &&
                !isUtilizationTab &&
                layoutMode !== "compact_groups"
              }
              personalLessons={personalLessons}
              ownGroups={ownGroups}
              courseColors={courseColors}
              userEmail={userEmail}
              sidebarAction={sidebarAction}
            />
          </DetailFullscreenModal>
        ) : null}
        {editConfig ? (
          <CreateClassModal
            key={
              createModalOpen
                ? [
                    createPresetSnapshot
                      ? `${createPresetSnapshot.courseIdx}:${createPresetSnapshot.componentIdx}:${createPresetSnapshot.audience.join("|")}`
                      : "free",
                    createCellContext?.date ?? "",
                    createCellContext?.time ?? "",
                    createCellContext?.groupId ?? "",
                  ].join("::")
                : "closed"
            }
            open={createModalOpen}
            onOpenChange={handleCreateModalOpenChange}
            cellContext={createCellContext}
            config={editConfig}
            meetings={allMeetings}
            meetingPickerIndex={meetingPickerIndex}
            layoutMode={layoutMode}
            viewContext={createViewContext}
            preset={createPresetSnapshot}
            onCreated={clearPlaceMode}
          />
        ) : null}
      </SelectionStoreContext.Provider>
    </TimetableEditConfigContext.Provider>
  );
}

export function TimetableWorkspace({
  focusMeetingId,
  onFocusMeetingHandled,
  returnFromChecks,
}: {
  focusMeetingId?: string;
  onFocusMeetingHandled?: () => void;
  returnFromChecks?: boolean;
} = {}) {
  const { config } = useConfig();
  const termId = useTermId();
  const placement = usePlacementStatus();
  return (
    <>
      {placement.isError && (
        <div className="alert alert-error">
          {formatApiErrorMessage(placement.error)}
        </div>
      )}
      {placement.isPending && <div className="skeleton h-2 w-full" />}
      <TimetableViewer
        mode="edit"
        placements={placement.data}
        config={config}
        termId={termId}
        focusMeetingId={focusMeetingId}
        onFocusMeetingHandled={onFocusMeetingHandled}
        returnFromChecks={returnFromChecks}
        sidebarAction="student"
      />
    </>
  );
}

function TimetableMainGrid({
  layoutMode,
  isUtilizationTab,
  calendarGrid,
  grid,
  compactRows,
  activeWeek,
  columns,
  activeTab,
  allMeetings,
  config,
  courseColors,
  roomCapacityById,
  groupSizeById,
  instructorLabelById,
  selectMeeting,
  openMeetingEdit,
  selectInstructorCell,
  selectRoomCell,
  selectInstructorHeader,
  selectRoomHeader,
  selectProgram,
  selectGroup,
  clearSelection,
  onEmptyCellClick,
  placeTarget,
  placeGhostRoom,
  placeGhostInstructorIds,
  hoverPlaceCell,
  onHoverPlaceCell,
}: {
  layoutMode: TimetableLayoutMode;
  isUtilizationTab: boolean;
  calendarGrid: ReturnType<typeof buildCalendarGrid>;
  grid: BuiltGrid | null;
  compactRows: TimetableGridRow[] | null;
  activeWeek: WeekRange | null;
  columns: Column[];
  activeTab: InnerTab;
  allMeetings: Meeting[];
  config: SchemaScheduleConfig;
  courseColors: Record<string, { bg: string; border: string }>;
  roomCapacityById: Record<string, number>;
  groupSizeById: Record<string, number | null | undefined>;
  instructorLabelById: Record<string, string>;
  selectMeeting: (valueKey: string, course: string, focusTag?: string) => void;
  openMeetingEdit?: (meeting: Meeting) => void;
  selectInstructorCell: (name: string) => void;
  selectRoomCell: (room: string) => void;
  selectInstructorHeader: (name: string) => void;
  selectRoomHeader: (room: string) => void;
  selectProgram: (yearLabel: string) => void;
  selectGroup: (groupId: string) => void;
  clearSelection: () => void;
  onEmptyCellClick?: (context: CreateMeetingCellContext) => void;
  placeTarget: UnarrangedLessonItem | null;
  placeGhostRoom?: string;
  placeGhostInstructorIds: string[];
  hoverPlaceCell: CreateMeetingCellContext | null;
  onHoverPlaceCell?: (context: CreateMeetingCellContext | null) => void;
}) {
  // Do not subscribe to selection here: that re-reconciles the whole table on
  // every click. Meeting/header cells subscribe locally for highlights.
  const showCalendar = layoutMode === "calendar" && !isUtilizationTab;
  const [groupsReady, setGroupsReady] = useState(false);

  // Only gate the heavy groups mount on layout/tab switches — not on every
  // grid rebuild (modal cancel / config refetch would otherwise flash
  // «Загрузка таблицы…» and remount the whole table).
  useEffect(() => {
    if (showCalendar) {
      setGroupsReady(false);
      return;
    }
    setGroupsReady(false);
    const frame = requestAnimationFrame(() => {
      setGroupsReady(true);
    });
    return () => cancelAnimationFrame(frame);
  }, [showCalendar, activeTab]);

  useEffect(() => {
    if (showCalendar || !grid) return;
    setGroupsReady(true);
  }, [grid, showCalendar]);

  if (showCalendar) {
    if (!calendarGrid) return null;
    return (
      <TimetableCalendarSelectionGrid
        calendarGrid={calendarGrid}
        courseColors={courseColors}
        selectMeeting={selectMeeting}
        openMeetingEdit={openMeetingEdit}
        clearSelection={clearSelection}
        onEmptyCellClick={onEmptyCellClick}
        placeTarget={placeTarget}
        placeGhostRoom={placeGhostRoom}
        placeGhostInstructor={placeGhostInstructorIds
          .map((id) => resolveInstructorLabel(id, instructorLabelById))
          .join(" / ")}
        hoverPlaceCell={hoverPlaceCell}
        onHoverPlaceCell={onHoverPlaceCell}
      />
    );
  }

  if (!grid) return null;

  if (!groupsReady) {
    return (
      <div className="text-base-content/60 flex h-full min-h-48 items-center justify-center gap-2 text-sm">
        <span className="loading loading-spinner loading-sm" />
        <Trans>Loading table…</Trans>
      </div>
    );
  }

  return (
    <TimetableTable
      key={activeTab}
      tabMode={activeTab}
      grid={grid}
      compactRows={compactRows}
      activeWeek={activeWeek}
      columns={columns}
      allMeetings={allMeetings}
      config={config}
      courseColors={courseColors}
      roomCapacityById={roomCapacityById}
      groupSizeById={groupSizeById}
      instructorLabelById={instructorLabelById}
      selectMeeting={selectMeeting}
      openMeetingEdit={openMeetingEdit}
      selectInstructorCell={selectInstructorCell}
      selectRoomCell={selectRoomCell}
      selectInstructorHeader={selectInstructorHeader}
      selectRoomHeader={selectRoomHeader}
      selectProgram={selectProgram}
      selectGroup={selectGroup}
      clearSelection={clearSelection}
      onEmptyCellClick={onEmptyCellClick}
      placeTarget={placeTarget}
      placeGhostRoom={placeGhostRoom}
      placeGhostInstructorIds={placeGhostInstructorIds}
      hoverPlaceCell={hoverPlaceCell}
      onHoverPlaceCell={onHoverPlaceCell}
    />
  );
}

function TimetableCalendarSelectionGrid({
  calendarGrid,
  courseColors,
  selectMeeting,
  openMeetingEdit,
  clearSelection,
  onEmptyCellClick,
  placeTarget,
  placeGhostRoom,
  placeGhostInstructor,
  hoverPlaceCell,
  onHoverPlaceCell,
}: {
  calendarGrid: NonNullable<ReturnType<typeof buildCalendarGrid>>;
  courseColors: Record<string, { bg: string; border: string }>;
  selectMeeting: (valueKey: string, course: string, focusTag?: string) => void;
  openMeetingEdit?: (meeting: Meeting) => void;
  clearSelection: () => void;
  onEmptyCellClick?: (context: CreateMeetingCellContext) => void;
  placeTarget: UnarrangedLessonItem | null;
  placeGhostRoom?: string;
  placeGhostInstructor?: string;
  hoverPlaceCell: CreateMeetingCellContext | null;
  onHoverPlaceCell?: (context: CreateMeetingCellContext | null) => void;
}) {
  // Do not subscribe to selection here: that re-reconciles every calendar card.
  return (
    <TimetableCalendarTable
      calendarGrid={calendarGrid}
      courseColors={courseColors}
      selectMeeting={selectMeeting}
      openMeetingEdit={openMeetingEdit}
      clearSelection={clearSelection}
      onEmptyCellClick={onEmptyCellClick}
      placeTarget={placeTarget}
      placeGhostRoom={placeGhostRoom}
      placeGhostInstructor={placeGhostInstructor}
      hoverPlaceCell={hoverPlaceCell}
      onHoverPlaceCell={onHoverPlaceCell}
    />
  );
}

function TimetableTabSelector({
  config,
  activeTab,
  onTabChange,
}: {
  config: SchemaScheduleConfig;
  activeTab: InnerTab;
  onTabChange: (tab: InnerTab) => void;
}) {
  const { t } = useLingui();
  const sections = getScheduleSections(config);
  const options: { value: InnerTab; label: string }[] = [
    ...sections.map((section) => ({
      value: section.code,
      label: localizedSectionName(section),
    })),
    { value: "instructor", label: t`By instructors` },
    { value: "room", label: t`By locations` },
  ];

  return (
    <SelectDropdown
      value={activeTab}
      onChange={onTabChange}
      options={options}
      placeholder={t`Table mode`}
      triggerClassName="w-[10.5rem]"
      menuClassName="min-w-[12rem]"
      placement="bottom-end"
      matchTriggerWidth={false}
    />
  );
}

function TimetableProgramTabs({
  programs,
  activeProgramCode,
  onProgramChange,
}: {
  programs: NonNullable<
    ReturnType<typeof getScheduleSections>[number]["programs"]
  >;
  activeProgramCode: string | null;
  onProgramChange: (programCode: string) => void;
}) {
  return (
    <div className="tabs tabs-box tabs-sm max-w-full shrink overflow-x-auto">
      {programs.map((program) => (
        <button
          key={program.code}
          type="button"
          className={cn(
            "tab shrink-0 whitespace-nowrap",
            activeProgramCode === program.code && "tab-active",
          )}
          onClick={() => onProgramChange(program.code)}
        >
          {program.name}
        </button>
      ))}
    </div>
  );
}

type TimetableTableProps = {
  tabMode: InnerTab;
  grid: BuiltGrid;
  compactRows: TimetableGridRow[] | null;
  activeWeek: WeekRange | null;
  columns: Column[];
  allMeetings: Meeting[];
  config: SchemaScheduleConfig;
  courseColors: Record<string, { bg: string; border: string }>;
  roomCapacityById: Record<string, number>;
  groupSizeById: Record<string, number | null | undefined>;
  instructorLabelById: Record<string, string>;
  selectMeeting: (valueKey: string, course: string, focusTag?: string) => void;
  openMeetingEdit?: (meeting: Meeting) => void;
  selectInstructorCell: (name: string) => void;
  selectRoomCell: (room: string) => void;
  selectInstructorHeader: (name: string) => void;
  selectRoomHeader: (room: string) => void;
  selectProgram: (yearLabel: string) => void;
  selectGroup: (groupId: string) => void;
  clearSelection: () => void;
  onEmptyCellClick?: (context: CreateMeetingCellContext) => void;
  placeTarget: UnarrangedLessonItem | null;
  placeGhostRoom?: string;
  placeGhostInstructorIds: string[];
  hoverPlaceCell: CreateMeetingCellContext | null;
  onHoverPlaceCell?: (context: CreateMeetingCellContext | null) => void;
};

function TimetableTable({
  tabMode,
  grid,
  compactRows,
  activeWeek,
  columns,
  allMeetings,
  config,
  courseColors,
  roomCapacityById,
  groupSizeById,
  instructorLabelById,
  selectMeeting,
  openMeetingEdit,
  selectInstructorCell,
  selectRoomCell,
  selectInstructorHeader,
  selectRoomHeader,
  selectProgram,
  selectGroup,
  clearSelection,
  onEmptyCellClick,
  placeTarget,
  placeGhostRoom,
  placeGhostInstructorIds,
  hoverPlaceCell,
  onHoverPlaceCell,
}: TimetableTableProps) {
  return (
    <table
      id="table"
      className={clsx(GROUPS_TABLE_CLASS, compactRows && "w-auto! min-w-0!")}
    >
      {tabMode === "instructor" || tabMode === "room" ? (
        renderUtilizationRows({
          mode: tabMode === "instructor" ? "instructor" : "room",
          grid,
          courseColors,
          roomCapacityById,
          groupSizeById,
          instructorLabelById,
          selectMeeting,
          openMeetingEdit,
          selectInstructorCell,
          selectRoomCell,
          selectInstructorHeader,
          selectRoomHeader,
        })
      ) : (
        <CoreGroupsTable
          grid={grid}
          compactRows={compactRows}
          activeWeek={activeWeek}
          columns={columns}
          allMeetings={allMeetings}
          config={config}
          activeTab={tabMode}
          courseColors={courseColors}
          roomCapacityById={roomCapacityById}
          groupSizeById={groupSizeById}
          selectMeeting={selectMeeting}
          openMeetingEdit={openMeetingEdit}
          selectInstructorCell={selectInstructorCell}
          selectRoomCell={selectRoomCell}
          selectProgram={selectProgram}
          selectGroup={selectGroup}
          clearSelection={clearSelection}
          onEmptyCellClick={onEmptyCellClick}
          placeTarget={placeTarget}
          placeGhostRoom={placeGhostRoom}
          placeGhostInstructorIds={placeGhostInstructorIds}
          hoverPlaceCell={hoverPlaceCell}
          onHoverPlaceCell={onHoverPlaceCell}
        />
      )}
    </table>
  );
}

type TimetableDetailPanelProps = {
  allMeetings: Meeting[];
  meetingPickerIndex: MeetingPickerIndex;
  config: SchemaScheduleConfig;
  clearSelection: () => void;
  onNavigateToMeeting: (meeting: Meeting) => void;
  chrome?: "aside" | "modal";
  activeDate?: string;
  editModalOpen: boolean;
  onEditModalOpenChange: (open: boolean) => void;
  unarrangedGroups?: UnarrangedComponentGroup[];
  placeTargetKey?: string | null;
  onSelectUnarranged?: (item: UnarrangedLessonItem) => void;
  onCancelPlace?: () => void;
  placePending?: boolean;
  showUnarranged?: boolean;
  personalLessons?: PersonalLessonsState;
  ownGroups?: PersonalTimetableGroup[];
  courseColors?: Record<string, { bg: string; border: string }>;
  userEmail?: string | null;
  sidebarAction?: "composer" | "student";
};

function timetableDetailPanelPropsEqual(
  prev: TimetableDetailPanelProps,
  next: TimetableDetailPanelProps,
): boolean {
  return (
    prev.allMeetings === next.allMeetings &&
    prev.meetingPickerIndex === next.meetingPickerIndex &&
    prev.config === next.config &&
    prev.clearSelection === next.clearSelection &&
    prev.onNavigateToMeeting === next.onNavigateToMeeting &&
    prev.chrome === next.chrome &&
    prev.activeDate === next.activeDate &&
    prev.editModalOpen === next.editModalOpen &&
    prev.onEditModalOpenChange === next.onEditModalOpenChange &&
    prev.unarrangedGroups === next.unarrangedGroups &&
    prev.placeTargetKey === next.placeTargetKey &&
    prev.onSelectUnarranged === next.onSelectUnarranged &&
    prev.onCancelPlace === next.onCancelPlace &&
    prev.placePending === next.placePending &&
    prev.showUnarranged === next.showUnarranged &&
    prev.personalLessons === next.personalLessons &&
    prev.ownGroups === next.ownGroups &&
    prev.courseColors === next.courseColors &&
    prev.userEmail === next.userEmail &&
    prev.sidebarAction === next.sidebarAction
  );
}

function selectionStubLabel(selection: Selection): string {
  if (!selection) return "";
  const value = selection.value;
  switch (selection.type) {
    case "meeting": {
      const course = selection.course;
      return course ? t`Class · ${course}` : t`Class`;
    }
    case "program":
      return t`Program · ${value}`;
    case "group":
      return t`Group · ${value}`;
    case "instructor":
      return t`Instructor · ${value}`;
    case "room":
      return t`Location · ${value}`;
  }
}

function timetableDetailTitle(
  selection: Selection,
  selectedMeeting: Meeting | null,
): string {
  if (!selection) return t`Nothing selected`;
  if (selectedMeeting) {
    return `${meetingCourseTitle(selectedMeeting) || "—"} (${selectedMeeting.tag || "—"})`;
  }
  return selectionStubLabel(selection);
}

function TimetableMobileDetailModal({
  allMeetings,
  meetingPickerIndex,
  config,
  clearSelection,
  onNavigateToMeeting,
  editModalOpen,
  onEditModalOpenChange,
  unarrangedGroups = [],
  placeTargetKey = null,
  onSelectUnarranged,
  onCancelPlace,
  placePending = false,
  showUnarranged = false,
  personalLessons,
  ownGroups = [],
  courseColors = {},
  userEmail,
  sidebarAction,
}: {
  allMeetings: Meeting[];
  meetingPickerIndex: MeetingPickerIndex;
  config: SchemaScheduleConfig;
  clearSelection: () => void;
  onNavigateToMeeting: (meeting: Meeting) => void;
  editModalOpen: boolean;
  onEditModalOpenChange: (open: boolean) => void;
  unarrangedGroups?: UnarrangedComponentGroup[];
  placeTargetKey?: string | null;
  onSelectUnarranged?: (item: UnarrangedLessonItem) => void;
  onCancelPlace?: () => void;
  placePending?: boolean;
  showUnarranged?: boolean;
  personalLessons?: PersonalLessonsState;
  ownGroups?: PersonalTimetableGroup[];
  courseColors?: Record<string, { bg: string; border: string }>;
  userEmail?: string | null;
  sidebarAction?: "composer" | "student";
}) {
  const { i18n } = useLingui();
  const selection = useSelectionSnapshot();

  const selectedMeeting = useMemo(() => {
    if (selection?.type !== "meeting") return null;
    return (
      allMeetings.find((meeting) => meeting.instance_id === selection.value) ??
      null
    );
  }, [allMeetings, selection]);
  const title = useMemo(
    () => timetableDetailTitle(selection, selectedMeeting),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selection, selectedMeeting, i18n.locale],
  );

  return (
    <DetailFullscreenModal
      open={!!selection}
      onOpenChange={(open) => {
        if (!open) clearSelection();
      }}
      title={title}
    >
      <TimetableDetailPanel
        allMeetings={allMeetings}
        meetingPickerIndex={meetingPickerIndex}
        config={config}
        clearSelection={clearSelection}
        onNavigateToMeeting={onNavigateToMeeting}
        chrome="modal"
        editModalOpen={editModalOpen}
        onEditModalOpenChange={onEditModalOpenChange}
        unarrangedGroups={unarrangedGroups}
        placeTargetKey={placeTargetKey}
        onSelectUnarranged={onSelectUnarranged}
        onCancelPlace={onCancelPlace}
        placePending={placePending}
        showUnarranged={showUnarranged}
        personalLessons={personalLessons}
        ownGroups={ownGroups}
        courseColors={courseColors}
        userEmail={userEmail}
        sidebarAction={sidebarAction}
      />
    </DetailFullscreenModal>
  );
}

const TimetableDetailPanel = memo(function TimetableDetailPanel({
  allMeetings,
  meetingPickerIndex,
  config,
  clearSelection,
  onNavigateToMeeting,
  chrome = "aside",
  activeDate,
  editModalOpen,
  onEditModalOpenChange,
  unarrangedGroups = [],
  placeTargetKey = null,
  onSelectUnarranged,
  onCancelPlace,
  placePending = false,
  showUnarranged = false,
  personalLessons,
  ownGroups = [],
  courseColors = {},
  userEmail,
  sidebarAction,
}: TimetableDetailPanelProps) {
  const { i18n } = useLingui();
  const editConfig = useContext(TimetableEditConfigContext);
  const selection = useSelectionSnapshot();
  const selectionStore = useSelectionStore();

  const selectedMeeting = useMemo(() => {
    if (selection?.type !== "meeting") return null;
    return (
      allMeetings.find((meeting) => meeting.instance_id === selection.value) ??
      null
    );
  }, [allMeetings, selection]);

  const canEditSelectedMeeting = useMemo(() => {
    if (!selectedMeeting) return false;
    return !!parseMeetingInstanceId(selectedMeeting.instance_id);
  }, [selectedMeeting]);

  const title = useMemo(
    () => timetableDetailTitle(selection, selectedMeeting),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selection, selectedMeeting, i18n.locale],
  );
  const showEditButton =
    !!editConfig && canEditSelectedMeeting && !editModalOpen;
  return (
    <>
      {chrome === "aside" &&
      (selectedMeeting || selection?.type === "instructor") ? (
        <div className="border-base-300 mb-2 flex flex-col gap-2 border-b pb-2">
          <button
            type="button"
            className="btn btn-ghost btn-sm self-start"
            onClick={clearSelection}
          >
            <span className="icon-[material-symbols--arrow-back-rounded] text-lg" />
            <Trans>Menu</Trans>
          </button>
          <div
            className="detail-title text-base-content min-w-0 text-lg leading-snug font-semibold [overflow-wrap:anywhere]"
            id="detailTitle"
          >
            {title}
          </div>
        </div>
      ) : null}
      {selectedMeeting ? (
        <MeetingDetailPanel
          meeting={selectedMeeting}
          config={config}
          allMeetings={allMeetings}
          onNavigateToMeeting={onNavigateToMeeting}
          onSelectInstructor={(instructorId) =>
            selectionStore.setSelection({
              type: "instructor",
              value: instructorId,
            })
          }
          onEdit={
            showEditButton ? () => onEditModalOpenChange(true) : undefined
          }
        />
      ) : selection?.type === "instructor" ? (
        <InstructorDetailPanel
          instructorId={selection.value}
          config={config}
          allMeetings={allMeetings}
          onNavigateToMeeting={onNavigateToMeeting}
        />
      ) : chrome === "aside" ? (
        <TimetableSidebarMenu
          activeDate={activeDate ?? todayIsoDate()}
          meetings={allMeetings}
          config={config}
          onNavigateToMeeting={onNavigateToMeeting}
          groups={unarrangedGroups}
          selectedKey={placeTargetKey}
          onSelectUnarranged={onSelectUnarranged}
          onCancelPlace={onCancelPlace}
          placing={placePending}
          showUnarranged={showUnarranged}
          personalLessons={personalLessons}
          ownGroups={ownGroups}
          courseColors={courseColors}
          userEmail={userEmail}
          sidebarAction={sidebarAction}
        />
      ) : selection ? (
        <p className="text-base-content/60 text-sm leading-relaxed">
          <Trans>Details for this selection will appear later.</Trans>
        </p>
      ) : (
        <div className="border-base-300 bg-base-200/40 rounded-box flex flex-col items-center gap-3 border border-dashed px-4 py-10 text-center">
          <span className="icon-[material-symbols--touch-app-outline-rounded] text-base-content/35 text-4xl" />
          <div className="text-base-content text-sm font-medium">
            <Trans>Details panel is empty</Trans>
          </div>
          <p className="text-base-content/60 max-w-56 text-xs leading-relaxed">
            <Trans>
              Click a cell or a header in the timetable to see details here.
            </Trans>
          </p>
        </div>
      )}
      {editConfig ? (
        <EditClassModal
          open={editModalOpen}
          onOpenChange={onEditModalOpenChange}
          meeting={selectedMeeting}
          config={editConfig}
          meetings={allMeetings}
          meetingPickerIndex={meetingPickerIndex}
        />
      ) : null}
    </>
  );
}, timetableDetailPanelPropsEqual);

const CoreYearHeadCell = memo(function CoreYearHeadCell({
  yearLabel,
  colSpan,
  onSelectProgram,
  dimmed,
  programSeparator,
  flushLeft,
}: {
  yearLabel: string;
  colSpan: number;
  onSelectProgram: (y: string) => void;
  dimmed?: boolean;
  programSeparator?: boolean;
  flushLeft?: boolean;
}) {
  const programSelected = useProgramSelected(yearLabel);
  return (
    <th
      className={clsx(
        "year-head z-[8] cursor-pointer border-t border-b bg-[#1f5fae] text-center align-top font-bold text-white",
        flushLeft ? "border-l-0" : "border-l border-[#d8dfeb]",
        programSeparator
          ? GROUPS_PROGRAM_SEPARATOR
          : "border-r border-[#d8dfeb]",
        GROUPS_HEAD_PAD,
        programSelected && "shadow-[inset_0_-3px_0_#ffd54f]",
        dimmed && "opacity-35 saturate-50",
      )}
      colSpan={colSpan}
      data-year-label={yearLabel}
      onClick={() => onSelectProgram(yearLabel)}
    >
      <span
        className={GROUPS_PROGRAM_TITLE_STICKY_CLASS}
        style={GROUPS_PROGRAM_TITLE_STICKY_STYLE}
        title={scheduleAssistantDetailTooltip("program")}
      >
        {yearLabel}
      </span>
    </th>
  );
});

const CoreGroupHeadCell = memo(function CoreGroupHeadCell({
  groupId,
  groupLabel,
  yearLabel,
  onSelectGroup,
  dimmed,
  programSeparator,
  compact,
}: {
  groupId: string;
  groupLabel: string;
  yearLabel: string;
  onSelectGroup: (id: string) => void;
  dimmed?: boolean;
  programSeparator?: boolean;
  compact?: boolean;
}) {
  const { t } = useLingui();
  const highlight = useGroupHeaderHighlight(groupId, yearLabel);
  const personal = usePersonalGroup(groupId);
  return (
    <th
      className={clsx(
        "group-head relative z-[8] cursor-pointer border-b bg-[#2d77cc] text-center align-top font-semibold text-white",
        programSeparator
          ? GROUPS_PROGRAM_SEPARATOR
          : "border-r border-[#d8dfeb]",
        compact ? COMPACT_GROUPS_COL_WIDTH : GROUPS_COL_WIDTH,
        GROUPS_HEAD_PAD,
        highlight && "shadow-[inset_0_-3px_0_#ffd54f]",
        dimmed && "opacity-35 saturate-50",
      )}
      data-group-id={groupId}
      onClick={() => onSelectGroup(groupId)}
    >
      {personal ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 bg-[#ec4899]" />
      ) : null}
      <span
        className="block w-full"
        title={personal ? t`My group` : scheduleAssistantDetailTooltip("group")}
      >
        {groupLabel}
      </span>
    </th>
  );
});

function PlaceGhostCard({
  label,
  room,
  instructor,
  colors,
}: {
  label: string;
  room?: string;
  instructor?: string;
  colors: { bg: string; border: string };
}) {
  const roomLabel = String(room || "").trim();
  const instructorLabel = String(instructor || "").trim();
  return (
    <div
      className={clsx(
        GROUPS_MEETING_CLASS,
        "ring-dashed pointer-events-none opacity-70 ring-2 ring-[#1d3f70]/55 ring-inset",
      )}
      style={meetingColorStyle(colors)}
    >
      <div className={GROUPS_MEETING_BODY_CLASS}>
        <div className="subject flex min-h-0 min-w-0 gap-1 overflow-hidden">
          <div className="min-h-0 min-w-0 flex-1 overflow-hidden">
            <div className={GROUPS_MEETING_TITLE_CLASS} title={label}>
              {label}
            </div>
          </div>
        </div>
        <div className={GROUPS_MEETING_FOOTER_CLASS}>
          <div
            className={clsx(
              GROUPS_MEETING_LINE_CLASS,
              "overflow-hidden text-ellipsis whitespace-nowrap",
            )}
            title={instructorLabel || undefined}
          >
            <span className="min-w-0 truncate font-semibold text-[#4f5c6d]">
              {instructorLabel || "—"}
            </span>
          </div>
          <div
            className={clsx(
              GROUPS_MEETING_LINE_CLASS,
              "overflow-hidden text-ellipsis whitespace-nowrap",
            )}
            title={roomLabel || undefined}
          >
            <span className="min-w-0 truncate font-semibold text-[#4f5c6d]">
              {roomLabel || "—"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
const UtilResourceHeadCell = memo(function UtilResourceHeadCell({
  resourceKey,
  label,
  type,
  onSelectResource,
}: {
  resourceKey: string;
  label: string;
  type: "room" | "instructor";
  onSelectResource: (v: string) => void;
}) {
  const selected = useResourceHeaderSelected(type, resourceKey);
  return (
    <th
      className={clsx(
        "group-head z-[8] cursor-pointer border-r border-b border-[#d8dfeb] bg-[#2d77cc] text-center align-top font-semibold text-white",
        GROUPS_COL_WIDTH,
        GROUPS_HEAD_PAD,
        selected && "shadow-[inset_0_-3px_0_#ffd54f]",
      )}
      onClick={() => onSelectResource(resourceKey)}
    >
      <span
        className="block w-full"
        title={scheduleAssistantDetailTooltip("resource")}
      >
        {label}
      </span>
    </th>
  );
});

type CorePreparedCell = {
  key: string;
  language: GroupLanguage;
  groupId: string;
  groupIds: string[];
  span: number;
  mergedRows: MergedRow[];
  isProgramEmptyAtSlot: boolean;
};

type CorePreparedRow =
  | { kind: "day"; key: string; day: string; colSpan: number }
  | {
      kind: "slot";
      key: string;
      day: string;
      slotStart: string;
      slotLabel: string;
      rowHasMeetings: boolean;
      programSlotLabels: Record<string, string | null>;
      cells: CorePreparedCell[];
    };

type CorePrepared = {
  visibleColumns: Column[];
  columnsByYear: Record<string, Column[]>;
  yearLabels: string[];
  /** Extra time col when program slots are incompatible with nearest left time column. */
  showProgramTimeColumn: Record<string, boolean>;
  /** Labels for the sticky left time column (union of compatible programs). */
  stickyLeftSlots: { start: string; end: string; label: string }[];
  /** 1 sticky term time + sum((time?1:0) + n groups) per program */
  totalColSpan: number;
  rows: CorePreparedRow[];
};

function buildCorePrepared(
  grid: BuiltGrid,
  visibleColumns: Column[],
  compactRows: TimetableGridRow[] | null,
  interfaceLanguage: GroupLanguage,
): CorePrepared {
  const columnsByYear: Record<string, Column[]> = {};
  for (const col of visibleColumns) {
    if (!columnsByYear[col.yearLabel]) columnsByYear[col.yearLabel] = [];
    columnsByYear[col.yearLabel]!.push(col);
  }
  const yearLabels = Object.keys(columnsByYear);
  const { showProgramTimeColumn, stickyLeftSlots } = resolveProgramTimeColumns(
    yearLabels,
    grid.slotsByProgramLabel,
    grid.slots,
  );
  const totalColSpan =
    1 +
    yearLabels.reduce((acc, label) => {
      const timeCols = showProgramTimeColumn[label] ? 1 : 0;
      return acc + timeCols + (columnsByYear[label]?.length || 0);
    }, 0);

  const rows: CorePreparedRow[] = [];

  const rowsByDay = new Map<string, Set<string>>();
  if (compactRows) {
    for (const row of compactRows) {
      const starts = rowsByDay.get(row.day) ?? new Set<string>();
      starts.add(row.slotStart);
      rowsByDay.set(row.day, starts);
    }
  }

  for (const day of grid.allowedDays) {
    const daySlots = compactRows
      ? grid.slots.filter((slot) => rowsByDay.get(day)?.has(slot.start))
      : grid.slots;
    if (compactRows && !daySlots.length) continue;
    rows.push({
      kind: "day",
      key: `day-${day}`,
      day,
      colSpan: totalColSpan,
    });

    for (const slot of daySlots) {
      const stickyLabel =
        programSlotLabelForTermRow(stickyLeftSlots, slot.start) ?? slot.label;
      const programSlotLabels: Record<string, string | null> = {};
      for (const yearLabel of yearLabels) {
        const programSlots = grid.slotsByProgramLabel[yearLabel] || [];
        if (showProgramTimeColumn[yearLabel]) {
          programSlotLabels[yearLabel] = programSlotLabelForTermRow(
            programSlots,
            slot.start,
          );
        } else {
          const match = programSlots.find((s) => s.start === slot.start);
          programSlotLabels[yearLabel] = match?.label ?? null;
        }
      }

      const cellCache = visibleColumns.map((col) => {
        const key = `${day}|${slot.start}|${col.groupId}`;
        const meetings = grid.map.get(key) || [];
        const mergedRows = mergedMeetingsForCell(meetings);
        return {
          groupId: col.groupId,
          yearLabel: col.yearLabel,
          language: col.language ?? interfaceLanguage,
          mergedRows,
          sign: cellSignature(mergedRows),
        };
      });

      const yearHasMeetings: Record<string, boolean> = {};
      for (const yearLabel of yearLabels) {
        const yearColumns = columnsByYear[yearLabel] || [];
        yearHasMeetings[yearLabel] = yearColumns.some((col) => {
          const key = `${day}|${slot.start}|${col.groupId}`;
          return (grid.map.get(key) || []).length > 0;
        });
      }
      const rowHasMeetings = Object.values(yearHasMeetings).some(Boolean);

      const cells: CorePreparedCell[] = [];
      let i = 0;
      while (i < visibleColumns.length) {
        const current = cellCache[i]!;
        let span = 1;
        if (current.sign) {
          while (
            i + span < visibleColumns.length &&
            cellCache[i + span]!.sign === current.sign &&
            cellCache[i + span]!.language === current.language &&
            cellCache[i + span]!.yearLabel === current.yearLabel
          ) {
            span += 1;
          }
        }
        const col = visibleColumns[i]!;
        cells.push({
          key: `${day}-${slot.start}-${i}-${col.groupId}`,
          language: current.language,
          groupId: col.groupId,
          groupIds: visibleColumns
            .slice(i, i + span)
            .map((item) => item.groupId),
          span,
          mergedRows: current.mergedRows,
          isProgramEmptyAtSlot: programSlotLabels[col.yearLabel] == null,
        });
        i += span;
      }

      rows.push({
        kind: "slot",
        key: `slot-${day}-${slot.start}`,
        day,
        slotStart: slot.start,
        slotLabel: stickyLabel,
        rowHasMeetings,
        programSlotLabels,
        cells,
      });
    }
  }

  return {
    visibleColumns,
    columnsByYear,
    yearLabels,
    showProgramTimeColumn,
    stickyLeftSlots,
    totalColSpan,
    rows,
  };
}

function CoreGroupsTable({
  grid,
  compactRows,
  activeWeek,
  columns: baseColumns,
  allMeetings,
  config,
  activeTab,
  courseColors,
  roomCapacityById,
  groupSizeById,
  selectMeeting,
  openMeetingEdit,
  selectInstructorCell,
  selectRoomCell,
  selectProgram,
  selectGroup,
  clearSelection,
  onEmptyCellClick,
  placeTarget,
  placeGhostRoom,
  placeGhostInstructorIds,
  hoverPlaceCell,
  onHoverPlaceCell,
}: {
  grid: BuiltGrid;
  compactRows: TimetableGridRow[] | null;
  activeWeek: WeekRange | null;
  columns: Column[];
  allMeetings: Meeting[];
  config: SchemaScheduleConfig;
  activeTab: InnerTab;
  courseColors: Record<string, { bg: string; border: string }>;
  roomCapacityById: Record<string, number>;
  groupSizeById: Record<string, number | null | undefined>;
  selectMeeting: (valueKey: string, course: string, focusTag?: string) => void;
  openMeetingEdit?: (meeting: Meeting) => void;
  selectInstructorCell: (name: string) => void;
  selectRoomCell: (room: string) => void;
  selectProgram: (yearLabel: string) => void;
  selectGroup: (groupId: string) => void;
  clearSelection: () => void;
  onEmptyCellClick?: (context: CreateMeetingCellContext) => void;
  placeTarget: UnarrangedLessonItem | null;
  placeGhostRoom?: string;
  placeGhostInstructorIds: string[];
  hoverPlaceCell: CreateMeetingCellContext | null;
  onHoverPlaceCell?: (context: CreateMeetingCellContext | null) => void;
}) {
  const { i18n } = useLingui();
  const interfaceLanguage =
    i18n.locale === "ru" ? GroupLanguage.ru : GroupLanguage.en;
  const instructorLabels = useMemo(
    () => ({
      en: buildInstructorLabelById(config, GroupLanguage.en),
      ru: buildInstructorLabelById(config, GroupLanguage.ru),
    }),
    [config],
  );
  const startingDay = config.term.starting_day ?? Weekday.MONDAY;
  const personalGroups = usePersonalGroupSet();
  const termRange = useMemo(() => termSemesterRange(config), [config]);

  const visibleColumns = useMemo(
    () => columnsForTab(activeTab, baseColumns, allMeetings, config),
    [activeTab, baseColumns, allMeetings, config],
  );

  const programRanges = useMemo(() => {
    const ranges = new Map<
      string,
      { start_date: string; end_date: string } | null
    >();
    for (const column of visibleColumns) {
      if (ranges.has(column.yearLabel)) continue;
      ranges.set(
        column.yearLabel,
        programSemesterRange(
          config,
          findProgramByNameOrCode(
            config,
            column.programCode || column.yearLabel,
          ),
          termRange,
        ),
      );
    }
    return ranges;
  }, [config, termRange, visibleColumns]);

  const prepared = useMemo(
    () =>
      visibleColumns.length
        ? buildCorePrepared(
            grid,
            visibleColumns,
            compactRows,
            interfaceLanguage,
          )
        : null,
    [compactRows, grid, visibleColumns, interfaceLanguage],
  );

  const focusGroupSet = useMemo(() => {
    if (!placeTarget?.groupIds.length) return null;
    return new Set(placeTarget.groupIds);
  }, [placeTarget]);

  const ghostColors = useMemo(() => {
    if (!placeTarget) return null;
    return colorBySubject(
      placeTarget.courseName || placeTarget.shortName,
      courseColors,
    );
  }, [courseColors, placeTarget]);

  const ghostCourse = placeTarget && config.courses?.[placeTarget.courseIdx];

  if (!visibleColumns.length) {
    const lastSlotStart = grid.slots.at(-1)?.start;
    const timeOnlyRows: React.ReactNode[] = [];
    for (const day of grid.allowedDays) {
      const isTodayDay = isTodayWeekdayInDisplayedWeek(day, activeWeek);
      timeOnlyRows.push(
        <tr key={`day-${day}`} className="day-row">
          <td
            className={clsx(
              GROUPS_DAY_ROW_INNER_CLASS,
              todayGroupsDayRowClass(isTodayDay),
            )}
            style={GROUPS_DAY_ROW_STICKY_STYLE}
          >
            <span className="day-label sticky left-[9px] z-[7] inline-block bg-inherit pr-1">
              {weekdayLabel(day)}
            </span>
          </td>
        </tr>,
      );
      for (const slot of grid.slots) {
        const isLastSlot = slot.start === lastSlotStart;
        timeOnlyRows.push(
          <tr key={`${day}-${slot.start}`} className={GROUPS_SLOT_ROW_CLASS}>
            <td
              className={clsx(
                "slot-cell sticky left-0 z-[5] border-r border-b border-l border-[#d8dfeb] bg-[#f1f6ff] align-top text-[#1d3f70]",
                GROUPS_TIME_COL_WIDTH,
                GROUPS_SLOT_TIME_PAD,
                todayGroupsSlotTimeClass(isTodayDay, isLastSlot),
              )}
            >
              {slot.label}
            </td>
          </tr>,
        );
      }
    }
    return (
      <>
        <colgroup>
          <col
            style={{
              width: GROUPS_TIME_COL_PX,
              minWidth: GROUPS_TIME_COL_PX,
            }}
          />
        </colgroup>
        <thead className={GROUPS_TABLE_HEAD_CLASS}>
          <tr>
            <th
              className={clsx(
                "left-head sticky left-0 z-[25] border border-[#d8dfeb] bg-[#1f5fae] text-center align-top font-bold text-white",
                GROUPS_TIME_COL_WIDTH,
                GROUPS_HEAD_PAD,
              )}
            >
              <Trans>Day</Trans>
            </th>
          </tr>
        </thead>
        <tbody>{timeOnlyRows}</tbody>
      </>
    );
  }

  if (!prepared) return null;

  const yearLabels = prepared.yearLabels;
  const lastSlotStart = grid.slots.at(-1)?.start;
  const groupYear = new Map(
    visibleColumns.map((col) => [col.groupId, col.yearLabel] as const),
  );

  const rows: React.ReactNode[] = [];
  for (const [rowIndex, preparedRow] of prepared.rows.entries()) {
    if (preparedRow.kind === "day") {
      const isTodayDay = isTodayWeekdayInDisplayedWeek(
        preparedRow.day,
        activeWeek,
      );
      rows.push(
        <tr key={preparedRow.key} className="day-row">
          <td
            className={clsx(
              GROUPS_DAY_ROW_INNER_CLASS,
              "left-0 border-r border-l border-[#d8dfeb]",
              GROUPS_TIME_COL_WIDTH,
              todayGroupsDayRowClass(isTodayDay),
            )}
            style={{ ...GROUPS_DAY_ROW_STICKY_STYLE, zIndex: 21 }}
          >
            {weekdayLabel(preparedRow.day)}
          </td>
          {yearLabels.map((yearLabel, yearIndex) => {
            const timeCols = prepared.showProgramTimeColumn[yearLabel] ? 1 : 0;
            const yearColumns = prepared.columnsByYear[yearLabel] || [];
            const yearCols = yearColumns.length;
            const programSeparator = yearIndex < yearLabels.length - 1;
            const isInactive =
              !!activeWeek &&
              !!programRanges.get(yearLabel) &&
              (() => {
                const date = dateForWeekdayInWeekRange(
                  activeWeek,
                  preparedRow.day as TermWeekdayKey,
                  startingDay,
                );
                const range = programRanges.get(yearLabel)!;
                return date < range.start_date || date > range.end_date;
              })();
            const personalRailIndexes = isInactive
              ? []
              : yearColumns.flatMap((col, index) =>
                  personalGroups.has(col.groupId) ? [index] : [],
                );
            const personalRails = personalColumnRailStyle(
              yearCols,
              personalRailIndexes,
              2,
              compactRows ? COMPACT_GROUPS_COL_PX : GROUPS_COL_PX,
            );
            return (
              <td
                key={`${preparedRow.key}-${yearLabel}`}
                className={clsx(
                  GROUPS_DAY_ROW_INNER_CLASS,
                  programSeparator
                    ? GROUPS_PROGRAM_SEPARATOR
                    : "border-r border-[#d8dfeb]",
                  todayGroupsDayProgramCellClass(
                    isTodayDay,
                    yearIndex === yearLabels.length - 1,
                  ),
                  isInactive && "bg-[#edf4ff]",
                )}
                style={GROUPS_DAY_ROW_STICKY_STYLE}
                colSpan={Math.max(1, timeCols + yearCols)}
              >
                {personalRails ? (
                  <div
                    className="pointer-events-none absolute inset-y-0"
                    style={{
                      left: timeCols * GROUPS_TIME_COL_PX,
                      width:
                        yearCols *
                        (compactRows ? COMPACT_GROUPS_COL_PX : GROUPS_COL_PX),
                      ...personalRails,
                    }}
                  />
                ) : null}
                &nbsp;
              </td>
            );
          })}
        </tr>,
      );
      continue;
    }

    const isTodayDay = isTodayWeekdayInDisplayedWeek(
      preparedRow.day,
      activeWeek,
    );
    const nextPreparedRow = prepared.rows[rowIndex + 1];
    const isLastSlot = compactRows
      ? !nextPreparedRow ||
        nextPreparedRow.kind === "day" ||
        nextPreparedRow.day !== preparedRow.day
      : preparedRow.slotStart === lastSlotStart;

    const rowCells: React.ReactNode[] = [];
    let cellIndex = 0;
    for (const [yearIndex, yearLabel] of yearLabels.entries()) {
      const programLabel = preparedRow.programSlotLabels[yearLabel];
      const cellDate = activeWeek
        ? dateForWeekdayInWeekRange(
            activeWeek,
            preparedRow.day as TermWeekdayKey,
            startingDay,
          )
        : "";
      const programRange = programRanges.get(yearLabel);
      const isInactive =
        !!cellDate &&
        !!programRange &&
        (cellDate < programRange.start_date ||
          cellDate > programRange.end_date);
      if (prepared.showProgramTimeColumn[yearLabel]) {
        rowCells.push(
          <td
            key={`${yearLabel}-time-${preparedRow.slotStart}`}
            className={clsx(
              "slot-cell sticky left-0 border-r border-b border-l border-[#d8dfeb] bg-[#f1f6ff] align-top text-[#1d3f70]",
              GROUPS_TIME_COL_WIDTH,
              GROUPS_SLOT_TIME_PAD,
              (!programLabel || !preparedRow.rowHasMeetings) &&
                "bg-[#e3e8f1] text-[#5e6673]",
              todayGroupsSlotTimeClass(isTodayDay, isLastSlot),
              isInactive && "bg-[#f1f6ff]",
            )}
            style={{ zIndex: 6 + yearIndex }}
          >
            {programLabel || ""}
          </td>,
        );
      }

      while (cellIndex < preparedRow.cells.length) {
        const cell = preparedRow.cells[cellIndex]!;
        const instructorLabelById = instructorLabels[cell.language];
        if (groupYear.get(cell.groupId) !== yearLabel) break;
        const isLastInTable =
          yearIndex === yearLabels.length - 1 &&
          cellIndex === preparedRow.cells.length - 1;
        const nextCell = preparedRow.cells[cellIndex + 1];
        const isLastInProgram =
          !nextCell || groupYear.get(nextCell.groupId) !== yearLabel;
        const programSeparator =
          isLastInProgram && yearIndex < yearLabels.length - 1;
        const cellTime =
          prepared.showProgramTimeColumn[yearLabel] && programLabel
            ? programLabel.slice(0, 5)
            : preparedRow.slotStart;
        const cellContext: CreateMeetingCellContext = {
          weekday: preparedRow.day as TermWeekdayKey,
          time: cellTime,
          date: cellDate,
          groupId: cell.groupId,
        };
        const dimmed =
          focusGroupSet != null &&
          !cell.groupIds.some((groupId) => focusGroupSet.has(groupId));
        const rowHovered =
          !!hoverPlaceCell &&
          hoverPlaceCell.weekday === cellContext.weekday &&
          hoverPlaceCell.time === cellContext.time &&
          hoverPlaceCell.date === cellContext.date;
        const placeTargetCell =
          !!placeTarget &&
          !!focusGroupSet?.has(cell.groupId) &&
          !cell.mergedRows.length;
        const showGhost = placeTargetCell && !!ghostColors && rowHovered;
        const personalRailIndexes = isInactive
          ? []
          : cell.groupIds.flatMap((groupId, index) =>
              personalGroups.has(groupId) ? [index] : [],
            );
        const personalRails = personalColumnRailStyle(
          cell.groupIds.length,
          personalRailIndexes,
          2,
          compactRows ? COMPACT_GROUPS_COL_PX : GROUPS_COL_PX,
        );
        const spanSize =
          cell.span > 1
            ? cell.span * (compactRows ? COMPACT_GROUPS_COL_PX : GROUPS_COL_PX)
            : undefined;

        rowCells.push(
          <td
            key={cell.key}
            className={clsx(
              "link-cell relative border-b border-[#d8dfeb] align-top",
              GROUPS_CELL_PAD,
              cell.span > 1
                ? null
                : compactRows
                  ? COMPACT_GROUPS_COL_WIDTH
                  : GROUPS_COL_WIDTH,
              programSeparator
                ? GROUPS_PROGRAM_SEPARATOR
                : "border-r border-[#d8dfeb]",
              cell.isProgramEmptyAtSlot &&
                "bg-[#eef1f6] [&_.empty]:bg-[#e9edf3]",
              todayGroupsSlotCellClass(isTodayDay, isLastInTable, isLastSlot),
              isInactive &&
                "bg-[#fafcff] [background-image:repeating-linear-gradient(135deg,transparent,transparent_11px,#d7e0eb_11px,#d7e0eb_12px)]",
              dimmed && "opacity-35 saturate-50",
            )}
            colSpan={cell.span > 1 ? cell.span : undefined}
            style={
              spanSize != null
                ? {
                    width: spanSize,
                    maxWidth: spanSize,
                    minWidth: spanSize,
                  }
                : undefined
            }
          >
            {cell.mergedRows.length > 0 && (
              <div className="absolute inset-0 flex">
                {cell.groupIds.map((groupId) => (
                  <div
                    key={groupId}
                    className="min-w-0 flex-1 border-r border-[#d8dfeb] p-1.5 last:border-r-0"
                  >
                    <button
                      type="button"
                      className={clsx(
                        "block h-full w-full rounded bg-transparent",
                        !placeTarget &&
                          onEmptyCellClick &&
                          activeWeek &&
                          programLabel &&
                          "cursor-pointer hover:bg-[#eef4ff]/80",
                      )}
                      onClick={(event) => {
                        event.stopPropagation();
                        if (placeTarget) return;
                        if (!onEmptyCellClick || !activeWeek || !programLabel) {
                          clearSelection();
                          return;
                        }
                        onEmptyCellClick({ ...cellContext, groupId });
                      }}
                    />
                  </div>
                ))}
              </div>
            )}
            {personalRails ? (
              <div
                className="pointer-events-none absolute inset-y-0 left-0 z-[3]"
                style={{
                  width:
                    cell.span *
                    (compactRows ? COMPACT_GROUPS_COL_PX : GROUPS_COL_PX),
                  ...personalRails,
                }}
              />
            ) : null}
            {!cell.mergedRows.length ? (
              <div
                className={clsx(
                  "empty h-full min-h-0 min-h-[64px] rounded bg-[#fafcff]",
                  isInactive && "bg-transparent",
                  !placeTarget &&
                    onEmptyCellClick &&
                    activeWeek &&
                    programLabel &&
                    "cursor-pointer hover:bg-[#eef4ff]",
                  placeTargetCell &&
                    "ring-dashed cursor-pointer bg-[#f3f7ff] ring-1 ring-[#2d77cc]/45 ring-inset hover:bg-[#e4edff]",
                )}
                onMouseEnter={() => {
                  if (!placeTargetCell || !onHoverPlaceCell) return;
                  onHoverPlaceCell(cellContext);
                }}
                onMouseLeave={() => {
                  if (!placeTargetCell || !onHoverPlaceCell) return;
                  onHoverPlaceCell(null);
                }}
                onClick={(event) => {
                  event.stopPropagation();
                  if (placeTarget) {
                    if (
                      !placeTargetCell ||
                      !onEmptyCellClick ||
                      !activeWeek ||
                      !programLabel
                    ) {
                      return;
                    }
                    onEmptyCellClick(cellContext);
                    return;
                  }
                  if (!onEmptyCellClick || !activeWeek || !programLabel) {
                    clearSelection();
                    return;
                  }
                  onEmptyCellClick(cellContext);
                }}
              >
                {showGhost && ghostCourse && placeTarget ? (
                  <PlaceGhostCard
                    label={placementLabel(
                      ghostCourse,
                      placeTarget.tag,
                      placeTarget.audienceLabel,
                      cell.language,
                    )}
                    room={placeGhostRoom}
                    instructor={placeGhostInstructorIds
                      .map((id) =>
                        resolveInstructorLabel(id, instructorLabelById),
                      )
                      .join(" / ")}
                    colors={ghostColors}
                  />
                ) : null}
              </div>
            ) : (
              <div className="flex h-full min-h-0 flex-col gap-1">
                {cell.mergedRows.map((row) => (
                  <MeetingCard
                    key={row.sign}
                    span={cell.span}
                    hideClassTag={!!compactRows}
                    hideRoomCapacity={!!compactRows || !onEmptyCellClick}
                    preferShortCourseName={!!compactRows}
                    language={cell.language}
                    row={row}
                    grid={grid}
                    selectMeeting={selectMeeting}
                    openMeetingEdit={openMeetingEdit}
                    selectInstructorCell={selectInstructorCell}
                    selectRoomCell={selectRoomCell}
                    courseColors={courseColors}
                    roomCapacityById={roomCapacityById}
                    groupSizeById={groupSizeById}
                    instructorLabelById={instructorLabelById}
                  />
                ))}
              </div>
            )}
          </td>,
        );
        cellIndex += 1;
      }
    }

    rows.push(
      <tr
        key={preparedRow.key}
        className={clsx(
          GROUPS_SLOT_ROW_CLASS,
          compactRows && COMPACT_GROUPS_SLOT_ROW_CLASS,
        )}
      >
        <td
          className={clsx(
            "slot-cell sticky left-0 z-[5] border-r border-b border-l border-[#d8dfeb] bg-[#f1f6ff] align-top text-[#1d3f70]",
            GROUPS_TIME_COL_WIDTH,
            GROUPS_SLOT_TIME_PAD,
            !preparedRow.rowHasMeetings && "bg-[#e3e8f1] text-[#5e6673]",
            todayGroupsSlotTimeClass(isTodayDay, isLastSlot),
          )}
        >
          {preparedRow.slotLabel}
        </td>
        {rowCells}
      </tr>,
    );
  }

  return (
    <>
      <colgroup>
        <col
          style={{
            width: GROUPS_TIME_COL_PX,
            minWidth: GROUPS_TIME_COL_PX,
          }}
        />
        {yearLabels.flatMap((yearLabel) => {
          const cols: React.ReactNode[] = [];
          if (prepared.showProgramTimeColumn[yearLabel]) {
            cols.push(
              <col
                key={`${yearLabel}-time`}
                style={{
                  width: GROUPS_TIME_COL_PX,
                  minWidth: GROUPS_TIME_COL_PX,
                }}
              />,
            );
          }
          for (const col of prepared.columnsByYear[yearLabel] || []) {
            cols.push(
              <col
                key={col.groupId}
                style={{
                  width: compactRows ? COMPACT_GROUPS_COL_PX : GROUPS_COL_PX,
                  minWidth: compactRows ? COMPACT_GROUPS_COL_PX : GROUPS_COL_PX,
                }}
              />,
            );
          }
          return cols;
        })}
      </colgroup>
      <thead className={GROUPS_TABLE_HEAD_CLASS}>
        <tr key="h1">
          <th
            className={clsx(
              "left-head sticky left-0 z-[25] border border-[#d8dfeb] bg-[#1f5fae] text-center align-top font-bold text-white",
              GROUPS_TIME_COL_WIDTH,
              GROUPS_HEAD_PAD,
            )}
            rowSpan={2}
          >
            <Trans>Day</Trans>
          </th>
          {yearLabels.map((yearLabel, yearIndex) => {
            const timeCols = prepared.showProgramTimeColumn[yearLabel] ? 1 : 0;
            const yearCols = prepared.columnsByYear[yearLabel] || [];
            const yearDimmed =
              focusGroupSet != null &&
              yearCols.length > 0 &&
              yearCols.every((col) => !focusGroupSet.has(col.groupId));
            return (
              <CoreYearHeadCell
                key={yearLabel}
                yearLabel={yearLabel}
                colSpan={timeCols + yearCols.length}
                onSelectProgram={selectProgram}
                dimmed={yearDimmed}
                programSeparator={yearIndex < yearLabels.length - 1}
                flushLeft={yearIndex > 0}
              />
            );
          })}
        </tr>
        <tr key="h2">
          {yearLabels.flatMap((yearLabel, yearIndex) => {
            const cols = prepared.columnsByYear[yearLabel] || [];
            const cells: React.ReactNode[] = [];
            if (prepared.showProgramTimeColumn[yearLabel]) {
              cells.push(
                <th
                  key={`${yearLabel}-time`}
                  className={clsx(
                    "sticky left-0 border-r border-b border-[#d8dfeb] bg-[#1f5fae]",
                    yearIndex > 0 ? "border-l-0" : "border-l",
                    GROUPS_TIME_COL_WIDTH,
                    GROUPS_HEAD_PAD,
                  )}
                  style={{ zIndex: 26 + yearIndex }}
                />,
              );
            }
            for (const [colIndex, col] of cols.entries()) {
              cells.push(
                <CoreGroupHeadCell
                  key={col.groupId}
                  groupId={col.groupId}
                  groupLabel={col.groupLabel}
                  yearLabel={yearLabel}
                  onSelectGroup={selectGroup}
                  compact={!!compactRows}
                  dimmed={
                    focusGroupSet != null && !focusGroupSet.has(col.groupId)
                  }
                  programSeparator={
                    colIndex === cols.length - 1 &&
                    yearIndex < yearLabels.length - 1
                  }
                />,
              );
            }
            return cells;
          })}
        </tr>
      </thead>
      <tbody>{rows}</tbody>
    </>
  );
}

const MeetingCard = memo(function MeetingCard({
  row,
  grid,
  span = 1,
  hideClassTag = false,
  hideRoomCapacity = false,
  preferShortCourseName = false,
  language,
  selectMeeting,
  openMeetingEdit,
  selectInstructorCell,
  selectRoomCell,
  courseColors,
  roomCapacityById,
  groupSizeById,
  instructorLabelById,
}: MeetingCardProps) {
  const m = row.sample;
  const canEdit = !!parseMeetingInstanceId(m.instance_id);
  const count = row.count;
  const fullCourseTitle = meetingCourseTitle(m, language) || "—";
  const courseTitle = preferShortCourseName
    ? meetingCourseShortTitle(m, language) || "—"
    : fullCourseTitle;
  const colors = colorBySubject(m.course || courseTitle, courseColors);
  const roomLoadLabel = meetingRoomLoadLabel(
    m,
    roomCapacityById,
    groupSizeById,
  );
  const overCap = meetingRoomLoadOverCapacity(
    m,
    roomCapacityById,
    groupSizeById,
  );
  const roomIdTrim = (m.room || "").trim();
  const bits = useMeetingHighlightBits(m);
  const isSelected = (bits & 1) !== 0;
  const isRelated = (bits & 2) !== 0;
  const meetingRef = useRef<HTMLDivElement | null>(null);
  const [rowHeightPx, setRowHeightPx] = useState(hideClassTag ? 64 : 100);

  useLayoutEffect(() => {
    const rowElement = meetingRef.current?.closest("tr");
    if (!rowElement) return;
    const observedRowElement = rowElement;

    function updateRowHeight() {
      const measuredHeight = observedRowElement.getBoundingClientRect().height;
      if (measuredHeight <= 0) return;
      setRowHeightPx((currentHeight) =>
        Math.abs(currentHeight - measuredHeight) < 0.25
          ? currentHeight
          : measuredHeight,
      );
    }

    updateRowHeight();
    const resizeObserver = new ResizeObserver(updateRowHeight);
    resizeObserver.observe(observedRowElement);
    return () => resizeObserver.disconnect();
  }, [hideClassTag]);

  const roomClickableClass = clsx(
    "clickable cursor-pointer font-semibold underline decoration-dotted decoration-2 underline-offset-2",
    overCap
      ? "!text-[#b42318] decoration-[#b42318] hover:!text-[#7f1d1d] hover:decoration-[#7f1d1d]"
      : "text-[#4f5c6d] hover:text-[#303a47] hover:decoration-solid",
  );

  const isWideCell = span > 1;
  const instructorNames =
    typeof m.instructors === "string"
      ? m.instructors
        ? [m.instructors]
        : []
      : (m.instructors ?? []);
  const instructorLabels = instructorNames.map((id) =>
    resolveInstructorLabel(id, instructorLabelById),
  );
  const stackInstructors = !isWideCell && instructorNames.length > 1;
  // Reserve space for the title, room and any off-grid time label.
  const maxLines = hideClassTag ? 1 : m.off_grid ? 2 : 3;
  const visibleInstructors = stackInstructors
    ? instructorNames.slice(0, maxLines)
    : instructorNames;
  const hiddenCount = instructorNames.length - visibleInstructors.length;

  const meetingHighlightClass = clsx(
    isSelected &&
      isRelated &&
      "shadow-[inset_0_0_0_2px_rgba(29,63,112,0.2),0_2px_10px_rgba(0,0,0,0.12)] ring-2 ring-inset ring-[#1d3f70]",
    isSelected &&
      !isRelated &&
      "shadow-[inset_0_0_0_2px_rgba(29,63,112,0.2)] ring-2 ring-inset ring-[#1d3f70]",
    !isSelected &&
      isRelated &&
      "shadow-[inset_0_0_0_1px_rgba(29,63,112,0.14)] ring-1 ring-inset ring-dashed ring-[rgba(29,63,112,0.55)]",
  );

  const body = (
    <div
      className={clsx(
        GROUPS_MEETING_BODY_CLASS,
        isWideCell && "overflow-visible!",
      )}
    >
      <div
        className={clsx(
          "subject flex min-h-0 min-w-0 gap-1 overflow-hidden",
          isWideCell &&
            "sticky left-[calc(var(--sa-time-col-width,100px)+8px)] z-[4] w-fit max-w-full self-start",
        )}
      >
        <div
          className={clsx(
            "min-h-0 min-w-0 overflow-hidden",
            isWideCell ? "w-full max-w-full" : "flex-1",
          )}
        >
          <div
            className={clsx(
              GROUPS_MEETING_TITLE_CLASS,
              isWideCell && "bg-(--meeting-sticky-background)",
            )}
            title={`${fullCourseTitle} (${m.tag})${count > 1 ? ` x${count}` : ""}`}
          >
            {courseTitle}
            {!hideClassTag || m.tag !== "class" ? ` (${m.tag})` : ""}
            {count > 1 ? ` x${count}` : ""}
            {m.notes ? (
              <span className="ml-1 text-[9px] font-normal text-[#4f5c6d]">
                · <Trans>Note</Trans>
              </span>
            ) : null}
          </div>
          {m.notes ? (
            <div className="line-clamp-3 min-h-0 overflow-hidden text-[10px] leading-tight whitespace-pre-line text-[#4f5c6d]">
              {m.notes}
            </div>
          ) : null}
        </div>
      </div>
      <div
        className={clsx(
          GROUPS_MEETING_FOOTER_CLASS,
          isWideCell &&
            "sticky left-[calc(var(--sa-time-col-width,100px)+8px)] z-[1] w-fit max-w-full self-start bg-(--meeting-sticky-background)",
        )}
      >
        {m.off_grid ? (
          <div className="text-[11px] leading-tight font-semibold text-[#8a6d3b]">
            {m.start}
            {m.end ? `–${m.end}` : ""}
          </div>
        ) : null}
        <div
          className={clsx(
            GROUPS_MEETING_LINE_CLASS,
            isWideCell
              ? "w-max max-w-full overflow-hidden whitespace-normal"
              : "overflow-hidden text-ellipsis whitespace-nowrap",
          )}
          title={instructorLabels.join(" / ")}
        >
          <span
            className={cn(
              "max-w-full",
              stackInstructors &&
                "flex w-full flex-col items-stretch gap-0 leading-[1.1]",
            )}
          >
            {visibleInstructors.length
              ? visibleInstructors.map((name, idx) => {
                  const label = instructorLabels[idx]!;
                  const last = idx === visibleInstructors.length - 1;
                  return (
                    <span
                      key={name}
                      className={cn("min-w-0", !isWideCell && "flex")}
                    >
                      <span
                        className={cn(
                          "clickable inline cursor-pointer font-semibold text-[#4f5c6d] underline decoration-dotted decoration-2 underline-offset-2 hover:text-[#303a47] hover:decoration-solid",
                          !isWideCell && "truncate",
                          stackInstructors && "no-underline hover:underline",
                        )}
                        title={instructorDetailTooltip(label)}
                        onClick={(ev) => {
                          ev.stopPropagation();
                          selectInstructorCell(name);
                        }}
                      >
                        {label}
                      </span>
                      {!stackInstructors && !last ? " / " : null}
                      {last && hiddenCount > 0 ? (
                        <span className="ml-1 shrink-0 font-semibold">
                          +{hiddenCount}
                        </span>
                      ) : null}
                    </span>
                  );
                })
              : "-"}
          </span>
        </div>
        <div
          className={clsx(
            GROUPS_MEETING_LINE_CLASS,
            "overflow-hidden text-ellipsis whitespace-nowrap",
            isWideCell && "w-max max-w-full",
            overCap ? "font-bold text-[#b42318]" : null,
          )}
          title={roomLoadLabel}
        >
          <span className="inline-flex max-w-full items-center gap-1">
            {roomIdTrim ? (
              <span
                className={clsx(roomClickableClass, "inline min-w-0 truncate")}
                title={scheduleAssistantDetailTooltip("room")}
                onClick={(ev) => {
                  ev.stopPropagation();
                  selectRoomCell(m.room);
                }}
              >
                {hideRoomCapacity ? roomIdTrim : roomLoadLabel}
              </span>
            ) : (
              <span className="min-w-0 truncate">
                {hideRoomCapacity ? roomIdTrim || "-" : roomLoadLabel}
              </span>
            )}
          </span>
        </div>
      </div>
    </div>
  );

  const renderedSlotStart =
    m.grid_row_start ||
    grid.slots.find((slot) => slot.start === m.start)?.start ||
    m.start;
  const renderedSlotIndex = Math.max(
    0,
    grid.slots.findIndex((slot) => slot.start === renderedSlotStart),
  );
  const renderedSlot = grid.slots[renderedSlotIndex];
  const rowStartMinutes = renderedSlot
    ? slotToMinutes(renderedSlot.start)
    : slotToMinutes(renderedSlotStart);
  const meetingStartMinutes = slotToMinutes(m.start);
  const meetingEndMinutes = m.end
    ? slotToMinutes(m.end)
    : renderedSlot
      ? slotToMinutes(renderedSlot.end)
      : meetingStartMinutes;
  const rowGapPx = 0;
  const rowTopMinutes = grid.slots.map((slot) => slotToMinutes(slot.start));
  const rowBottomMinutes = grid.slots.map((slot) => slotToMinutes(slot.end));
  const offsetWithinRow =
    renderedSlot && rowBottomMinutes[renderedSlotIndex]! > rowStartMinutes
      ? ((meetingStartMinutes - rowStartMinutes) /
          (rowBottomMinutes[renderedSlotIndex]! - rowStartMinutes)) *
        rowHeightPx
      : 0;
  let heightPx = rowHeightPx - offsetWithinRow;
  for (
    let slotIndex = renderedSlotIndex + 1;
    slotIndex < grid.slots.length;
    slotIndex += 1
  ) {
    if (meetingEndMinutes <= rowTopMinutes[slotIndex]!) break;
    const slotStartMinutes = rowTopMinutes[slotIndex]!;
    const slotEndMinutes = rowBottomMinutes[slotIndex]!;
    const overlapMinutes =
      Math.min(meetingEndMinutes, slotEndMinutes) - slotStartMinutes;
    if (overlapMinutes <= 0) continue;
    heightPx +=
      rowGapPx +
      (overlapMinutes / (slotEndMinutes - slotStartMinutes)) * rowHeightPx;
  }
  const spansMultipleRows =
    m.off_grid &&
    meetingEndMinutes > (rowBottomMinutes[renderedSlotIndex] ?? 0);
  const offsetMinutes = m.off_grid ? (m.off_grid_offset_minutes ?? 0) : 0;
  const offsetPx = Math.max(
    -12,
    Math.min(48, Math.round(offsetMinutes * 0.55)),
  );

  return (
    <div
      ref={meetingRef}
      data-meeting-id={m.instance_id}
      className={clsx(
        // z-[2] keeps absolute multi-row cards above later slot cells (wide
        // sticky overflow must not drop stacking or the fill gets covered).
        "meeting relative z-[2] rounded-lg",
        GROUPS_MEETING_CLASS,
        spansMultipleRows && "w-auto!",
        isWideCell ? "overflow-visible" : "overflow-hidden",
        meetingHighlightClass,
      )}
      style={{
        ...meetingColorStyle(colors),
        position: spansMultipleRows ? "absolute" : undefined,
        right: spansMultipleRows ? "6px" : undefined,
        left: spansMultipleRows ? "6px" : undefined,
        top: spansMultipleRows ? `${offsetWithinRow}px` : undefined,
        height: spansMultipleRows ? `${heightPx}px` : undefined,
        marginTop:
          !spansMultipleRows && offsetPx !== 0 ? `${offsetPx}px` : undefined,
      }}
      onClick={() => {
        selectMeeting(
          meetingSelectionKey(m),
          m.course || courseTitle,
          m.tag || undefined,
        );
      }}
      onDoubleClick={
        openMeetingEdit
          ? (event) => {
              event.stopPropagation();
              if (!canEdit) return;
              openMeetingEdit(m);
            }
          : undefined
      }
    >
      {body}
    </div>
  );
}, meetingCardPropsEqual);

function renderUtilizationRows(args: {
  mode: "instructor" | "room";
  grid: BuiltGrid;
  courseColors: Record<string, { bg: string; border: string }>;
  roomCapacityById: Record<string, number>;
  groupSizeById: Record<string, number | null | undefined>;
  instructorLabelById: Record<string, string>;
  selectMeeting: (valueKey: string, course: string, focusTag?: string) => void;
  openMeetingEdit?: (meeting: Meeting) => void;
  selectInstructorCell: (name: string) => void;
  selectRoomCell: (room: string) => void;
  selectInstructorHeader: (name: string) => void;
  selectRoomHeader: (room: string) => void;
}) {
  const {
    mode,
    grid,
    courseColors,
    roomCapacityById,
    groupSizeById,
    instructorLabelById,
    selectMeeting,
    openMeetingEdit,
    selectInstructorCell,
    selectRoomCell,
    selectInstructorHeader,
    selectRoomHeader,
  } = args;

  const weekMeetings = grid.weekMeetings || [];
  let resourceCols: string[] = [];
  let headerTitle = "";
  if (mode === "instructor") {
    resourceCols = Array.from(
      new Set(
        weekMeetings.flatMap((m) =>
          typeof m.instructors === "string" ? [m.instructors] : m.instructors,
        ),
      ),
    ).sort((a, b) =>
      resolveInstructorLabel(a, instructorLabelById).localeCompare(
        resolveInstructorLabel(b, instructorLabelById),
        "en",
        { sensitivity: "base" },
      ),
    );
    headerTitle = t`Instructors`;
  } else {
    resourceCols = Array.from(
      new Set(weekMeetings.map((m) => m.room).filter(Boolean)),
    ).sort();
    headerTitle = t`Locations`;
  }

  const rows: React.ReactNode[] = [];
  const thead = (
    <thead className={GROUPS_TABLE_HEAD_CLASS}>
      <tr key="uh1">
        <th
          className={clsx(
            "left-head sticky left-0 z-[25] border border-[#d8dfeb] bg-[#1f5fae] text-center align-top font-bold text-white",
            GROUPS_TIME_COL_WIDTH,
            GROUPS_HEAD_PAD,
          )}
          rowSpan={2}
        >
          <Trans>Day / time</Trans>
        </th>
        <th
          className={clsx(
            "year-head z-[8] border-t border-r border-b border-[#d8dfeb] bg-[#1f5fae] text-center align-top font-bold text-white",
            GROUPS_HEAD_PAD,
          )}
          colSpan={Math.max(1, resourceCols.length)}
        >
          {headerTitle}
        </th>
      </tr>
      <tr key="uh2">
        {resourceCols.map((col) => {
          const capacity = roomCapacityById?.[col] ?? "-";
          const onSelectResource =
            mode === "instructor" ? selectInstructorHeader : selectRoomHeader;
          const label =
            mode === "room"
              ? t`${col} (cap. ${capacity})`
              : resolveInstructorLabel(col, instructorLabelById);
          return (
            <UtilResourceHeadCell
              key={col}
              resourceKey={col}
              label={label}
              type={mode === "room" ? "room" : "instructor"}
              onSelectResource={onSelectResource}
            />
          );
        })}
      </tr>
    </thead>
  );

  for (const day of grid.allowedDays) {
    rows.push(
      <tr key={`ud-${day}`} className="day-row">
        <td
          className={GROUPS_DAY_ROW_INNER_CLASS}
          style={GROUPS_DAY_ROW_STICKY_STYLE}
          colSpan={resourceCols.length + 1}
        >
          <span className="day-label sticky left-[9px] z-[7] inline-block bg-inherit pr-1">
            {weekdayLabel(day)}
          </span>
        </td>
      </tr>,
    );

    for (const slot of grid.slots) {
      const cells = resourceCols.map((resource) => {
        const matches = weekMeetings.filter((m) => {
          if (dayKeyFromModel(m.date) !== day) return false;
          if (String(m.start).slice(0, 5) !== slot.start) return false;
          if (mode === "instructor")
            return (
              typeof m.instructors === "string"
                ? [m.instructors]
                : m.instructors
            ).includes(resource);
          return (m.room || "") === resource;
        });

        if (!matches.length) {
          return (
            <td
              key={resource}
              className={clsx(
                "link-cell relative border-r border-b border-[#d8dfeb] align-top",
                GROUPS_COL_WIDTH,
                GROUPS_CELL_PAD,
              )}
            >
              <div className="empty h-full min-h-0 min-h-[64px] rounded bg-[#fafcff]" />
            </td>
          );
        }

        const merged = mergedMeetingsForCell(matches);

        return (
          <td
            key={resource}
            className={clsx(
              "link-cell relative border-r border-b border-[#d8dfeb] align-top",
              GROUPS_COL_WIDTH,
              GROUPS_CELL_PAD,
            )}
          >
            <div className="flex h-full min-h-0 flex-col gap-1">
              {merged.map((row) => {
                return (
                  <UtilizationMeetingCard
                    key={row.sign}
                    row={row}
                    mode={mode}
                    grid={grid}
                    selectMeeting={selectMeeting}
                    openMeetingEdit={openMeetingEdit}
                    selectInstructorCell={selectInstructorCell}
                    selectRoomCell={selectRoomCell}
                    courseColors={courseColors}
                    roomCapacityById={roomCapacityById}
                    groupSizeById={groupSizeById}
                    instructorLabelById={instructorLabelById}
                  />
                );
              })}
            </div>
          </td>
        );
      });

      rows.push(
        <tr key={`us-${day}-${slot.start}`} className={GROUPS_SLOT_ROW_CLASS}>
          <td
            className={clsx(
              "slot-cell sticky left-0 z-[4] border-r border-b border-l border-[#d8dfeb] bg-[#f1f6ff] align-top text-[#1d3f70]",
              GROUPS_TIME_COL_WIDTH,
              GROUPS_SLOT_TIME_PAD,
            )}
          >
            {slot.label}
          </td>
          {cells}
        </tr>,
      );
    }
  }

  return (
    <>
      {thead}
      <tbody>{rows}</tbody>
    </>
  );
}

const UtilizationMeetingCard = memo(function UtilizationMeetingCard({
  row,
  mode,
  grid: _grid,
  selectMeeting,
  openMeetingEdit,
  selectInstructorCell,
  selectRoomCell,
  courseColors,
  roomCapacityById,
  groupSizeById,
  instructorLabelById,
}: UtilizationMeetingCardProps) {
  const { t } = useLingui();
  const m = row.sample;
  const canEdit = !!parseMeetingInstanceId(m.instance_id);
  const courseTitle = meetingCourseTitle(m) || "—";
  const colors = colorBySubject(m.course || courseTitle, courseColors);
  const editable = !!useContext(TimetableEditConfigContext);
  const roomLoad = editable
    ? meetingRoomLoadLabel(m, roomCapacityById, groupSizeById)
    : m.room || "—";
  const overCap = meetingRoomLoadOverCapacity(
    m,
    roomCapacityById,
    groupSizeById,
  );
  const roomIdTrim = (m.room || "").trim();
  const bits = useMeetingHighlightBits(m);
  const isSelected = (bits & 1) !== 0;
  const isRelated = (bits & 2) !== 0;
  const roomClickableClass = clsx(
    "clickable cursor-pointer font-semibold underline decoration-dotted decoration-2 underline-offset-2",
    overCap
      ? "!text-[#b42318] decoration-[#b42318] hover:!text-[#7f1d1d] hover:decoration-[#7f1d1d]"
      : "text-[#4f5c6d] hover:text-[#303a47] hover:decoration-solid",
  );
  const instructorIds =
    typeof m.instructors === "string"
      ? m.instructors
        ? [m.instructors]
        : []
      : (m.instructors ?? []);
  const instructorLabels = instructorIds.map((id) =>
    resolveInstructorLabel(id, instructorLabelById),
  );
  const fillPercent = roomFillPercent(m, roomCapacityById, groupSizeById);
  const fillLabel = t`fill ${fillPercent}`;

  return (
    <div
      data-meeting-id={m.instance_id}
      className={clsx(
        "meeting relative z-[2] overflow-hidden rounded-lg",
        GROUPS_MEETING_CLASS,
        isSelected &&
          isRelated &&
          "shadow-[inset_0_0_0_2px_rgba(29,63,112,0.2),0_2px_10px_rgba(0,0,0,0.12)] ring-2 ring-[#1d3f70] ring-inset",
        isSelected &&
          !isRelated &&
          "shadow-[inset_0_0_0_2px_rgba(29,63,112,0.2)] ring-2 ring-[#1d3f70] ring-inset",
        !isSelected &&
          isRelated &&
          "ring-dashed shadow-[inset_0_0_0_1px_rgba(29,63,112,0.14)] ring-1 ring-[rgba(29,63,112,0.55)] ring-inset",
      )}
      style={meetingColorStyle(colors)}
      onClick={() => {
        selectMeeting(
          meetingSelectionKey(m),
          m.course || courseTitle,
          m.tag || undefined,
        );
      }}
      onDoubleClick={
        openMeetingEdit
          ? (event) => {
              event.stopPropagation();
              if (!canEdit) return;
              openMeetingEdit(m);
            }
          : undefined
      }
    >
      <div className={GROUPS_MEETING_BODY_CLASS}>
        <div className="flex min-h-0 min-w-0 overflow-hidden">
          <div className="min-h-0 min-w-0 flex-1 overflow-hidden">
            <div
              className={GROUPS_MEETING_TITLE_CLASS}
              title={`${courseTitle} (${m.tag})${row.count > 1 ? ` x${row.count}` : ""}`}
            >
              {courseTitle} ({m.tag}){row.count > 1 ? ` x${row.count}` : ""}
              {m.notes ? (
                <span className="ml-1 text-[9px] font-normal text-[#4f5c6d]">
                  · <Trans>Note</Trans>
                </span>
              ) : null}
            </div>
            {m.notes ? (
              <div className="line-clamp-3 min-h-0 overflow-hidden text-[10px] leading-tight whitespace-pre-line text-[#4f5c6d]">
                {m.notes}
              </div>
            ) : null}
          </div>
        </div>
        <div className={GROUPS_MEETING_FOOTER_CLASS}>
          <div
            className={clsx(
              GROUPS_MEETING_LINE_CLASS,
              "overflow-hidden text-ellipsis whitespace-nowrap",
              overCap
                ? "!font-bold !text-[#b42318] [&_.clickable]:!text-[#b42318] [&_.clickable]:decoration-[#b42318]"
                : null,
            )}
            title={
              mode === "instructor"
                ? `${m.groups.join(", ")} | ${roomLoad}`
                : `${m.groups.join(", ")} | ${roomLoad} | ${fillLabel} | ${instructorLabels.join(" / ")}`
            }
          >
            {mode === "instructor" ? (
              <>
                {m.groups.join(", ")} |{" "}
                {roomIdTrim ? (
                  <span
                    className={clsx(roomClickableClass, "inline")}
                    title={scheduleAssistantDetailTooltip("room")}
                    onClick={(ev) => {
                      ev.stopPropagation();
                      selectRoomCell(m.room);
                    }}
                  >
                    {roomLoad}
                  </span>
                ) : (
                  roomLoad
                )}
              </>
            ) : (
              <>
                {m.groups.join(", ")} |{" "}
                {roomIdTrim ? (
                  <span
                    className={clsx(roomClickableClass, "inline")}
                    title={scheduleAssistantDetailTooltip("room")}
                    onClick={(ev) => {
                      ev.stopPropagation();
                      selectRoomCell(m.room);
                    }}
                  >
                    {roomLoad}
                  </span>
                ) : (
                  roomLoad
                )}{" "}
                {editable ? <>| {fillLabel} </> : null}|{" "}
                {instructorIds.length
                  ? instructorIds.map((name, idx) => {
                      const label = instructorLabels[idx]!;
                      return (
                        <span key={name}>
                          {idx > 0 ? " / " : null}
                          <span
                            className="clickable inline cursor-pointer font-semibold text-[#4f5c6d] underline decoration-dotted decoration-2 underline-offset-2 hover:text-[#303a47] hover:decoration-solid"
                            title={instructorDetailTooltip(label)}
                            onClick={(ev) => {
                              ev.stopPropagation();
                              selectInstructorCell(name);
                            }}
                          >
                            {label}
                          </span>
                        </span>
                      );
                    })
                  : "-"}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}, utilizationMeetingCardPropsEqual);
