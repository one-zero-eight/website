import {
  BookingStatus,
  RoomAccess_levelAnyOf0,
} from "@/api/room-booking/types.ts";
import type { SchemaBooking, SchemaRoom } from "@/api/room-booking/types.ts";

const moscowWorkingHours = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Moscow",
  weekday: "short",
  hour: "2-digit",
  hourCycle: "h23",
});

export function isWorkingTime(now: number) {
  const parts = moscowWorkingHours.formatToParts(now);
  const weekday = parts.find((part) => part.type === "weekday")?.value;
  const hour = Number(parts.find((part) => part.type === "hour")?.value);
  return weekday !== "Sat" && weekday !== "Sun" && hour >= 8 && hour < 19;
}

export function isBookableRoom(
  room: SchemaRoom,
  isStaff: boolean,
  specialAccess: Set<string>,
) {
  return (
    room.access_level === RoomAccess_levelAnyOf0.yellow ||
    (isStaff && room.access_level === RoomAccess_levelAnyOf0.red) ||
    specialAccess.has(room.id)
  );
}

function isDeclined(booking: SchemaBooking) {
  return (
    booking.room_response === BookingStatus.Decline ||
    booking.attendees?.some(
      (attendee) =>
        attendee.assosiated_room_id === booking.room_id &&
        attendee.status === BookingStatus.Decline,
    )
  );
}

export function getUpcomingBookings(
  bookings: SchemaBooking[],
  now: number,
  limit: number,
) {
  const upcoming = bookings
    .filter((booking) => !isDeclined(booking))
    .map((booking) => ({
      booking,
      start: new Date(booking.start),
      end: new Date(booking.end),
    }))
    .filter(({ start, end }) => end > start && end.getTime() > now)
    .sort((a, b) => a.start.getTime() - b.start.getTime());

  // Show the ongoing or next booking for each room.
  const seenRooms = new Set<string>();
  return upcoming
    .filter(({ booking }) => {
      if (seenRooms.has(booking.room_id)) return false;
      seenRooms.add(booking.room_id);
      return true;
    })
    .slice(0, limit);
}

export function getAvailableRooms(
  rooms: SchemaRoom[],
  bookings: SchemaBooking[],
  now: number,
  end: number,
) {
  const occupied = new Set<string>();
  const nextBookingByRoom = new Map<string, number>();
  for (const booking of bookings) {
    if (isDeclined(booking)) continue;

    const start = Date.parse(booking.start);
    const end = Date.parse(booking.end);
    if (!(start < end) || (start <= now && now < end)) {
      occupied.add(booking.room_id);
    } else if (start > now) {
      const next = nextBookingByRoom.get(booking.room_id) ?? Infinity;
      nextBookingByRoom.set(booking.room_id, Math.min(next, start));
    }
  }

  return rooms
    .filter((room) => !occupied.has(room.id))
    .map((room) => {
      const next = nextBookingByRoom.get(room.id) ?? Infinity;
      return {
        room,
        availableUntil: Math.min(next, end),
        hasNextBooking: next < end,
      };
    })
    .sort(
      (a, b) =>
        b.availableUntil - a.availableUntil ||
        a.room.title.localeCompare(b.room.title) ||
        a.room.id.localeCompare(b.room.id),
    );
}
