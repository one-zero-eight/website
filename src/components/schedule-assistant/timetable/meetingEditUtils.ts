import { termMainGrid } from "@/components/schedule-assistant/config/termCalendar.ts";
import type {
  SchemaCourseConfig,
  SchemaScheduleConfig,
  SchemaSessionActiveWindow,
  SchemaSessionOccurrence,
  SchemaWeeklyPatternSlot,
  SchemaWeeklyPatternSlotEdit,
} from "@/api/schedule-assistant/types.ts";
import { Weekday } from "@/api/schedule-assistant/types.ts";
import { t } from "@lingui/core/macro";
import { getScheduleSections } from "@/components/schedule-assistant/config/scheduleConfigUtils.ts";
import {
  expandStudentGroupSelectors,
  isStudentGroupSelector,
} from "@/components/schedule-assistant/config/studentGroupSelectors.ts";
import { normalizeTracksFromSectionProgram } from "@/components/schedule-assistant/settings/groups/normalizeTrackFromSectionProgram.ts";
import {
  termWeekdayKeyToWeekday,
  type TermWeekdayKey,
} from "@/components/schedule-assistant/settings/weekdays.ts";
import {
  buildAudienceSelectorTree,
  minimizeAudienceTokens,
} from "./audienceSelectorTree.ts";
import { periodIdFromActive } from "./sessionWindows.ts";
import {
  add90m,
  dayKey,
  normalizedTermDays,
  activeWeeklySlotDates,
  weekStartForDate,
  weekdayLabel,
  weeklyPatternDayKey,
  type Meeting,
} from "./timetableViewerModel.ts";
import {
  buildGroupToProgramMap,
  findProgramByNameOrCode,
  programResolvedTimeSlots,
  termResolvedTimeSlots,
  unionResolvedTimeSlots,
} from "./programTimeSlots.ts";

function formatLocalDate(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export type MeetingRef =
  | {
      kind: "occ";
      courseIdx: number;
      componentIdx: number;
      seriesIdx: number;
      occIdx: number;
    }
  | {
      kind: "wp";
      courseIdx: number;
      componentIdx: number;
      seriesIdx: number;
      slotIdx: number;
      date: string;
    };

export function weeklySlotExcludeRef(
  base: {
    courseIdx: number;
    componentIdx: number;
    seriesIdx: number;
    date?: string;
  },
  slotIdx: number,
): MeetingRef {
  return {
    kind: "wp",
    courseIdx: base.courseIdx,
    componentIdx: base.componentIdx,
    seriesIdx: base.seriesIdx,
    slotIdx,
    date: base.date ?? "",
  };
}

export function occurrenceExcludeRef(
  base: {
    courseIdx: number;
    componentIdx: number;
    seriesIdx: number;
  },
  occIdx: number,
): MeetingRef {
  return {
    kind: "occ",
    courseIdx: base.courseIdx,
    componentIdx: base.componentIdx,
    seriesIdx: base.seriesIdx,
    occIdx,
  };
}

export type EditClassAction =
  | "room"
  | "time"
  | "weekday"
  | "instructor"
  | "cancel";
export type EditClassScope = "single" | "future" | "all";

export type MeetingFieldEdits = {
  room?: string;
  time?: string;
  /** Optional explicit end; when set with time, skips slot lookup. */
  endTime?: string;
  weekday?: TermWeekdayKey;
  /** Absolute date change for occurrence meetings (single scope). */
  date?: string;
  instructor?: string | string[] | null;
  audience?: string[];
  cancel?: boolean;
};

export type MeetingOriginalValues = {
  room: string;
  time: string;
  endTime: string;
  weekday: TermWeekdayKey;
  date: string;
  instructor: string | string[];
  audience: string[];
};

export function sessionActiveEqual(
  left: SchemaSessionActiveWindow | null | undefined,
  right: SchemaSessionActiveWindow | null | undefined,
) {
  if (left == null || right == null) return left == right;
  if ("period" in left || "period" in right)
    return periodIdFromActive(left) === periodIdFromActive(right);
  return (
    left.start_date === right.start_date && left.end_date === right.end_date
  );
}

export function meetingAudienceEqual(a: string[], b: string[]) {
  const normalize = (items: string[]) =>
    [...new Set(items.map((item) => String(item || "").trim()).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b))
      .join("|");
  return normalize(a) === normalize(b);
}

export function parseAudienceTokensInput(value: string) {
  return value
    .split(",")
    .map((token) => token.trim())
    .filter(Boolean);
}

export function serializeAudienceTokens(tokens: string[]) {
  return tokens
    .map((token) => String(token || "").trim())
    .filter(Boolean)
    .join(", ");
}

export function resolveMeetingAudienceTokens(
  component: { audience?: string[]; per_group?: boolean } | null | undefined,
  series: { audience?: string[] } | null | undefined,
  meetingGroups?: string[],
) {
  const explicit = series?.audience || [];
  if (explicit.length) return [...explicit];
  if (component?.per_group && meetingGroups?.length) {
    return [String(meetingGroups[0] || "").trim()].filter(Boolean);
  }
  return [...(component?.audience || [])];
}

export function audienceTokensEquivalent(
  config: SchemaScheduleConfig,
  a: string[],
  b: string[],
) {
  if (meetingAudienceEqual(a, b)) return true;
  const expandedA = [...new Set(expandStudentGroupSelectors(config, a))].sort(
    (a, b) => a.localeCompare(b),
  );
  const expandedB = [...new Set(expandStudentGroupSelectors(config, b))].sort(
    (a, b) => a.localeCompare(b),
  );
  if (!expandedA.length || !expandedB.length) return false;
  return expandedA.join("|") === expandedB.join("|");
}

export function isMeetingAudienceOverridden(
  config: SchemaScheduleConfig,
  component: { audience?: string[]; per_group?: boolean } | null | undefined,
  series: { audience?: string[] } | null | undefined,
) {
  if (!component || component.per_group) return false;
  const explicit = series?.audience || [];
  if (!explicit.length) return false;
  return !audienceTokensEquivalent(config, explicit, component.audience || []);
}

type AudienceLabelConfig = {
  students_groups?: { code: string; name?: string | null }[];
};

function studentGroupNameByCode(config: AudienceLabelConfig) {
  return new Map(
    (config.students_groups ?? []).map((group) => [
      String(group.code || "").trim(),
      String(group.name || group.code || "").trim(),
    ]),
  );
}

export function formatAudienceTokenLabel(
  config: AudienceLabelConfig,
  token: string,
) {
  const trimmed = String(token || "").trim();
  if (!trimmed) return "";
  if (isStudentGroupSelector(trimmed)) return trimmed;
  const name = studentGroupNameByCode(config).get(trimmed);
  if (name && name !== trimmed) return `${name} (${trimmed})`;
  return trimmed;
}

export function formatAudienceTokensCompact(tokens: string[]) {
  if (!tokens.length) return "—";
  return tokens
    .map((token) => String(token || "").trim())
    .filter(Boolean)
    .join(", ");
}

export function formatAudienceTokensLabel(
  config: AudienceLabelConfig,
  tokens: string[],
) {
  if (!tokens.length) return "—";
  return tokens
    .map((token) => formatAudienceTokenLabel(config, token))
    .filter(Boolean)
    .join(", ");
}

export function audienceTokenHints(
  config: SchemaScheduleConfig,
  component: { audience?: string[] } | null | undefined,
): { value: string; label: string }[] {
  const seen = new Set<string>();
  const hints: { value: string; label: string }[] = [];

  function push(value: string, label: string) {
    const trimmed = value.trim();
    if (!trimmed || seen.has(trimmed)) return;
    seen.add(trimmed);
    hints.push({ value: trimmed, label });
  }

  for (const token of component?.audience || []) {
    push(token, formatAudienceTokenLabel(config, token));
  }

  for (const section of getScheduleSections(config)) {
    for (const program of section.programs || []) {
      const code = String(program.code || "").trim();
      if (!code) continue;
      const title = String(program.name || code).trim();
      push(`@${code}`, `@${code}${title !== code ? ` (${title})` : ""}`);
      for (const track of normalizeTracksFromSectionProgram(program)) {
        const trackRef = String(track.code || track.name || "").trim();
        if (!trackRef) continue;
        push(`@${code}/${trackRef}`, `@${code}/${trackRef}`);
      }
    }
  }

  for (const group of config.students_groups || []) {
    const code = String(group.code || "").trim();
    if (!code) continue;
    push(code, formatAudienceTokenLabel(config, code));
  }

  return hints.sort((a, b) => a.value.localeCompare(b.value, "ru"));
}

export function meetingEditOriginalValues(
  meeting: Meeting,
  component: { audience?: string[]; per_group?: boolean } | null | undefined,
  series: { audience?: string[] } | null | undefined,
): MeetingOriginalValues {
  return {
    room: String(meeting.room || "").trim(),
    time: String(meeting.start || "").slice(0, 5),
    endTime: String(meeting.end || "").slice(0, 5),
    weekday: currentMeetingWeekday(meeting),
    date: String(meeting.date || "").trim(),
    instructor: instructorValue(meeting.instructors) ?? "",
    audience: resolveMeetingAudienceTokens(component, series, meeting.groups),
  };
}

/** @deprecated Use formatAudienceTokensLabel */
export function formatMeetingGroupsLabel(
  config: SchemaScheduleConfig,
  groupCodes: string[],
) {
  return formatAudienceTokensLabel(config, groupCodes);
}

/** @deprecated Use meetingAudienceEqual */
export function meetingGroupsEqual(a: string[], b: string[]) {
  return meetingAudienceEqual(a, b);
}

export function componentStudentGroupPool(
  config: SchemaScheduleConfig,
  component: { audience?: string[] },
) {
  return expandStudentGroupSelectors(config, component.audience || []);
}

export function perGroupAudienceOptions(
  config: SchemaScheduleConfig,
  component: { audience?: string[] },
) {
  return componentStudentGroupPool(config, component)
    .map((code) => ({
      value: code,
      label: formatAudienceTokenLabel(config, code),
    }))
    .sort((a, b) => a.value.localeCompare(b.value, "ru"));
}

export function meetingOriginalValues(meeting: Meeting): MeetingOriginalValues {
  return {
    room: String(meeting.room || "").trim(),
    time: String(meeting.start || "").slice(0, 5),
    endTime: String(meeting.end || "").slice(0, 5),
    weekday: currentMeetingWeekday(meeting),
    date: String(meeting.date || "").trim(),
    instructor: instructorValue(meeting.instructors) ?? "",
    audience: [...(meeting.groups || [])].sort((a, b) =>
      a.localeCompare(b, "ru"),
    ),
  };
}

const WEEKDAY_TO_JS_INDEX: Record<Weekday, number> = {
  [Weekday.MONDAY]: 0,
  [Weekday.TUESDAY]: 1,
  [Weekday.WEDNESDAY]: 2,
  [Weekday.THURSDAY]: 3,
  [Weekday.FRIDAY]: 4,
  [Weekday.SATURDAY]: 5,
  [Weekday.SUNDAY]: 6,
};

export function parseMeetingInstanceId(instanceId: string): MeetingRef | null {
  const parts = instanceId.split(":");
  if (parts.length < 5) return null;
  const courseIdx = Number(parts[0]);
  const componentIdx = Number(parts[1]);
  const seriesIdx = Number(parts[2]);
  const kind = parts[3];
  if (!Number.isFinite(courseIdx) || !Number.isFinite(componentIdx))
    return null;
  if (!Number.isFinite(seriesIdx)) return null;

  if (kind === "occ" && parts.length === 5) {
    const occIdx = Number(parts[4]);
    if (!Number.isFinite(occIdx)) return null;
    return { kind: "occ", courseIdx, componentIdx, seriesIdx, occIdx };
  }

  if (kind === "wp" && parts.length === 6) {
    const slotIdx = Number(parts[4]);
    if (!Number.isFinite(slotIdx)) return null;
    return {
      kind: "wp",
      courseIdx,
      componentIdx,
      seriesIdx,
      slotIdx,
      date: parts[5]!,
    };
  }

  return null;
}

function normalizeTimeToApi(value: string): string {
  const trimmed = String(value || "").trim();
  if (/^\d{2}:\d{2}$/.test(trimmed)) return `${trimmed}:00`;
  if (/^\d{2}:\d{2}:\d{2}$/.test(trimmed)) return trimmed;
  return trimmed;
}

export function resolveEndTimeForStart(
  config: SchemaScheduleConfig,
  startTime: string,
  groupIds?: string[],
): string {
  const start5 = String(startTime).slice(0, 5);
  const candidates: { start: string; end: string }[] = [];
  if (groupIds?.length) {
    const groupToProgram = buildGroupToProgramMap(config);
    const termSlots = termResolvedTimeSlots(config);
    const seen = new Set<string>();
    const expanded = expandStudentGroupSelectors(config, groupIds);
    const ids = expanded.length ? expanded : groupIds.map(String);
    for (const gid of ids) {
      const program = groupToProgram.get(String(gid));
      for (const slot of programResolvedTimeSlots(config, program, termSlots)) {
        if (seen.has(slot.start)) continue;
        seen.add(slot.start);
        candidates.push({ start: slot.start, end: slot.end });
      }
    }
    for (const token of groupIds) {
      const raw = String(token || "").trim();
      if (!raw.startsWith("@")) continue;
      const code = raw.slice(1).split("/")[0]?.trim();
      if (!code) continue;
      const program = findProgramByNameOrCode(config, code);
      if (!program) continue;
      for (const slot of programResolvedTimeSlots(config, program, termSlots)) {
        if (seen.has(slot.start)) continue;
        seen.add(slot.start);
        candidates.push({ start: slot.start, end: slot.end });
      }
    }
  }
  if (!candidates.length) {
    for (const slot of termMainGrid(config.term).time_slots) {
      const slotStart =
        typeof slot === "string"
          ? String(slot).trim().slice(0, 5)
          : String(slot.start_time).slice(0, 5);
      const end =
        typeof slot === "string"
          ? add90m(slotStart)
          : String(slot.end_time).slice(0, 5);
      candidates.push({ start: slotStart, end });
    }
  }
  for (const slot of candidates) {
    if (slot.start === start5) return normalizeTimeToApi(slot.end);
  }
  return normalizeTimeToApi(add90m(start5));
}

function upsertWeeklyEdit(
  edits: SchemaWeeklyPatternSlotEdit[],
  selectWeek: string,
  patch: Partial<SchemaWeeklyPatternSlotEdit>,
): SchemaWeeklyPatternSlotEdit[] {
  const next = [...edits];
  const idx = next.findIndex((edit) => edit.select_week === selectWeek);
  const base: SchemaWeeklyPatternSlotEdit = {
    select_week: selectWeek,
    cancel: false,
  };
  if (idx >= 0) {
    next[idx] = { ...next[idx]!, ...patch, select_week: selectWeek };
    return next;
  }
  next.push({ ...base, ...patch, select_week: selectWeek });
  return next;
}

export function dateForWeekdayInWeek(
  weekAnchorDate: string,
  weekday: TermWeekdayKey,
  startingDay: Weekday,
): string {
  const weekStart = weekStartForDate(weekAnchorDate, startingDay);
  const start = new Date(`${weekStart}T00:00:00`);
  const targetIdx = WEEKDAY_TO_JS_INDEX[termWeekdayKeyToWeekday(weekday)] ?? 0;
  const startIdx = WEEKDAY_TO_JS_INDEX[startingDay] ?? 0;
  const offset = (targetIdx - startIdx + 7) % 7;
  const result = new Date(start);
  result.setDate(start.getDate() + offset);
  return formatLocalDate(result);
}

function weeklyMeetingDatesForSlot(
  config: SchemaScheduleConfig,
  slot: SchemaWeeklyPatternSlot,
  audienceTokens: string[] = [],
  active?: SchemaSessionActiveWindow | null,
): string[] {
  return activeWeeklySlotDates(config, slot, audienceTokens, active);
}

function getWeeklySlotContext(
  course: SchemaCourseConfig,
  ref: Extract<MeetingRef, { kind: "wp" }>,
) {
  const component = course.components?.[ref.componentIdx];
  const series = component?.sessions?.[ref.seriesIdx];
  const slot = series?.weekly_pattern?.[ref.slotIdx];
  if (!component || !series || !slot) return null;
  return { component, series, slot };
}

function getOccurrenceContext(
  course: SchemaCourseConfig,
  ref: Extract<MeetingRef, { kind: "occ" }>,
) {
  const component = course.components?.[ref.componentIdx];
  const series = component?.sessions?.[ref.seriesIdx];
  const occurrence = series?.dates_pattern?.[ref.occIdx];
  if (!component || !series || !occurrence) return null;
  return { component, series, occurrence };
}

function applyWeeklySingleEdit(
  slot: SchemaWeeklyPatternSlot,
  meetingDate: string,
  startingDay: Weekday,
  patch: Partial<SchemaWeeklyPatternSlotEdit>,
) {
  const selectWeek = weekStartForDate(meetingDate, startingDay);
  slot.edits = upsertWeeklyEdit(slot.edits || [], selectWeek, patch);
}

function preservePastWeeksBeforeDate(
  config: SchemaScheduleConfig,
  slot: SchemaWeeklyPatternSlot,
  fromDate: string,
  audienceTokens: string[],
  snapshot: {
    weekday: TermWeekdayKey;
    startTime: string;
    endTime: string;
    room: string | null;
    instructor: string | string[] | null;
  },
  active?: SchemaSessionActiveWindow | null,
) {
  const startingDay = config.term.starting_day ?? Weekday.MONDAY;
  for (const date of activeWeeklySlotDates(
    config,
    slot,
    audienceTokens,
    active,
  )) {
    if (date >= fromDate) continue;
    applyWeeklySingleEdit(slot, date, startingDay, {
      date,
      start_time: normalizeTimeToApi(snapshot.startTime),
      end_time: normalizeTimeToApi(snapshot.endTime),
      room: snapshot.room,
      instructor: snapshot.instructor,
      cancel: false,
    });
  }
}

function applyWeeklyFutureScope(
  config: SchemaScheduleConfig,
  slot: SchemaWeeklyPatternSlot,
  meetingDate: string,
  mutator: (slot: SchemaWeeklyPatternSlot) => void,
  audienceTokens: string[],
  active?: SchemaSessionActiveWindow | null,
) {
  const snapshot = {
    weekday: weeklyPatternDayKey(String(slot.weekday)) || dayKey(meetingDate),
    startTime: String(slot.start_time).slice(0, 5),
    endTime: String(slot.end_time).slice(0, 5),
    room: slot.room ?? null,
    instructor: slot.instructor ?? null,
  };
  preservePastWeeksBeforeDate(
    config,
    slot,
    meetingDate,
    audienceTokens,
    snapshot,
    active,
  );
  mutator(slot);
}

function applyOccurrencePatch(
  occurrences: SchemaSessionOccurrence[],
  fromDate: string,
  scope: EditClassScope,
  patcher: (
    occurrence: SchemaSessionOccurrence,
  ) => SchemaSessionOccurrence | null,
) {
  return occurrences
    .map((occurrence, index, arr) => {
      const date = occurrence.date;
      const include =
        scope === "all" ||
        (scope === "single" && date === fromDate) ||
        (scope === "future" && date >= fromDate);
      if (!include) return occurrence;
      return patcher(occurrence) ?? arr[index];
    })
    .filter(
      (occurrence): occurrence is SchemaSessionOccurrence => !!occurrence,
    );
}

function buildWeeklySingleEditPatch(
  config: SchemaScheduleConfig,
  edits: MeetingFieldEdits,
  meetingDate: string,
  startingDay: Weekday,
): Partial<SchemaWeeklyPatternSlotEdit> {
  const patch: Partial<SchemaWeeklyPatternSlotEdit> = { cancel: false };
  if (edits.room !== undefined) patch.room = edits.room;
  if (edits.time !== undefined) {
    const start = normalizeTimeToApi(edits.time);
    patch.start_time = start;
    patch.end_time = edits.endTime
      ? normalizeTimeToApi(edits.endTime)
      : resolveEndTimeForStart(config, start);
  }
  if (edits.weekday !== undefined) {
    patch.date = dateForWeekdayInWeek(meetingDate, edits.weekday, startingDay);
  }
  if (edits.instructor !== undefined) patch.instructor = edits.instructor;
  return patch;
}

function patchSlotFromEdits(
  slot: SchemaWeeklyPatternSlot,
  config: SchemaScheduleConfig,
  edits: MeetingFieldEdits,
) {
  if (edits.room !== undefined) slot.room = edits.room;
  if (edits.time !== undefined) {
    const start = normalizeTimeToApi(edits.time);
    slot.start_time = start;
    slot.end_time = edits.endTime
      ? normalizeTimeToApi(edits.endTime)
      : resolveEndTimeForStart(config, start);
  }
  if (edits.weekday !== undefined) {
    slot.weekday = termWeekdayKeyToWeekday(edits.weekday);
  }
  if (edits.instructor !== undefined) slot.instructor = edits.instructor;
}

function patchOccurrenceFromEdits(
  occurrence: SchemaSessionOccurrence,
  config: SchemaScheduleConfig,
  edits: MeetingFieldEdits,
  startingDay: Weekday,
): SchemaSessionOccurrence {
  const patched = { ...occurrence };
  if (edits.room !== undefined) patched.room = edits.room;
  if (edits.time !== undefined) {
    const start = normalizeTimeToApi(edits.time);
    patched.start_time = start;
    patched.end_time = edits.endTime
      ? normalizeTimeToApi(edits.endTime)
      : resolveEndTimeForStart(config, start);
  }
  if (edits.date !== undefined) {
    patched.date = edits.date;
  } else if (edits.weekday !== undefined) {
    patched.date = dateForWeekdayInWeek(
      occurrence.date,
      edits.weekday,
      startingDay,
    );
  }
  if (edits.instructor !== undefined) patched.instructor = edits.instructor;
  return patched;
}

/** Replace series schedule (and optional audience) for create-like multi-row edit. */
export function applySeriesScheduleToCourse(
  course: SchemaCourseConfig,
  ref: MeetingRef,
  config: SchemaScheduleConfig,
  update: {
    audience?: string[];
    notes?: string;
    active?: SchemaSessionActiveWindow | null;
    dates_pattern?: SchemaSessionOccurrence[] | null;
    weeklyPattern?: SchemaWeeklyPatternSlot[] | null;
  },
): SchemaCourseConfig | null {
  const nextCourse = structuredClone(course);
  const component = nextCourse.components?.[ref.componentIdx];
  const series = component?.sessions?.[ref.seriesIdx];
  if (!component || !series) return null;

  if (update.audience !== undefined) {
    series.audience = minimizeAudienceTokens(
      update.audience
        .map((token) => String(token || "").trim())
        .filter(Boolean),
      buildAudienceSelectorTree(config, {
        sectionCode: course.section_code,
      }),
    );
  }

  if (update.notes !== undefined) nextCourse.notes = update.notes;
  if (update.active !== undefined)
    series.active = structuredClone(update.active);

  if (update.dates_pattern !== undefined) {
    series.dates_pattern = (update.dates_pattern ?? []).map((occurrence) => ({
      date: String(occurrence.date || "").trim(),
      start_time: normalizeTimeToApi(occurrence.start_time),
      end_time: normalizeTimeToApi(
        occurrence.end_time ||
          resolveEndTimeForStart(config, occurrence.start_time),
      ),
      room: String(occurrence.room || "").trim() || null,
      instructor: occurrence.instructor ?? null,
    }));
  }

  if (update.weeklyPattern !== undefined) {
    series.weekly_pattern = (update.weeklyPattern ?? []).map((slot) => ({
      weekday: slot.weekday,
      start_time: normalizeTimeToApi(slot.start_time),
      end_time: normalizeTimeToApi(
        slot.end_time || resolveEndTimeForStart(config, slot.start_time),
      ),
      room: String(slot.room || "").trim() || null,
      instructor: slot.instructor ?? null,
      alternation: slot.alternation
        ? {
            anchor_week: weekStartForDate(
              slot.alternation.anchor_week,
              config.term.starting_day ?? Weekday.MONDAY,
            ),
          }
        : null,
      edits: slot.edits ?? null,
    }));
  }

  return nextCourse;
}

export function applyMeetingEditsToCourse(
  course: SchemaCourseConfig,
  ref: MeetingRef,
  meeting: Meeting,
  config: SchemaScheduleConfig,
  scope: EditClassScope,
  edits: MeetingFieldEdits,
): SchemaCourseConfig | null {
  const nextCourse = structuredClone(course);
  const startingDay = config.term.starting_day ?? Weekday.MONDAY;

  if (edits.audience !== undefined) {
    const component = nextCourse.components?.[ref.componentIdx];
    const series = component?.sessions?.[ref.seriesIdx];
    if (!component || !series) return null;
    series.audience = minimizeAudienceTokens(
      edits.audience.map((token) => String(token || "").trim()).filter(Boolean),
      buildAudienceSelectorTree(config, {
        sectionCode: course.section_code,
      }),
    );
  }

  if (ref.kind === "occ") {
    const ctx = getOccurrenceContext(nextCourse, ref);
    if (!ctx) return null;
    const occurrences = [...(ctx.series.dates_pattern || [])];
    const fromDate = meeting.date;

    if (edits.cancel) {
      const filtered =
        scope === "single"
          ? occurrences.filter((_, idx) => idx !== ref.occIdx)
          : occurrences.filter((occurrence) => {
              if (scope === "all") return false;
              return occurrence.date < fromDate;
            });
      ctx.series.dates_pattern = filtered;
      return nextCourse;
    }

    const patchOccurrence = (occurrence: SchemaSessionOccurrence) =>
      patchOccurrenceFromEdits(occurrence, config, edits, startingDay);

    if (scope === "single") {
      const target = occurrences[ref.occIdx];
      if (!target) return null;
      occurrences[ref.occIdx] = patchOccurrence(target);
      ctx.series.dates_pattern = occurrences;
      return nextCourse;
    }

    ctx.series.dates_pattern = applyOccurrencePatch(
      occurrences,
      fromDate,
      scope,
      (occurrence) => patchOccurrence(occurrence),
    );
    return nextCourse;
  }

  const ctx = getWeeklySlotContext(nextCourse, ref);
  if (!ctx) return null;
  const { slot } = ctx;
  const meetingDate = ref.date;

  if (edits.cancel) {
    if (scope === "single") {
      applyWeeklySingleEdit(slot, meetingDate, startingDay, { cancel: true });
      return nextCourse;
    }

    if (scope === "future") {
      const audienceTokens =
        (ctx.series.audience?.length
          ? ctx.series.audience
          : ctx.component.audience) || [];
      for (const date of weeklyMeetingDatesForSlot(
        config,
        slot,
        audienceTokens,
        ctx.series.active,
      )) {
        if (date < meetingDate) continue;
        applyWeeklySingleEdit(slot, date, startingDay, { cancel: true });
      }
      return nextCourse;
    }

    ctx.series.weekly_pattern = (ctx.series.weekly_pattern || []).filter(
      (_, idx) => idx !== ref.slotIdx,
    );
    return nextCourse;
  }

  const patchSlotValue = () => patchSlotFromEdits(slot, config, edits);

  if (scope === "single") {
    applyWeeklySingleEdit(
      slot,
      meetingDate,
      startingDay,
      buildWeeklySingleEditPatch(config, edits, meetingDate, startingDay),
    );
    return nextCourse;
  }

  if (scope === "all") {
    patchSlotValue();
    return nextCourse;
  }

  applyWeeklyFutureScope(
    config,
    slot,
    meetingDate,
    patchSlotValue,
    (ctx.series.audience?.length
      ? ctx.series.audience
      : ctx.component.audience) || [],
    ctx.series.active,
  );
  return nextCourse;
}

function weeklyEditHasOnlyCancel(edit: SchemaWeeklyPatternSlotEdit) {
  return (
    edit.cancel &&
    !edit.date &&
    !edit.start_time &&
    !edit.room &&
    (edit.instructor === undefined || edit.instructor === null)
  );
}

function restoreWeeklySingleCancel(
  slot: SchemaWeeklyPatternSlot,
  meetingDate: string,
  startingDay: Weekday,
) {
  const edits = slot.edits || [];
  const idx = edits.findIndex(
    (edit) =>
      weekStartForDate(edit.select_week, startingDay) ===
      weekStartForDate(meetingDate, startingDay),
  );
  if (idx < 0) return false;

  const edit = edits[idx]!;
  if (!edit.cancel) return false;

  if (weeklyEditHasOnlyCancel(edit)) {
    slot.edits = edits.filter((_, itemIdx) => itemIdx !== idx);
  } else {
    slot.edits = edits.map((item, itemIdx) =>
      itemIdx === idx ? { ...item, cancel: false } : item,
    );
  }
  return true;
}

export function canRestoreMeeting(meeting: Meeting) {
  if (!meeting.cancelled) return false;
  const ref = parseMeetingInstanceId(meeting.instance_id);
  return ref?.kind === "wp";
}

export function restoreMeetingInCourse(
  course: SchemaCourseConfig,
  ref: Extract<MeetingRef, { kind: "wp" }>,
  config: SchemaScheduleConfig,
): SchemaCourseConfig | null {
  const nextCourse = structuredClone(course);
  const startingDay = config.term.starting_day ?? Weekday.MONDAY;
  const ctx = getWeeklySlotContext(nextCourse, ref);
  if (!ctx) return null;

  const restored = restoreWeeklySingleCancel(ctx.slot, ref.date, startingDay);
  if (!restored) return null;
  return nextCourse;
}

export function applyMeetingEditToCourse(
  course: SchemaCourseConfig,
  ref: MeetingRef,
  meeting: Meeting,
  config: SchemaScheduleConfig,
  action: EditClassAction,
  scope: EditClassScope,
  value: string | string[] | null,
): SchemaCourseConfig | null {
  if (action === "cancel") {
    return applyMeetingEditsToCourse(course, ref, meeting, config, scope, {
      cancel: true,
    });
  }

  const edits: MeetingFieldEdits = {};
  if (action === "room") edits.room = String(value ?? "");
  if (action === "time") edits.time = String(value ?? "");
  if (action === "weekday") edits.weekday = String(value) as TermWeekdayKey;
  if (action === "instructor") edits.instructor = value;

  return applyMeetingEditsToCourse(course, ref, meeting, config, scope, edits);
}

export function instructorIds(
  value: string | string[] | null | undefined,
): string[] {
  const ids = Array.isArray(value) ? value : value ? [value] : [];
  return [...new Set(ids.map((id) => id.trim()).filter(Boolean))];
}

export function instructorValue(value: string | string[] | null | undefined) {
  const ids = instructorIds(value);
  return ids.length > 1 ? ids : (ids[0] ?? null);
}

export function meetingInstructorsLabel(
  instructors: string | string[] | null | undefined,
) {
  if (!instructors) return "";
  return Array.isArray(instructors) ? instructors.join(" / ") : instructors;
}

export function weekdayOptionsForConfig(config: SchemaScheduleConfig) {
  return normalizedTermDays(config).map((day) => ({
    key: day,
    label: weekdayLabel(day),
  }));
}

export const CUSTOM_TIME_OPTION_VALUE = "__custom__";

/** Best-effort parse of a single time token: "900", "9", "930", "1330", "9:00". */
export function parseLooseTimeToken(token: string): string | undefined {
  const raw = String(token || "").trim();
  if (!raw) return undefined;

  const direct = normalizeTypedHhmm(raw);
  if (/^\d{2}:\d{2}$/.test(direct)) return direct;

  const digits = raw.replace(/\D/g, "");
  if (!digits || digits === raw) return undefined;
  const fromDigits = normalizeTypedHhmm(digits);
  return /^\d{2}:\d{2}$/.test(fromDigits) ? fromDigits : undefined;
}

/**
 * Parse search query into start/end.
 * Examples: "900" → 09:00; "900 10" → 09:00–10:00; "900-1030" → 09:00–10:30.
 */
export function parseTimeRangeQuery(query: string): {
  start?: string;
  end?: string;
} {
  const raw = String(query || "").trim();
  if (!raw) return {};

  const parts = raw
    .split(/[\s\-–—]+/)
    .map((part) => part.trim())
    .filter(Boolean);

  if (!parts.length) return {};

  const start = parseLooseTimeToken(parts[0]!);
  if (!start) return {};
  if (parts.length === 1) return { start };

  const end = parseLooseTimeToken(parts[1]!);
  if (!end) return { start };
  return { start, end };
}

export function customTimeOptionLabel(query: string): string {
  const { start, end } = parseTimeRangeQuery(query);
  if (start && end) return t`Other time (${start}–${end})`;
  if (start) return t`Other time (${start}-...)`;
  return t`Other time`;
}

export function timeOptionsForConfig(
  config: SchemaScheduleConfig,
  groupIds?: string[],
) {
  const termSlots = termResolvedTimeSlots(config);
  let slots = termSlots;
  if (groupIds?.length) {
    const groupToProgram = buildGroupToProgramMap(config);
    const expanded = expandStudentGroupSelectors(config, groupIds);
    const ids = expanded.length ? expanded : groupIds.map(String);
    const lists = ids.map((gid) =>
      programResolvedTimeSlots(
        config,
        groupToProgram.get(String(gid)),
        termSlots,
      ),
    );
    // Also resolve @PROGRAM tokens directly when expansion yields nothing useful.
    for (const token of groupIds) {
      const raw = String(token || "").trim();
      if (!raw.startsWith("@")) continue;
      const code = raw.slice(1).split("/")[0]?.trim();
      if (!code) continue;
      const program = findProgramByNameOrCode(config, code);
      if (program)
        lists.push(programResolvedTimeSlots(config, program, termSlots));
    }
    const union = unionResolvedTimeSlots(lists);
    if (union.length) slots = union;
  }
  return slots
    .map((slot) => ({
      value: slot.start,
      end: slot.end,
      label: `${slot.start}–${slot.end}`,
    }))
    .filter((slot) => slot.value);
}

/** Normalize typed time (allows 9:00 → 09:00, 1900 → 19:00). Empty stays empty. */
export function normalizeTypedHhmm(value: string): string {
  const raw = String(value || "").trim();
  if (!raw) return "";

  const withColon = raw.match(/^(\d{1,2}):(\d{2})$/);
  if (withColon) {
    const hours = Number(withColon[1]);
    const minutes = Number(withColon[2]);
    if (hours > 23 || minutes > 59) return raw;
    return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
  }

  if (/^\d{1,4}$/.test(raw)) {
    let hours: number;
    let minutes: number;
    if (raw.length <= 2) {
      hours = Number(raw);
      minutes = 0;
    } else if (raw.length === 3) {
      hours = Number(raw.slice(0, 1));
      minutes = Number(raw.slice(1));
    } else {
      hours = Number(raw.slice(0, 2));
      minutes = Number(raw.slice(2, 4));
    }
    if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return raw;
    if (hours > 23 || minutes > 59) return raw;
    return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
  }

  return raw;
}

export function currentMeetingWeekday(meeting: Meeting): TermWeekdayKey {
  return dayKey(meeting.date) as TermWeekdayKey;
}

export function getWeeklySlotFromMeeting(
  courses: SchemaCourseConfig[] | undefined,
  meeting: Meeting,
): SchemaWeeklyPatternSlot | null {
  const ref = parseMeetingInstanceId(meeting.instance_id);
  if (!ref || ref.kind !== "wp") return null;
  const course = courses?.find((item) => item.name === meeting.course);
  if (!course) return null;
  const component = course.components?.[ref.componentIdx];
  const series = component?.sessions?.[ref.seriesIdx];
  const slot = series?.weekly_pattern?.[ref.slotIdx];
  return slot ?? null;
}

export function meetingPatternBaseValues(
  slot: SchemaWeeklyPatternSlot,
): MeetingOriginalValues {
  const weekday = weeklyPatternDayKey(String(slot.weekday));
  return {
    room: String(slot.room ?? "").trim(),
    time: String(slot.start_time).slice(0, 5),
    endTime: String(slot.end_time).slice(0, 5),
    weekday: (weekday || "Mon") as TermWeekdayKey,
    date: "",
    instructor: instructorValue(slot.instructor) ?? "",
    audience: [],
  };
}
