import type {
  SchemaIssue,
  SchemaScheduledMeeting,
} from "@/api/schedule-assistant/types.ts";
import { extractMeetingsFromIssue } from "./issueMeetings";

function meetingKeys(meetings: SchemaScheduledMeeting[]) {
  return meetings
    .map((meeting) =>
      JSON.stringify([
        meeting.course_name,
        meeting.component_tag,
        meeting.start_time,
        meeting.end_time,
        meeting.room,
        [...meeting.groups].sort(),
        Array.isArray(meeting.instructor)
          ? [...meeting.instructor].sort()
          : meeting.instructor,
        meeting.students_number,
        meeting.notes,
      ]),
    )
    .sort();
}

function conflictKey(issue: SchemaIssue) {
  switch (issue.issue_type) {
    case "room":
      return [issue.room, meetingKeys(issue.meetings)];
    case "capacity":
      return [
        issue.room,
        issue.room_capacity,
        issue.needed_capacity,
        meetingKeys([issue.meeting]),
      ];
    case "teacher":
      return [
        issue.instructor,
        meetingKeys(issue.teaching_meetings),
        meetingKeys(issue.studying_meetings),
      ];
    case "group":
      return [issue.group, meetingKeys(issue.meetings)];
    case "student":
      return [issue.student, meetingKeys(issue.meetings)];
    default:
      return null;
  }
}

export function groupIssueRepetitions(issues: SchemaIssue[]) {
  const representatives: SchemaIssue[] = [];
  const datesByIssue = new Map<SchemaIssue, string[]>();
  const series = new Map<string, { first: SchemaIssue; dates: Set<string> }>();
  for (const issue of issues) {
    const key = conflictKey(issue);
    const meetings = extractMeetingsFromIssue(issue);
    const placement = meetings[0]?.placement;
    if (
      !key ||
      placement?.kind !== "occurrence" ||
      !meetings.every(
        (m) =>
          m.placement.kind === "occurrence" &&
          m.placement.date === placement.date,
      )
    ) {
      representatives.push(issue);
      continue;
    }
    const date = placement.date;
    const identity = JSON.stringify([
      issue.issue_type,
      new Date(date).getUTCDay(),
      key,
    ]);
    const existing = series.get(identity);
    if (existing && !existing.dates.has(date)) {
      existing.dates.add(date);
      continue;
    }
    representatives.push(issue);
    if (!existing)
      series.set(identity, { first: issue, dates: new Set([date]) });
  }
  for (const { first, dates } of series.values()) {
    if (dates.size > 1) datesByIssue.set(first, [...dates].sort());
  }
  return { representatives, datesByIssue };
}
