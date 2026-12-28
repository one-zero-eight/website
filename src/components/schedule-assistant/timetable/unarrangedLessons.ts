import type {
  SchemaComponent,
  SchemaCourseConfig,
  SchemaPlacementProgress,
  SchemaScheduleConfig,
} from "@/api/schedule-assistant/types.ts";
import { i18n } from "@lingui/core";
import { t } from "@lingui/core/macro";
import {
  localizedCourseName,
  localizedCourseShortName,
} from "./localizedNames.ts";
import {
  buildAudienceSelectorTree,
  minimizeAudienceTokens,
} from "./audienceSelectorTree.ts";
import {
  type PlacementMap,
  componentScheduleStatusLabel,
  expandedAudience,
  type ComponentScheduleStatus,
  type CreateMeetingViewContext,
} from "./createMeetingUtils.ts";
import { formatAudienceTokensLabel } from "./meetingEditUtils.ts";
import { formatInstructorPoolEntries } from "./meetingComponentContext.ts";
import { resolveInstructorLabel } from "./timetableViewerModel.ts";

/** One placeable session series (audience bucket) within a component. */
export type UnarrangedLessonItem = {
  key: string;
  courseIdx: number;
  componentIdx: number;
  courseName: string;
  shortName: string;
  tag: string;
  /** Component title: «Course (tag)». */
  componentLabel: string;
  /** Session row / placement ghost title. */
  label: string;
  perGroup: boolean;
  audience: string[];
  groupIds: string[];
  status: ComponentScheduleStatus;
  statusLabel: string;
  progressHint: string;
  audienceLabel: string;
  searchText: string;
};

export type UnarrangedComponentGroup = {
  key: string;
  courseIdx: number;
  componentIdx: number;
  label: string;
  shortName: string;
  tag: string;
  perGroup: boolean;
  modeLabel: string;
  instructorLabel: string;
  componentStatus: ComponentScheduleStatus;
  componentStatusLabel: string;
  sessions: UnarrangedLessonItem[];
  searchText: string;
};

const STATUS_RANK: Record<ComponentScheduleStatus, number> = {
  empty: 0,
  partial: 1,
  covered: 2,
};

type CourseNames = Pick<
  SchemaCourseConfig,
  "name" | "name_ru" | "short_name" | "short_name_ru"
>;

function courseTitle(course: CourseNames, locale?: string) {
  return (
    localizedCourseShortName(course, locale) ||
    localizedCourseName(course, locale) ||
    "—"
  );
}

export function placementLabel(
  course: CourseNames,
  tag: string,
  audienceLabel: string,
  locale?: string,
) {
  const label = `${courseTitle(course, locale)} (${tag})`;
  return audienceLabel ? `${label} · ${audienceLabel}` : label;
}

function componentLabel(
  course: SchemaCourseConfig,
  component: SchemaComponent,
) {
  const shortName = courseTitle(course);
  const tag = String(component.tag || "").trim() || "—";
  return `${shortName} (${tag})`;
}

function buildSessionItem(params: {
  course: SchemaCourseConfig;
  courseIdx: number;
  component: SchemaComponent;
  componentIdx: number;
  audience: string[];
  groupIds: string[];
  progress: SchemaPlacementProgress;
  config: SchemaScheduleConfig;
}): UnarrangedLessonItem | null {
  if (params.progress.status === "covered") return null;
  if (!params.audience.length) return null;

  const shortName = courseTitle(params.course);
  const tag = String(params.component.tag || "").trim() || "—";
  const label = `${shortName} (${tag})`;
  const audienceLabel = formatAudienceTokensLabel(
    params.config,
    params.audience,
  );
  const { placed, required } = params.progress;
  const progressHint = required == null ? "" : `${placed}/${required}`;
  const key = `${params.courseIdx}:${params.componentIdx}:${params.audience.join("|")}`;

  return {
    key,
    courseIdx: params.courseIdx,
    componentIdx: params.componentIdx,
    courseName: localizedCourseName(params.course),
    shortName,
    tag,
    componentLabel: label,
    label: placementLabel(params.course, tag, audienceLabel),
    perGroup: Boolean(params.component.per_group),
    audience: params.audience,
    groupIds: params.groupIds,
    status: params.progress.status,
    statusLabel: componentScheduleStatusLabel(params.progress.status),
    progressHint,
    audienceLabel,
    searchText: [
      shortName,
      tag,
      params.course.name,
      params.course.name_ru,
      params.course.short_name,
      params.course.short_name_ru,
      audienceLabel,
      progressHint,
    ]
      .filter(Boolean)
      .join(" "),
  };
}

export function buildUnarrangedComponentGroups(
  courses: SchemaCourseConfig[],
  config: SchemaScheduleConfig,
  placements: PlacementMap,
  view?: CreateMeetingViewContext,
  instructorLabelById: Record<string, string> = {},
): UnarrangedComponentGroup[] {
  const groups: UnarrangedComponentGroup[] = [];

  for (const [courseIdx, course] of courses.entries()) {
    if (view?.sectionCode && course.section_code !== view.sectionCode) {
      continue;
    }

    for (const [componentIdx, component] of (
      course.components || []
    ).entries()) {
      const progress = placements[course.name]?.[componentIdx];
      if (!progress || progress.status === "covered") continue;
      const tree = buildAudienceSelectorTree(config, {
        sectionCode: course.section_code,
      });
      const sessions: UnarrangedLessonItem[] = [];
      const buckets = component.per_group
        ? Object.entries(progress.by_group)
        : [[null, progress] as const];
      for (const [group, bucket] of buckets) {
        const tokens = group ? [group] : (component.audience ?? []);
        const item = buildSessionItem({
          course,
          courseIdx,
          component,
          componentIdx,
          config,
          progress: bucket,
          audience: minimizeAudienceTokens(tokens, tree),
          groupIds: expandedAudience(config, tokens),
        });
        if (item) sessions.push(item);
      }
      sessions.sort((a, b) => {
        if (a.status !== b.status) {
          return STATUS_RANK[a.status] - STATUS_RANK[b.status];
        }
        return a.audienceLabel.localeCompare(b.audienceLabel, i18n.locale);
      });
      const componentStatus = progress.status;
      const label = componentLabel(course, component);
      const shortName = courseTitle(course);
      const tag = String(component.tag || "").trim() || "—";
      const perGroup = Boolean(component.per_group);
      const modeLabel = perGroup ? t`by groups` : "";
      const instructorLabel = formatInstructorPoolEntries(
        component.instructor_pool ?? [],
        (id) => resolveInstructorLabel(id, instructorLabelById),
      ).join(", ");

      groups.push({
        key: `${courseIdx}:${componentIdx}`,
        courseIdx,
        componentIdx,
        label,
        shortName,
        tag,
        perGroup,
        modeLabel,
        instructorLabel,
        componentStatus,
        componentStatusLabel: componentScheduleStatusLabel(componentStatus),
        sessions,
        searchText: [
          shortName,
          tag,
          course.name,
          modeLabel,
          instructorLabel,
          label,
        ]
          .filter(Boolean)
          .join(" "),
      });
    }
  }

  return groups.sort((a, b) => {
    if (a.componentStatus !== b.componentStatus) {
      return STATUS_RANK[a.componentStatus] - STATUS_RANK[b.componentStatus];
    }
    return a.label.localeCompare(b.label, i18n.locale);
  });
}

export function flattenUnarrangedGroups(
  groups: UnarrangedComponentGroup[],
): UnarrangedLessonItem[] {
  return groups.flatMap((group) => group.sessions);
}

export function findUnarrangedLesson(
  items: UnarrangedLessonItem[],
  key: string | null | undefined,
): UnarrangedLessonItem | null {
  if (!key) return null;
  return items.find((item) => item.key === key) ?? null;
}

export function countUnarrangedSessions(groups: UnarrangedComponentGroup[]) {
  return groups.reduce((sum, group) => {
    if (!group.sessions.length) return sum + 1;
    return sum + group.sessions.length;
  }, 0);
}
