import { $accounts } from "@/api/accounts";
import { $roomBooking } from "@/api/room-booking";
import {
  formatBookingDuration,
  getRoomTitle,
  sanitizeBookingTitle,
} from "@/components/room-booking/utils.ts";
import { T } from "@/lib/utils/dates.ts";
import { useNowMS } from "@/lib/utils/use-now.ts";
import { Trans, useLingui } from "@lingui/react/macro";
import { Link } from "@tanstack/react-router";
import {
  ActivitySchedule,
  ActivityScheduleSkeleton,
} from "./ActivitySchedule.tsx";
import {
  getAvailableRooms,
  getUpcomingBookings,
  isBookableRoom,
  isWorkingTime,
} from "./booking-recommendations.ts";
import { startOfDay } from "./dashboard-activities.ts";
import { WidgetLoadError } from "./WidgetLoadError.tsx";

const MAX_ENTRIES = 5;
const AVAILABILITY_REFRESH = T.Min;
const ACCESS_REFRESH = 5 * T.Min;

export function BookingsWidget() {
  const { i18n, t } = useLingui();
  const now = useNowMS(true);
  const start = startOfDay(now);
  const end = new Date(start);
  start.setDate(start.getDate() - 1);
  end.setDate(end.getDate() + 14);

  const userQuery = $accounts.useQuery("get", "/users/me", undefined, {
    refetchInterval: ACCESS_REFRESH,
  });
  const role = userQuery.data?.innopolis_info;
  const canBook = !!(role?.is_student || role?.is_staff);
  const roomsQuery = $roomBooking.useQuery(
    "get",
    "/rooms/",
    { params: { query: { include_red: true } } },
    { refetchInterval: ACCESS_REFRESH },
  );
  const accessQuery = $roomBooking.useQuery(
    "get",
    "/rooms/my-access-list",
    undefined,
    { enabled: canBook, refetchInterval: ACCESS_REFRESH },
  );
  const bookingsQuery = $roomBooking.useQuery(
    "get",
    "/bookings/my",
    undefined,
    { refetchInterval: AVAILABILITY_REFRESH },
  );

  const rooms = roomsQuery.data ?? [];
  const specialAccess = new Set(accessQuery.data?.map((room) => room.id));
  const roomsWithAccess = canBook
    ? rooms.filter((room) =>
        isBookableRoom(room, !!role?.is_staff, specialAccess),
      )
    : [];
  const permissionQueries = [userQuery, roomsQuery, accessQuery];
  const permissionsReady =
    canBook && permissionQueries.every((query) => query.isSuccess);
  const shouldFetchAvailability =
    permissionsReady && roomsWithAccess.length > 0;
  const availabilityQuery = $roomBooking.useQuery(
    "get",
    "/bookings/",
    {
      params: {
        query: {
          start: start.toISOString(),
          end: end.toISOString(),
          room_ids: roomsWithAccess.map((room) => room.id).sort(),
        },
      },
    },
    { enabled: shouldFetchAvailability, refetchInterval: AVAILABILITY_REFRESH },
  );

  const upcomingBookings = getUpcomingBookings(
    bookingsQuery.data ?? [],
    now,
    MAX_ENTRIES,
  );
  const roomsById = new Map(
    [...(accessQuery.data ?? []), ...rooms].map((room) => [room.id, room]),
  );
  const myActivities = upcomingBookings.map(({ booking, start, end }) => {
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

  const queries = [
    userQuery,
    roomsQuery,
    bookingsQuery,
    ...(canBook ? [accessQuery] : []),
    ...(shouldFetchAvailability ? [availabilityQuery] : []),
  ];
  const isPending = queries.some((query) => query.isPending);
  const isFetching = queries.some((query) => query.isFetching);
  const availabilityExpired =
    shouldFetchAvailability &&
    availabilityQuery.isSuccess &&
    now - availabilityQuery.dataUpdatedAt > 2 * AVAILABILITY_REFRESH;
  const permissionsExpired =
    shouldFetchAvailability &&
    permissionQueries.some(
      (query) => now - query.dataUpdatedAt > 2 * ACCESS_REFRESH,
    );
  const isError =
    queries.some((query) => query.isError) ||
    availabilityExpired ||
    permissionsExpired;
  const myRoomIds = new Set(myActivities.map(({ roomId }) => roomId));
  const workingTime = isWorkingTime(now);
  const roomsToSuggest = roomsWithAccess.filter(
    (room) =>
      !myRoomIds.has(room.id) &&
      (role?.is_staff ||
        specialAccess.has(room.id) ||
        !room.restrict_daytime ||
        !workingTime),
  );
  const available =
    shouldFetchAvailability &&
    availabilityQuery.isSuccess &&
    bookingsQuery.isSuccess &&
    !isError
      ? getAvailableRooms(
          roomsToSuggest,
          [...availabilityQuery.data, ...bookingsQuery.data],
          now,
          end.getTime(),
        ).slice(0, MAX_ENTRIES - myActivities.length)
      : [];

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
          isFetching={isFetching}
          onRetry={() =>
            void Promise.all(queries.map((query) => query.refetch()))
          }
        >
          <Trans>
            Some bookings or room availability could not be verified.
          </Trans>
        </WidgetLoadError>
      )}
      {myActivities.length > 0 && (
        <ActivitySchedule
          activities={myActivities}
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
      )}
      {available.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="border-base-content/20 text-base-content/60 border-b pb-2 text-sm">
            <Trans>Available rooms</Trans>
          </p>
          <ul className="flex flex-col gap-3">
            {available.map(({ room, availableUntil, hasNextBooking }) => {
              const freeFor = availableUntil - now;
              const days = Math.floor(freeFor / T.Day);
              const duration =
                [
                  days > 0 ? t`${days}d` : "",
                  formatBookingDuration(freeFor % T.Day),
                ]
                  .filter(Boolean)
                  .join(" ") || t`<1m`;

              return (
                <li key={room.id} className="border-primary border-l-2 pl-3">
                  <Link
                    to="/room-booking/rooms/$room"
                    params={{ room: room.id }}
                    className="group flex flex-col gap-0.5"
                  >
                    <span className="font-semibold wrap-anywhere group-hover:underline">
                      {getRoomTitle(room, i18n.locale)}
                    </span>
                    <span className="text-base-content/60 text-sm tabular-nums">
                      {hasNextBooking ? (
                        <Trans>Free for {duration}</Trans>
                      ) : (
                        <Trans>Free for at least {duration}</Trans>
                      )}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {isPending && myActivities.length < MAX_ENTRIES && (
        <ActivityScheduleSkeleton />
      )}
      {!isPending &&
        !isError &&
        myActivities.length === 0 &&
        available.length === 0 && (
          <p className="text-base-content/60 text-sm">
            <Trans>No upcoming bookings or available rooms.</Trans>
          </p>
        )}
      <Link
        to="/room-booking"
        className="text-primary mt-auto flex w-fit items-center gap-1 text-sm font-medium hover:underline"
      >
        <Trans>Go to room booking</Trans>
        <span className="icon-[material-symbols--arrow-forward] text-lg" />
      </Link>
    </section>
  );
}
