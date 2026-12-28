import {
  ReviewKind,
  type SchemaExtraAutoBooking,
  type SchemaReviewSlot,
} from "@/api/schedule-assistant/types.ts";
import { describe, expect, it } from "vitest";
import {
  countSlotStatuses,
  extraIds,
  formatReviewSlotLabel,
  slotStatus,
} from "./bookingModel.ts";

const slot: SchemaReviewSlot = {
  slot_id: "seminar",
  label: "Algorithms",
  date: "2026-09-11",
  start_time: "10:00:00",
  end_time: "11:00:00",
  room: "209",
  bookable: true,
  disabled_reason: null,
  recurring: false,
  review_kind: ReviewKind.ready,
  partially_booked: false,
  can_split: false,
  conflicts: [],
  room_response: "Unknown",
  booking_ids: [],
  recurrence_start: null,
  recurrence_end: null,
  occurrence_dates: ["2026-09-11"],
  covered_dates: [],
  missing_dates: [],
  can_cancel: false,
};

const extra: SchemaExtraAutoBooking = {
  extra_id: "old-class",
  label: "Previous schedule",
  room_id: "209",
  start: "2026-09-11T10:00:00+03:00",
  end: "2026-09-11T11:00:00+03:00",
  title: "Auto: Previous schedule",
  outlook_booking_id: "outlook-id",
  room_response: "Accept",
  can_cancel: true,
};

describe("booking review", () => {
  it("distinguishes Friday series with identical times and rooms", () => {
    const friday = { ...slot, recurring: true, date: "FRIDAY" };
    expect(
      formatReviewSlotLabel({
        ...friday,
        recurrence_start: "2027-01-22",
        recurrence_end: "2027-03-05",
      }),
    ).toContain("10:00–11:00 (209) · 22.01.2027 – 05.03.2027");
    expect(
      formatReviewSlotLabel({
        ...friday,
        recurrence_start: "2027-03-19",
        recurrence_end: "2027-04-30",
      }),
    ).toContain("10:00–11:00 (209) · 19.03.2027 – 30.04.2027");
    expect(formatReviewSlotLabel(friday)).not.toContain(" · ");
  });

  it("shows a single occurrence like a one-off booking", () => {
    expect(
      formatReviewSlotLabel({
        ...slot,
        recurring: true,
        date: "FRIDAY",
        recurrence_start: slot.date,
        recurrence_end: slot.date,
      }),
    ).toBe(formatReviewSlotLabel(slot));
  });

  it("counts approvals, confirmations and declines separately", () => {
    const slots = [
      { ...slot, review_kind: ReviewKind.booked, partially_booked: true },
      {
        ...slot,
        review_kind: ReviewKind.pending_approval,
        partially_booked: true,
      },
      { ...slot, review_kind: ReviewKind.declined },
      { ...slot, review_kind: ReviewKind.unknown },
    ];
    expect(countSlotStatuses(slots)).toMatchObject({
      booked: 1,
      pending_approval: 1,
      declined: 1,
      unknown: 1,
      conflict: 0,
    });
    expect(slotStatus({ ...slot, partially_booked: true })).toBe("unknown");
  });

  it("only keeps selectable extras in the cancellation selection", () => {
    expect(
      extraIds({
        programs: [],
        updates: [],
        invitations: [],
        extra_auto_bookings: [
          extra,
          { ...extra, extra_id: "protected-series", can_cancel: false },
        ],
      }),
    ).toEqual(["old-class"]);
  });
});
