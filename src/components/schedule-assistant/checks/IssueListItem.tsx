import { OccurrencePlacementKind } from "@/api/schedule-assistant/types.ts";
import type {
  SchemaIssue,
  SchemaInstructor,
  SchemaScheduledMeeting,
} from "@/api/schedule-assistant/types.ts";
import {
  extractMeetingsFromIssue,
  formatInstructorLabel,
  formatScheduledMeetingWhen,
  resolveMeetingInstanceId,
  type MeetingInstanceIndex,
} from "@/components/schedule-assistant/checks/issueMeetings.ts";
import {
  getIssueMetric,
  getIssueSeverity,
  ISSUE_TYPE_HEADINGS,
} from "@/components/schedule-assistant/checks/checksModel.ts";
import { CHECKS_RETURN_FROM } from "@/components/schedule-assistant/checks/checksNavigation.ts";
import { cn } from "@/lib/ui/cn";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import {
  MeetingMetadataField,
  MeetingMetadataLabels,
  meetingMetadataGridClass,
  meetingMetadataTextClass,
} from "@/components/schedule-assistant/timetable/MeetingMetadata.tsx";
import {
  formatMeetingDateShort,
  shortMeetingWeekday,
} from "@/components/schedule-assistant/timetable/MeetingInstanceMetadata.tsx";

function uniqueMeetings(meetings: ReturnType<typeof extractMeetingsFromIssue>) {
  const seen = new Set<string>();
  const result: ReturnType<typeof extractMeetingsFromIssue> = [];
  for (const meeting of meetings) {
    const key = [
      meeting.course_name,
      meeting.component_tag,
      meeting.placement.kind,
      meeting.placement.kind === "occurrence"
        ? meeting.placement.date
        : meeting.placement.weekday,
      meeting.start_time,
      meeting.end_time,
      JSON.stringify(meeting.instructor),
      meeting.room ?? "",
      [...meeting.groups].sort((a, b) => a.localeCompare(b)).join(","),
    ].join("\0");
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(meeting);
  }
  return result;
}

function IssueMeeting({
  scheduled,
  repeated,
  meetingIndex,
  instructorsById,
}: {
  scheduled: SchemaScheduledMeeting;
  repeated: boolean;
  meetingIndex: MeetingInstanceIndex;
  instructorsById: Map<string, SchemaInstructor>;
}) {
  const navigate = useNavigate();
  const instanceId = resolveMeetingInstanceId(scheduled, meetingIndex);
  const instructorLabel = formatInstructorLabel(
    scheduled.instructor,
    instructorsById,
  );

  function navigateToMeeting(meeting: string) {
    navigate({
      to: "/schedule-assistant/timetable",
      search: { meeting, from: CHECKS_RETURN_FROM },
    });
  }

  const content = (
    <span className="flex min-w-0 flex-col gap-0.5 text-left">
      <span className="text-primary font-medium [overflow-wrap:anywhere]">
        {scheduled.course_name}
        {scheduled.component_tag ? ` (${scheduled.component_tag})` : ""}
      </span>
      <span
        className={cn(
          meetingMetadataGridClass,
          "gap-y-0.5 @max-sm/meeting:grid-cols-1",
        )}
      >
        <MeetingMetadataField
          kind="schedule"
          weekly={repeated || scheduled.placement.kind === "weekly_pattern"}
          title="Дата и время"
        >
          {formatScheduledMeetingWhen(scheduled, repeated)}
        </MeetingMetadataField>
        <MeetingMetadataField kind="room" title="Локация">
          {scheduled.room || "—"}
        </MeetingMetadataField>
        <MeetingMetadataField kind="audience" title="Группы">
          {scheduled.groups.length ? (
            <MeetingMetadataLabels labels={scheduled.groups} />
          ) : (
            "—"
          )}
        </MeetingMetadataField>
        <MeetingMetadataField kind="instructor" title="Преподаватель">
          {instructorLabel}
        </MeetingMetadataField>
      </span>
    </span>
  );

  return (
    <div className="@container/meeting flex min-w-0 flex-col">
      {instanceId ? (
        <button
          type="button"
          className="hover:bg-base-200/80 rounded-lg px-1 py-1 text-left transition-colors"
          onClick={() => navigateToMeeting(instanceId)}
        >
          {content}
        </button>
      ) : (
        <div className="p-1">{content}</div>
      )}
    </div>
  );
}

function ConflictDates({
  dates,
  meetings,
  meetingIndex,
}: {
  dates: string[];
  meetings: SchemaScheduledMeeting[];
  meetingIndex: MeetingInstanceIndex;
}) {
  const [datesOpen, setDatesOpen] = useState(false);
  const navigate = useNavigate();

  function resolveDate(date: string) {
    for (const meeting of meetings) {
      const id = resolveMeetingInstanceId(
        {
          ...meeting,
          placement: { kind: OccurrencePlacementKind.occurrence, date },
        },
        meetingIndex,
      );
      if (id) return id;
    }
    return null;
  }

  return (
    <div className="px-1">
      <button
        type="button"
        className="text-base-content/60 hover:text-primary flex items-center gap-1.5 rounded-md text-xs transition-colors"
        onClick={() => setDatesOpen(!datesOpen)}
      >
        <span className="icon-[material-symbols--calendar-month-outline-rounded] text-sm" />
        {datesOpen ? "Скрыть даты" : "Показать даты"} {dates.length}
        <span
          className={cn(
            "icon-[material-symbols--expand-more-rounded] text-sm",
            datesOpen && "rotate-180",
          )}
        />
      </button>
      {datesOpen && (
        <div className="mt-1 ml-3 flex max-h-72 max-w-sm [scrollbar-width:thin] flex-col overflow-y-auto">
          {dates.map((date) => {
            const id = resolveDate(date);
            return (
              <button
                key={date}
                type="button"
                className={cn(
                  meetingMetadataTextClass,
                  "border-base-300 enabled:hover:bg-primary/12 enabled:hover:ring-primary focus-visible:bg-primary/12 focus-visible:ring-primary shrink-0 rounded-md border-l py-1 pr-2 pl-3 text-left font-medium outline-none focus-visible:ring-2 focus-visible:ring-inset enabled:hover:ring-2 enabled:hover:ring-inset disabled:opacity-60",
                )}
                disabled={!id}
                onClick={() =>
                  id &&
                  navigate({
                    to: "/schedule-assistant/timetable",
                    search: { meeting: id, from: CHECKS_RETURN_FROM },
                  })
                }
              >
                {shortMeetingWeekday(date)}, {formatMeetingDateShort(date)}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function InstructorNavigateButton({
  instructorId,
  label,
}: {
  instructorId: string;
  label: string;
}) {
  const navigate = useNavigate();

  return (
    <button
      type="button"
      className="hover:bg-base-200/80 rounded-lg px-1 py-1 text-left transition-colors"
      onClick={() =>
        navigate({
          to: "/schedule-assistant/settings/$settingsTab",
          params: { settingsTab: "instructors" },
          search: { instructor: instructorId, from: CHECKS_RETURN_FROM },
        })
      }
    >
      <span className="text-primary font-medium [overflow-wrap:anywhere]">
        {label}
      </span>
    </button>
  );
}

function formatIssueMetric(
  issue: SchemaIssue,
  instructorsById: Map<string, SchemaInstructor>,
) {
  if (issue.issue_type === "teacher") {
    return formatInstructorLabel(issue.instructor, instructorsById);
  }
  if (
    issue.issue_type === "instructor_banned_slot" ||
    issue.issue_type === "instructor_preference"
  ) {
    const name = formatInstructorLabel(issue.instructor_id, instructorsById);
    return `${name}, ${issue.weekday} ${String(issue.start_time).slice(0, 5)}`;
  }
  return getIssueMetric(issue);
}

export function IssueListItem({
  issue,
  dates,
  meetingIndex,
  instructorsById,
}: {
  issue: SchemaIssue;
  dates?: string[];
  meetingIndex: MeetingInstanceIndex;
  instructorsById: Map<string, SchemaInstructor>;
}) {
  const severity = getIssueSeverity(issue);
  const metric = formatIssueMetric(issue, instructorsById);
  const meetings = uniqueMeetings(extractMeetingsFromIssue(issue));

  return (
    <article className="border-base-300 border-b py-3 last:border-b-0">
      <div className="flex flex-wrap items-start gap-2">
        <h3 className="text-sm font-semibold">
          {ISSUE_TYPE_HEADINGS[issue.issue_type]}
        </h3>
        {metric &&
        issue.issue_type !== "instructor_id" &&
        issue.issue_type !== "student_email" ? (
          <span
            className={cn(
              "rounded-full border px-2 py-0.5 text-xs font-medium",
              severity === "warning"
                ? "border-warning/40 text-warning"
                : "border-error/40 text-error",
            )}
          >
            {metric}
          </span>
        ) : null}
      </div>

      {issue.issue_type === "instructor_id" ? (
        <div className="mt-2 flex flex-col gap-1">
          <InstructorNavigateButton
            instructorId={issue.instructor_id}
            label={formatInstructorLabel(issue.instructor_id, instructorsById)}
          />
          <p className="text-base-content/80 px-1 text-sm leading-relaxed">
            {issue.text}
          </p>
        </div>
      ) : issue.issue_type === "student_email" ? (
        <div className="mt-2 flex flex-col gap-1">
          <p className="text-base-content/80 px-1 text-sm leading-relaxed">
            <span className="font-medium">{issue.student_email}</span>
            {issue.groups?.length
              ? ` · группы ${issue.groups.join(", ")}`
              : null}
          </p>
          <p className="text-base-content/80 px-1 text-sm leading-relaxed">
            {issue.text}
          </p>
        </div>
      ) : meetings.length > 0 ? (
        <div className="mt-2 flex flex-col gap-1">
          {meetings.map((scheduled, index) => (
            <IssueMeeting
              key={`${issue.issue_type}-${index}`}
              repeated={!!dates}
              scheduled={scheduled}
              meetingIndex={meetingIndex}
              instructorsById={instructorsById}
            />
          ))}
          {dates && (
            <ConflictDates
              dates={dates}
              meetings={meetings}
              meetingIndex={meetingIndex}
            />
          )}
        </div>
      ) : (
        <p className="text-base-content/80 mt-2 text-sm leading-relaxed">
          {issue.text}
        </p>
      )}
    </article>
  );
}
