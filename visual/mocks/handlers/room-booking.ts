import {
  BookingSource,
  BookingStatus,
  Presence,
  RoomAccess_levelAnyOf0,
  type SchemaBooking,
  type SchemaRoom,
} from "../../../src/api/room-booking/types.ts";
import type { Persona } from "../../personas.ts";
import { ids } from "../data/ids.ts";
import { toMoscowIso } from "../data/time.ts";
import { api } from "../http.ts";
import { notAuthenticated, notFound } from "./common.ts";

function room(
  number: string,
  capacity: number,
  access: RoomAccess_levelAnyOf0,
  title = `Room #${number}`,
  ruTitle = `Аудитория №${number}`,
): SchemaRoom {
  return {
    id: `room-${number}`,
    title,
    ru_title: ruTitle,
    short_name: number,
    capacity,
    access_level: access,
    restrict_daytime:
      access === RoomAccess_levelAnyOf0.yellow && number.startsWith("1"),
  };
}

export const rooms: SchemaRoom[] = [
  room("101", 12, RoomAccess_levelAnyOf0.yellow),
  room(
    "105",
    120,
    RoomAccess_levelAnyOf0.red,
    "Lecture hall #105",
    "Лекционная №105",
  ),
  room("301", 24, RoomAccess_levelAnyOf0.yellow),
  room("303", 12, RoomAccess_levelAnyOf0.yellow),
  room("312", 30, RoomAccess_levelAnyOf0.red),
  room("314", 30, RoomAccess_levelAnyOf0.yellow),
  room("320", 16, RoomAccess_levelAnyOf0.yellow),
  room(
    "421",
    8,
    RoomAccess_levelAnyOf0.special,
    "Meeting room #421",
    "Переговорная №421",
  ),
];

const titles = [
  "Team meeting",
  "Консультация по матанализу",
  "Study group",
  "Club meeting",
  "Interview",
  "Lecture",
];

/** Going on at the frozen time: the room TV shows it as the current one. */
const currentBooking: SchemaBooking = {
  id: "current-booking",
  room_id: ids.roomId,
  start: "2026-10-14T10:00:00+03:00",
  end: "2026-10-14T11:30:00+03:00",
  title: "Software Project: team sync",
  outlook_booking_id: "current-booking",
  outlook_entry_id: "entry-current-booking",
  attendees: [
    {
      email: "i.petrov@innopolis.university",
      status: BookingStatus.Accept,
      assosiated_room_id: null,
    },
    {
      email: "303@innopolis.ru",
      status: BookingStatus.Accept,
      assosiated_room_id: ids.roomId,
    },
  ],
  room_response: BookingStatus.Accept,
  room_presence: Presence.present,
  source: BookingSource.room,
  related_to_me: true,
};

/** Bookings of every room on every day between from and to. */
function bookingsBetween(
  roomIds: string[],
  from: Date,
  to: Date,
): SchemaBooking[] {
  const result: SchemaBooking[] = roomIds.includes(ids.roomId)
    ? [currentBooking]
    : [];
  const firstDay = new Date(
    `${from.toISOString().slice(0, 10)}T00:00:00+03:00`,
  );
  for (
    let day = firstDay;
    day < to;
    day = new Date(day.getTime() + 24 * 60 * 60 * 1000)
  ) {
    const date = new Date(day.getTime() + 3 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);
    roomIds.forEach((roomId, roomIndex) => {
      for (let slot = 0; slot < 3; slot++) {
        const seed = roomIndex * 7 + slot * 3 + day.getUTCDate();
        if (seed % 4 === 0) continue;
        if (roomId === ids.roomId && slot === 0) continue;
        const startHour = 9 + ((seed * 5) % 10);
        const minutes = seed % 2 === 0 ? "00" : "30";
        const duration = 1 + (seed % 3) * 0.5;
        const start = new Date(
          `${date}T${String(startHour).padStart(2, "0")}:${minutes}:00+03:00`,
        );
        const end = new Date(start.getTime() + duration * 60 * 60 * 1000);
        const id = `${roomId}-${date}-${slot}`;
        result.push({
          id,
          room_id: roomId,
          start: toMoscowIso(start),
          end: toMoscowIso(end),
          title: titles[seed % titles.length],
          outlook_booking_id: id,
          outlook_entry_id: `entry-${id}`,
          attendees: null,
          room_response: BookingStatus.Accept,
          room_presence: Presence.unknown,
          source: BookingSource.room,
          related_to_me: seed % 9 === 0,
        });
      }
    });
  }
  return result.filter(
    (booking) => new Date(booking.end) > from && new Date(booking.start) < to,
  );
}

export function roomBookingHandlers(persona: Persona) {
  const signedIn = !!persona.account;
  return [
    api.roomBooking.get("/rooms/", ({ response }) => response(200).json(rooms)),
    api.roomBooking.get("/rooms/my-access-list", ({ response }) =>
      signedIn
        ? response(200).json(rooms.filter((item) => item.id === "room-421"))
        : notAuthenticated(),
    ),
    api.roomBooking.get("/room/{id}", ({ params, response }) => {
      const found = rooms.find((item) => item.id === params.id);
      return found ? response(200).json(found) : notFound();
    }),
    api.roomBooking.get("/room/{id}/can-book", ({ response }) =>
      response(200).json({ can_book: true, reason_why_cannot: "" }),
    ),
    api.roomBooking.get("/room/{id}/bookings", ({ params, query, response }) =>
      response(200).json(
        bookingsBetween(
          [params.id],
          new Date(query.get("start")),
          new Date(query.get("end")),
        ),
      ),
    ),
    api.roomBooking.get("/bookings/", ({ query, response }) => {
      const roomIds = query.getAll("room_ids");
      return response(200).json(
        bookingsBetween(
          roomIds.length > 0 ? roomIds : rooms.map((item) => item.id),
          new Date(query.get("start") ?? "2026-10-14T00:00:00+03:00"),
          new Date(query.get("end") ?? "2026-10-15T00:00:00+03:00"),
        ),
      );
    }),
    api.roomBooking.get(
      "/bookings/by-entry-id/{outlook_entry_id}",
      ({ params, response }) =>
        params.outlook_entry_id === currentBooking.outlook_entry_id
          ? response(200).json(currentBooking)
          : notFound(),
    ),
    api.roomBooking.get(
      "/bookings/{outlook_booking_id}/get-attendee-details",
      ({ response }) =>
        response(200).json({
          name: "Ivan Petrov",
          email: "i.petrov@innopolis.university",
          telegram_username: "innohassle_user",
          is_staff: false,
          is_student: true,
          is_college: false,
        }),
    ),
    api.roomBooking.get("/bookings/my", ({ response }) => {
      if (!signedIn) return notAuthenticated();
      const mine = bookingsBetween(
        [ids.roomId, "room-314"],
        new Date("2026-10-14T00:00:00+03:00"),
        new Date("2026-10-21T00:00:00+03:00"),
      ).filter((_, index) => index % 4 === 0);
      return response(200).json(
        mine.map((booking) => ({ ...booking, related_to_me: true })),
      );
    }),
  ];
}
