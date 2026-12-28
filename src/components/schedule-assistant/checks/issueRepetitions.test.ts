import { describe, expect, it } from "vitest";
import {
  CapacityIssueIssue_type,
  OccurrencePlacementKind,
  RoomIssueIssue_type,
  type SchemaScheduledMeeting,
  type SchemaRoomIssue,
  type SchemaCapacityIssue,
} from "@/api/schedule-assistant/types.ts";
import { groupIssueRepetitions } from "./issueRepetitions";

function meeting(date: string, course: string): SchemaScheduledMeeting {
  return {
    course_name: course,
    component_tag: "lec",
    placement: { kind: OccurrencePlacementKind.occurrence, date },
    start_time: "14:20",
    end_time: "15:50",
    instructor: ["a", "b"],
    groups: ["1", "2"],
    room: "303",
    students_number: 30,
    notes: "",
  };
}

function conflict(date: string): SchemaRoomIssue {
  return {
    issue_type: RoomIssueIssue_type.room,
    text: `Room conflict on ${date}`,
    room: "303",
    meetings: [meeting(date, "Math"), meeting(date, "Physics")],
  };
}

describe("groupIssueRepetitions", () => {
  it("keeps only actual dates in chronological order across gaps and reordered meetings", () => {
    const first = conflict("2027-03-17");
    const earlier = conflict("2027-03-03");
    earlier.meetings.reverse();
    earlier.meetings[0].groups.reverse();
    earlier.meetings[1].instructor = ["b", "a"];
    const result = groupIssueRepetitions([first, earlier]);
    expect(result.representatives).toEqual([first]);
    expect(result.datesByIssue.get(first)).toEqual([
      "2027-03-03",
      "2027-03-17",
    ]);
  });

  it("keeps different weekdays, times, participants and same-day reports separate", () => {
    const changedTime = conflict("2027-03-10");
    changedTime.meetings[0].end_time = "15:30";
    const changedGroup = conflict("2027-03-17");
    changedGroup.meetings[0].groups = ["3"];
    const issues = [
      conflict("2027-03-03"),
      conflict("2027-03-03"),
      conflict("2027-03-04"),
      changedTime,
      changedGroup,
    ];
    expect(groupIssueRepetitions(issues).representatives).toEqual(issues);
  });

  it("separates different capacity requirements", () => {
    const capacity = (date: string, needed: number): SchemaCapacityIssue => ({
      issue_type: CapacityIssueIssue_type.capacity,
      text: "",
      room: "303",
      room_capacity: 20,
      needed_capacity: needed,
      meeting: meeting(date, "Math"),
    });
    const first = capacity("2027-03-03", 30);
    const changed = capacity("2027-03-17", 32);
    expect(
      groupIssueRepetitions([first, capacity("2027-03-10", 30), changed])
        .representatives,
    ).toEqual([first, changed]);
  });
});
