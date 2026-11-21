import { $roomBooking } from "@/api/room-booking";
import { BookingStatus, type SchemaBooking } from "@/api/room-booking/types.ts";
import {
  getRoomTitle,
  sanitizeBookingTitle,
} from "@/components/room-booking/utils.ts";
import { T } from "@/lib/utils/dates.ts";
import { useNowMS } from "@/lib/utils/use-now.ts";
import { useLingui } from "@lingui/react";
import { Trans } from "@lingui/react/macro";
import { Link } from "@tanstack/react-router";
import {
  ActivitySchedule,
  ActivityScheduleSkeleton,
} from "./ActivitySchedule.tsx";
import { getDashboardWidgetCopy } from "./dashboard-widget-copy.ts";
import { WidgetLoadError } from "./WidgetLoadError.tsx";

const MAX_ENTRIES = 5;

export function BookingsWidget() {
  const { i18n } = useLingui();
  const copy = getDashboardWidgetCopy(i18n.locale);
  const now = useNowMS(true);
  const bookingsQuery = $roomBooking.useQuery(
    "get",
    "/bookings/my",
    undefined,
    { refetchInterval: T.Min },
  );
  const upcomingBookings = getUpcomingBookings(bookingsQuery.data ?? [], now);
  const roomsQuery = $roomBooking.useQuery(
    "get",
    "/rooms/",
    { params: { query: { include_red: true } } },
    { enabled: upcomingBookings.length > 0 },
  );

  const roomsById = new Map(
    (roomsQuery.data ?? []).map((room) => [room.id, room]),
  );
  const activities = upcomingBookings.map(({ booking, start, end }) => {
    const room = roomsById.get(booking.room_id);
    return {
      id: booking.id,
      roomId: booking.room_id,
      start,
      end,
      title: room ? getRoomTitle(room, i18n.locale) : booking.room_id,
      location: sanitizeBookingTitle(booking.title),
    };
  });
  const roomsFailed = activities.length > 0 && roomsQuery.isError;
  const isError = bookingsQuery.isError || roomsFailed;

  function handleRetry() {
    if (bookingsQuery.isError) void bookingsQuery.refetch();
    if (roomsFailed) void roomsQuery.refetch();
  }

  return (
    <section className="bg-base-200 rounded-box flex min-w-0 flex-col gap-4 p-4">
      <div className="flex items-center gap-3">
        <span className="icon-[material-symbols--meeting-room-outline] text-primary shrink-0 text-3xl" />
        <h2 className="text-lg font-semibold">
          <Trans>Room booking</Trans>
        </h2>
      </div>
      {isError && (
        <WidgetLoadError
          isFetching={bookingsQuery.isFetching || roomsQuery.isFetching}
          onRetry={handleRetry}
        >
          {bookingsQuery.isError
            ? copy.bookingLoadError
            : copy.roomNamesLoadError}
        </WidgetLoadError>
      )}
      {activities.length > 0 ? (
        <ActivitySchedule
          activities={activities}
          now={now}
          renderTitle={({ roomId, title }) => (
            <Link
              to="/room-booking/rooms/$room"
              params={{ room: roomId }}
              className="hover:underline"
            >
              {title}
            </Link>
          )}
        />
      ) : bookingsQuery.isPending ? (
        <ActivityScheduleSkeleton />
      ) : (
        !isError && (
          <p className="text-base-content/60 text-sm">{copy.noBookings}</p>
        )
      )}
      <Link
        to="/room-booking"
        className="text-primary mt-auto flex w-fit items-center gap-1 text-sm font-medium hover:underline"
      >
        {copy.goToRoomBooking}
        <span className="icon-[material-symbols--arrow-forward] text-lg" />
      </Link>
    </section>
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

function getUpcomingBookings(bookings: SchemaBooking[], now: number) {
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
    .slice(0, MAX_ENTRIES);
}
