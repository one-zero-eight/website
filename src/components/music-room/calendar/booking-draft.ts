import { T } from "@/lib/utils/dates";

const SLOT_STEP_MS = T.Min * 30;
const OPENING_MS = T.Hour * 7;
const CLOSING_MS = T.Hour * 22 + T.Min * 30;
const HORIZON_MS = T.Day * 7;

type Booking = {
  startMs: number;
  endMs: number;
};

export function hasOverlap(
  startMs: number,
  endMs: number,
  bookings: Array<Booking>,
) {
  return bookings.some(
    (booking) => endMs > booking.startMs && startMs < booking.endMs,
  );
}

export function roundDownToStep(pointMs: number) {
  return Math.floor(pointMs / SLOT_STEP_MS) * SLOT_STEP_MS;
}

export function roundUpToStep(pointMs: number) {
  return Math.ceil(pointMs / SLOT_STEP_MS) * SLOT_STEP_MS;
}

export function roundToNearestStep(pointMs: number) {
  return Math.round(pointMs / SLOT_STEP_MS) * SLOT_STEP_MS;
}

export function getBookableWindow(dayMs: number, nowMs: number) {
  const dayStartMs = Math.floor(dayMs / T.Day) * T.Day;
  const dayOpeningMs = dayStartMs + OPENING_MS;
  const dayClosingMs = dayStartMs + CLOSING_MS;
  const minMs = Math.max(dayOpeningMs, roundUpToStep(nowMs));
  const maxMs = Math.min(dayClosingMs, roundDownToStep(nowMs + HORIZON_MS));
  return { minMs, maxMs };
}

type BookingValidationSuccess = {
  status: "success";
};

type BookingValidationError = {
  status: "error";
  kind:
    | "duration"
    | "same-day"
    | "alignment"
    | "outside-window"
    | "quota"
    | "overlap";
};

type BookingValidationResult =
  | BookingValidationSuccess
  | BookingValidationError;

export function bookingValidation(
  startMs: number,
  endMs: number,
  nowMs: number,
  bookings: Array<Booking>,
  maxDurationMs: number,
): BookingValidationResult {
  const window = getBookableWindow(startMs, nowMs);
  if (endMs - startMs < T.Min * 30) {
    return { status: "error", kind: "duration" };
  } else if (Math.floor(startMs / T.Day) !== Math.floor(endMs / T.Day)) {
    return { status: "error", kind: "same-day" };
  } else if (startMs % SLOT_STEP_MS !== 0 || endMs % SLOT_STEP_MS !== 0) {
    return { status: "error", kind: "alignment" };
  } else if (window.minMs > startMs || window.maxMs < endMs) {
    return { status: "error", kind: "outside-window" };
  } else if (maxDurationMs < endMs - startMs) {
    return { status: "error", kind: "quota" };
  } else if (hasOverlap(startMs, endMs, bookings)) {
    return { status: "error", kind: "overlap" };
  }
  return { status: "success" };
}

export function clampDraftEnd(
  startMs: number,
  endRequestMs: number,
  nowMs: number,
  bookings: Array<Booking>,
  maxDurationMs: number,
): number {
  const window = getBookableWindow(startMs, nowMs);
  let endMs = roundToNearestStep(endRequestMs);
  if (endMs === startMs) {
    endMs += SLOT_STEP_MS;
  }
  let endLimitMs = Math.min(startMs + maxDurationMs, window.maxMs);
  for (const booking of bookings) {
    if (booking.startMs >= startMs) {
      endLimitMs = Math.min(endLimitMs, booking.startMs);
    }
  }
  return Math.min(endMs, endLimitMs);
}

export function clampDraftStart(
  startRequestMs: number,
  endMs: number,
  nowMs: number,
  bookings: Array<Booking>,
  maxDurationMs: number,
): number {
  const window = getBookableWindow(endMs, nowMs);
  let startMs = roundToNearestStep(startRequestMs);
  if (startMs === endMs) {
    startMs -= SLOT_STEP_MS;
  }
  let startLimitMs = Math.max(endMs - maxDurationMs, window.minMs);
  for (const booking of bookings) {
    if (booking.endMs <= endMs) {
      startLimitMs = Math.max(startLimitMs, booking.endMs);
    }
  }
  return Math.max(startMs, startLimitMs);
}

export function clampDraft(
  anchor: "top" | "bottom",
  initialStartMs: number,
  initialEndMs: number,
  diffMs: number,
  nowMs: number,
  bookings: Array<Booking>,
  maxDurationMs: number,
): undefined | { startMs: number; endMs: number } {
  let endMs = initialEndMs;
  let startMs = initialStartMs;
  let fixedMs;
  let movingMs;
  if (anchor === "top") {
    movingMs = roundToNearestStep(initialStartMs + diffMs);
    fixedMs = initialEndMs;
  } else {
    movingMs = roundToNearestStep(initialEndMs + diffMs);
    fixedMs = initialStartMs;
  }
  if (movingMs < fixedMs || (movingMs === fixedMs && anchor === "top")) {
    endMs = fixedMs;
    startMs = clampDraftStart(movingMs, endMs, nowMs, bookings, maxDurationMs);
  } else {
    startMs = fixedMs;
    endMs = clampDraftEnd(startMs, movingMs, nowMs, bookings, maxDurationMs);
  }
  if (
    bookingValidation(startMs, endMs, nowMs, bookings, maxDurationMs).status ===
    "success"
  ) {
    return { startMs, endMs };
  } else {
    if (
      bookingValidation(
        initialStartMs,
        initialEndMs,
        nowMs,
        bookings,
        maxDurationMs,
      ).status === "success"
    ) {
      return { startMs: initialStartMs, endMs: initialEndMs };
    }
  }
}
