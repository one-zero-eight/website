import { useMe } from "@/api/accounts/user.ts";
import { Trans, useLingui } from "@lingui/react/macro";
import { $roomBooking, roomBookingTypes } from "@/api/room-booking";
import { formatApiErrorMessage } from "@/api/helpers/create-query-client";
import { BookingStatus, SchemaAttendee } from "@/api/room-booking/types.ts";
import { Modal } from "@/components/common/Modal.tsx";
import { capacityOptionSuffix } from "@/components/room-booking/access-level-label.ts";
import {
  formatBookingDuration,
  getRoomTitle,
  sanitizeBookingTitle,
} from "@/components/room-booking/utils.ts";
import { clockTime, msBetween, T } from "@/lib/utils/dates.ts";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { type Booking, schemaToBooking, type Slot } from "./types.ts";

type NewBookingSlot = Omit<Slot, "room"> & {
  room: Pick<roomBookingTypes.SchemaRoom, "id" | "title" | "capacity">;
};

const StatusBadge = ({ status }: { status: BookingStatus }) => {
  switch (status) {
    case BookingStatus.Accept:
      return (
        <div className="badge badge-success">
          <Trans>Accepted</Trans>
        </div>
      );
    case BookingStatus.Tentative:
      return (
        <div className="badge badge-warning">
          <Trans>Tentative</Trans>
        </div>
      );
    case BookingStatus.Decline:
      return (
        <div className="badge badge-error">
          <Trans>Declined</Trans>
        </div>
      );
    case BookingStatus.Unknown:
      return (
        <div className="badge badge-neutral">
          <Trans>Unknown</Trans>
        </div>
      );
  }
};

function Attendee({
  attendee,
  bookingId,
}: {
  attendee: SchemaAttendee;
  bookingId: string;
}) {
  const { t } = useLingui();
  const { data: attendeeDetails } = $roomBooking.useQuery(
    "get",
    "/bookings/{outlook_booking_id}/get-attendee-details",
    {
      params: {
        path: { outlook_booking_id: bookingId },
        query: { user_email: attendee.email },
      },
    },
  );

  return attendeeDetails ? (
    <>
      <div className="text-base-content/75 flex flex-row items-center gap-2 text-base">
        <div className="flex h-fit w-6">
          <span className="icon-[material-symbols--person-outline-rounded] text-xl" />
        </div>
        <div className="flex w-full flex-row gap-2 wrap-anywhere whitespace-pre-wrap">
          <span className="text-base">{attendeeDetails.name}</span>
          {attendee.status && attendee.status !== BookingStatus.Unknown && (
            <StatusBadge status={attendee.status} />
          )}
        </div>
      </div>

      <div className="text-base-content/75 flex flex-row items-center gap-2 text-base">
        <div className="flex h-fit w-6"> </div>
        <div className="flex w-full flex-col wrap-anywhere whitespace-pre-wrap">
          <a
            className="text-base hover:underline"
            href={`mailto:${attendeeDetails.email}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            {attendeeDetails.email}
          </a>
        </div>
      </div>

      <div className="text-base-content/75 flex flex-row items-center gap-2 text-base">
        <div className="flex h-fit w-6"></div>
        <div className="flex w-full flex-col wrap-anywhere whitespace-pre-wrap">
          <a
            className="text-base hover:underline"
            href={
              attendeeDetails.telegram_username
                ? `https://telegram.me/${attendeeDetails.telegram_username}`
                : undefined
            }
            target="_blank"
            rel="noopener noreferrer"
          >
            {attendeeDetails.telegram_username
              ? `@${attendeeDetails.telegram_username}`
              : t`No Telegram alias`}
          </a>
        </div>
      </div>
    </>
  ) : (
    <div className="text-base-content/75 flex flex-row items-center gap-2 text-base">
      <div className="flex h-fit w-6">
        <span className="icon-[material-symbols--person-outline-rounded] text-xl" />
      </div>
      <div className="flex w-full flex-row gap-2 wrap-anywhere whitespace-pre-wrap">
        <a
          className="text-base hover:underline"
          href={`mailto:${attendee.email}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          {attendee.email}
        </a>
        {attendee.status && attendee.status !== BookingStatus.Unknown && (
          <StatusBadge status={attendee.status} />
        )}
      </div>
    </div>
  );
}

export function BookingModal({
  newSlot,
  detailsBooking,
  open,
  onOpenChange,
  onBookingCreated,
  roomOptions,
  selectedRoomId,
  onSelectedRoomIdChange,
  fixedSchedule = false,
  initialTitle,
  onNewBookingSubmit,
  isNewBookingSubmitting = false,
  newBookingSubmitError,
}: {
  newSlot?: NewBookingSlot;
  detailsBooking?: Booking;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onBookingCreated?: (data: Booking) => void;
  roomOptions?: roomBookingTypes.SchemaRoom[];
  selectedRoomId?: string | null;
  onSelectedRoomIdChange?: (roomId: string) => void;
  fixedSchedule?: boolean;
  initialTitle?: string;
  onNewBookingSubmit?: (title: string) => void;
  isNewBookingSubmitting?: boolean;
  newBookingSubmitError?: unknown;
}) {
  const { i18n, t } = useLingui();
  const queryClient = useQueryClient();
  const { me } = useMe();

  const { data: rooms } = $roomBooking.useQuery("get", "/rooms/", {
    params: { query: { include_red: true } },
  });

  const { data: fullBookingDetails } = $roomBooking.useQuery(
    "get",
    "/bookings/by-entry-id/{outlook_entry_id}",
    {
      params: {
        path: { outlook_entry_id: detailsBooking?.outlook_entry_id ?? "" },
        query: { room_id: detailsBooking?.room_id ?? "" },
      },
    },
    {
      enabled: !!detailsBooking?.outlook_entry_id,
    },
  );

  const {
    mutate: mutateCreateBooking,
    isPending: isBookingCreationPending,
    error: creationError,
    reset: resetCreateBooking,
  } = $roomBooking.useMutation("post", "/bookings/");

  const {
    mutate: mutateUpdateBooking,
    isPending: isBookingUpdatePending,
    error: updateError,
    reset: resetUpdateBooking,
  } = $roomBooking.useMutation("patch", "/bookings/{outlook_booking_id}");

  const {
    mutate: mutateDeleteBooking,
    isPending: isBookingDeletionPending,
    error: deletionError,
    reset: resetDeleteBooking,
  } = $roomBooking.useMutation("delete", "/bookings/{outlook_booking_id}");

  const titleInputRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState("");

  const alreadyStarted = useMemo(() => {
    return (
      detailsBooking &&
      detailsBooking.startsAt &&
      detailsBooking.startsAt < new Date()
    );
  }, [detailsBooking]);

  const canFinish = useMemo(() => {
    return (
      alreadyStarted &&
      detailsBooking &&
      detailsBooking.endsAt.getTime() > new Date().getTime() + 6 * T.Min
    );
  }, [alreadyStarted, detailsBooking]);

  useEffect(() => {
    if (newSlot) {
      setTitle(initialTitle ?? "");
      resetCreateBooking();
    } else if (detailsBooking) {
      setTitle(sanitizeBookingTitle(detailsBooking.title));
    }
  }, [newSlot, detailsBooking, initialTitle, resetCreateBooking]);

  const [isEditing, setIsEditing] = useState<boolean>(false);

  const [start, setStart] = useState<Date | undefined>(
    newSlot?.start || detailsBooking?.startsAt,
  );
  const [end, setEnd] = useState<Date | undefined>(
    newSlot?.end || detailsBooking?.endsAt,
  );

  useEffect(() => {
    if (detailsBooking && isEditing) return;
    setStart(newSlot?.start || detailsBooking?.startsAt);
    setEnd(newSlot?.end || detailsBooking?.endsAt);
  }, [newSlot, detailsBooking, isEditing]);

  const deleteBooking = useCallback(() => {
    if (!detailsBooking) return;

    mutateDeleteBooking(
      {
        params: {
          path: { outlook_booking_id: detailsBooking.outlook_booking_id ?? "" },
        },
      },
      {
        onSuccess: () => {
          resetDeleteBooking();
          onOpenChange(false);
          queryClient.invalidateQueries({
            queryKey: $roomBooking.queryOptions("get", "/bookings/my").queryKey,
          });
          queryClient.invalidateQueries({
            queryKey: ["roomBooking", "get", "/bookings/"],
          });
          queryClient.invalidateQueries({
            queryKey: ["roomBooking", "get", "/room/{id}/bookings"],
          });
        },
      },
    );
  }, [
    detailsBooking,
    mutateDeleteBooking,
    onOpenChange,
    queryClient,
    resetDeleteBooking,
  ]);

  const getRoomById = (roomId: string | undefined) => {
    return roomId ? rooms?.find((room) => room.id === roomId) : undefined;
  };

  const selectableRoom =
    roomOptions?.find((room) => room.id === selectedRoomId) ??
    roomOptions?.[0] ??
    null;

  const activeNewBookingRoom = selectableRoom ?? newSlot?.room;
  const isNewBookingPending = onNewBookingSubmit
    ? isNewBookingSubmitting
    : isBookingCreationPending;

  const submitBooking = useCallback(() => {
    if (!newSlot || !activeNewBookingRoom || isNewBookingPending) return;
    if (!title.trim()) {
      titleInputRef.current?.focus();
      return;
    }

    if (onNewBookingSubmit) {
      onNewBookingSubmit(title.trim());
      return;
    }

    mutateCreateBooking(
      {
        body: {
          room_id: activeNewBookingRoom.id,
          title: title.trim(),
          start: (start ?? newSlot.start).toISOString(),
          end: (end ?? newSlot.end).toISOString(),
          participant_emails: [],
        },
      },
      {
        onSuccess: (data: roomBookingTypes.SchemaBooking) => {
          queryClient.invalidateQueries({
            queryKey: $roomBooking.queryOptions("get", "/bookings/my").queryKey,
          });
          queryClient.invalidateQueries({
            queryKey: ["roomBooking", "get", "/bookings/"],
          });
          queryClient.invalidateQueries({
            queryKey: ["roomBooking", "get", "/room/{id}/bookings"],
          });

          setTitle("");
          resetCreateBooking();
          onBookingCreated?.(schemaToBooking(data));
        },
      },
    );
  }, [
    newSlot,
    activeNewBookingRoom,
    isNewBookingPending,
    title,
    onNewBookingSubmit,
    mutateCreateBooking,
    resetCreateBooking,
    queryClient,
    onBookingCreated,
    start,
    end,
  ]);

  const updateBooking = useCallback(() => {
    if (!detailsBooking) return;

    mutateUpdateBooking(
      {
        params: {
          path: { outlook_booking_id: detailsBooking.outlook_booking_id ?? "" },
        },
        body: {
          title: title.trim(),
          start: (start ?? detailsBooking.startsAt).toISOString(),
          end: (end ?? detailsBooking.endsAt).toISOString(),
        },
      },
      {
        onSuccess: (data) => {
          queryClient.invalidateQueries({
            queryKey: $roomBooking.queryOptions("get", "/bookings/my").queryKey,
          });
          queryClient.invalidateQueries({
            queryKey: ["roomBooking", "get", "/bookings/"],
          });
          queryClient.invalidateQueries({
            queryKey: ["roomBooking", "get", "/room/{id}/bookings"],
          });

          resetUpdateBooking();
          setIsEditing(false);
          onBookingCreated?.(
            schemaToBooking(data as roomBookingTypes.SchemaBooking),
          );
        },
      },
    );
  }, [
    detailsBooking,
    title,
    mutateUpdateBooking,
    start,
    end,
    queryClient,
    resetUpdateBooking,
    onBookingCreated,
  ]);

  const finishBooking = useCallback(() => {
    if (!detailsBooking) return;
    const endTimestamp =
      Math.floor((new Date().getTime() + T.Min * 5) / 1000) * 1000;
    mutateUpdateBooking(
      {
        params: {
          path: { outlook_booking_id: detailsBooking.outlook_booking_id ?? "" },
        },
        body: {
          title: null, // No changes
          start: null, // No changes
          end: new Date(endTimestamp).toISOString(),
        },
      },
      {
        onSuccess: (data) => {
          queryClient.invalidateQueries({
            queryKey: $roomBooking.queryOptions("get", "/bookings/my").queryKey,
          });
          queryClient.invalidateQueries({
            queryKey: ["roomBooking", "get", "/bookings/"],
          });
          queryClient.invalidateQueries({
            queryKey: ["roomBooking", "get", "/room/{id}/bookings"],
          });

          resetUpdateBooking();
          setIsEditing(false);
          onBookingCreated?.(
            schemaToBooking(data as roomBookingTypes.SchemaBooking),
          );
        },
      },
    );
  }, [
    detailsBooking,
    mutateUpdateBooking,
    queryClient,
    resetUpdateBooking,
    onBookingCreated,
  ]);

  const room = activeNewBookingRoom ?? getRoomById(detailsBooking?.room_id);
  const roomDetails = getRoomById(room?.id);
  const roomTitle = roomDetails
    ? getRoomTitle(roomDetails, i18n.locale)
    : room?.title;

  const { data: canBookData, isPending: canBookPending } =
    $roomBooking.useQuery(
      "get",
      "/room/{id}/can-book",
      {
        params: {
          path: { id: room?.id ?? "" },
          query: {
            start: (start ?? newSlot?.start)?.toISOString() ?? "",
            end: (end ?? newSlot?.end)?.toISOString() ?? "",
          },
        },
      },
      {
        enabled: (!!newSlot || isEditing) && !!room && !!start && !!end,
      },
    );

  const outlookBookingId = detailsBooking?.outlook_booking_id;
  const attendees = fullBookingDetails?.attendees ?? detailsBooking?.attendees;
  const isAttending = attendees?.some(
    (attendee) => attendee.email === me?.innopolis_info?.email,
  );
  const outlookBookingRooms = attendees
    ?.map((attendee) => {
      return {
        room: getRoomById(attendee.assosiated_room_id ?? undefined),
        attendee: attendee,
      };
    })
    .filter((room) => room.room !== undefined);
  const outlookBookingAttendees = attendees?.filter(
    (attendee) => attendee.assosiated_room_id === null,
  );

  const BookingRooms = outlookBookingRooms ? (
    outlookBookingRooms.map((room) => (
      <div className="text-base-content/75 flex flex-row items-center gap-2 text-base">
        <div className="flex h-fit w-6">
          <span className="icon-[material-symbols--location-on-outline] text-xl" />
        </div>
        <div
          className="flex flex-row items-center gap-2"
          key={room.attendee.email}
        >
          <Link
            to="/room-booking/rooms/$room"
            params={{ room: room.room?.id ?? "" }}
            className="flex items-center py-1 wrap-anywhere whitespace-pre-wrap hover:underline"
          >
            {room.room && getRoomTitle(room.room, i18n.locale)}
          </Link>
          {outlookBookingId && (
            <StatusBadge
              status={room.attendee.status ?? BookingStatus.Unknown}
            />
          )}
        </div>
      </div>
    ))
  ) : roomOptions && roomOptions.length > 0 && newSlot ? (
    <div className="text-base-content/75 flex flex-row items-start gap-2 text-base">
      <div className="mt-2 flex h-fit w-6">
        <span className="icon-[material-symbols--location-on-outline] text-xl" />
      </div>
      <select
        className="select select-bordered bg-base-100 w-full text-base"
        value={selectedRoomId ?? roomOptions[0]?.id ?? ""}
        onChange={(event) => onSelectedRoomIdChange?.(event.target.value)}
      >
        {roomOptions.map((option) => (
          <option key={option.id} value={option.id}>
            {getRoomTitle(option, i18n.locale)}
            {option.capacity ? capacityOptionSuffix(option.capacity) : ""}
          </option>
        ))}
      </select>
    </div>
  ) : room ? (
    <div className="text-base-content/75 flex flex-row items-start gap-2 text-base">
      <div className="mt-1.5 flex h-fit w-6">
        <span className="icon-[material-symbols--location-on-outline] text-xl" />
      </div>
      <Link
        to="/room-booking/rooms/$room"
        params={{ room: room?.id }}
        className="flex w-full items-center py-1 wrap-anywhere whitespace-pre-wrap hover:underline"
      >
        {roomTitle}
      </Link>
    </div>
  ) : undefined;

  const timezoneOffset = new Date().getTimezoneOffset();
  const toLocalTimeString = (date: Date) => {
    const localDate = new Date(date.getTime() - timezoneOffset * T.Min);
    const localDateString = localDate.toISOString().replace("Z", "");
    return localDateString;
  };
  const fromLocalTimeString = (localDateString: string) => {
    const date = new Date(
      new Date(localDateString + "Z").getTime() + timezoneOffset * T.Min,
    );
    return date;
  };
  const formatBookingDate = (date: Date) =>
    date.toLocaleDateString(i18n.locale, {
      day: "2-digit",
      month: "long",
      weekday: "long",
    });
  // Show end date only if start and end dates differ
  const showEndDate =
    start &&
    end &&
    (start.getMonth() !== end.getMonth() || start.getDate() !== end.getDate());

  const BookingDateTime = fixedSchedule ? null : (
    <div className="my-1">
      <label htmlFor="start" className="text-base-content/75 text-base">
        <Trans>Start</Trans>
      </label>
      <input
        id="start"
        type="datetime-local"
        name="party-date"
        value={start ? toLocalTimeString(start) : ""}
        onChange={(e) =>
          e.target.value && setStart(fromLocalTimeString(e.target.value))
        }
        className="bg-base-300 focus:ring-primary mb-2 w-full grow appearance-none rounded-xl px-4 py-2 text-base outline-hidden focus:ring-2"
      />
      <label htmlFor="end" className="text-base-content/75 text-base">
        <Trans>End</Trans>
      </label>
      <input
        id="end"
        type="datetime-local"
        name="party-date"
        value={end ? toLocalTimeString(end) : ""}
        onChange={(e) =>
          e.target.value && setEnd(fromLocalTimeString(e.target.value))
        }
        className="bg-base-300 focus:ring-primary mb-2 w-full grow appearance-none rounded-xl px-4 py-2 text-base outline-hidden focus:ring-2"
      />
    </div>
  );

  const NoRoomsWarning =
    newSlot && roomOptions && roomOptions.length === 0 ? (
      <div className="alert alert-warning px-4 py-2 text-base">
        <span>
          <Trans>No rooms are free for the selected time.</Trans>
        </span>
      </div>
    ) : null;

  const BookingDate = (
    <div className="text-base-content/75 flex flex-row items-center gap-2 text-base">
      <div className="flex h-fit w-6">
        <span className="icon-[material-symbols--today-outline] text-xl" />
      </div>
      <p className="flex w-full items-center py-1 wrap-anywhere whitespace-pre-wrap">
        {start && formatBookingDate(start)}
        {showEndDate && ` – ${formatBookingDate(end)}`}
      </p>
    </div>
  );

  const BookingTime = (
    <div className="text-base-content/75 flex flex-row items-center gap-2 text-base">
      <div className="flex h-fit w-6">
        <span className="icon-[material-symbols--schedule-outline] text-xl" />
      </div>
      {start && end && (
        <p className="flex w-full items-center py-1 wrap-anywhere whitespace-pre-wrap">
          {`${clockTime(start)} – ${clockTime(end)} (${formatBookingDuration(msBetween(start, end))})`}
        </p>
      )}
    </div>
  );

  const Attendees = attendees
    ? outlookBookingAttendees?.map((attendee) => (
        <Attendee
          attendee={attendee}
          bookingId={outlookBookingId ?? detailsBooking?.id ?? "meow"}
          key={attendee.email}
        />
      ))
    : undefined;

  const NewBookingWarning = canBookPending ? (
    <div className="alert alert-info alert-soft px-4 py-2 text-base">
      <span>
        <Trans>Checking rules...</Trans>
      </span>
    </div>
  ) : !canBookData ? null : canBookData.can_book ? (
    <></>
  ) : (
    <div className="alert alert-warning px-4 py-2 text-base">
      <span>{canBookData.reason_why_cannot}</span>
    </div>
  );

  const activeCreationError = onNewBookingSubmit
    ? newBookingSubmitError
    : creationError;
  const errorText =
    newSlot && activeCreationError
      ? formatApiErrorMessage(activeCreationError)
      : null;
  const NewBookingError = errorText && (
    <div className="alert alert-error text-base">
      <span>{errorText}</span>
    </div>
  );

  const UpdateBookingError = updateError && (
    <div className="alert alert-error text-base">
      <span>{formatApiErrorMessage(updateError)}</span>
    </div>
  );

  const DeleteBookingError = deletionError && (
    <div className="alert alert-error text-base">
      <span>{formatApiErrorMessage(deletionError)}</span>
    </div>
  );

  const NewBookingButtons = isNewBookingPending ? (
    <>
      <p className="text-base-content/75 text-lg">
        <Trans>Creating new booking...</Trans>
      </p>
      <div className="flex items-center justify-center">
        <div className="bg-base-100 h-4 w-full overflow-hidden rounded-xl">
          <div className="animate-booking-fake-progress bg-primary h-full"></div>
        </div>
      </div>
    </>
  ) : (
    <div className="flex flex-row gap-2">
      <button
        type="button"
        className="btn grow"
        onClick={() => onOpenChange(false)}
      >
        <Trans>Cancel</Trans>
      </button>
      <button
        type="submit"
        className="btn btn-primary grow"
        disabled={
          isNewBookingPending ||
          !activeNewBookingRoom ||
          (roomOptions !== undefined && roomOptions.length === 0)
        }
      >
        <Trans>Confirm</Trans>
      </button>
    </div>
  );

  const MyBookingButtons = isBookingUpdatePending ? (
    <>
      <p className="text-base-content/75 text-lg">
        <Trans>Updating booking...</Trans>
      </p>
      <div className="flex items-center justify-center">
        <div className="bg-base-100 h-4 w-full overflow-hidden rounded-xl">
          <div className="animate-booking-fake-progress bg-primary h-full"></div>
        </div>
      </div>
    </>
  ) : isEditing ? (
    <div className="flex flex-row gap-2">
      <button
        type="button"
        className="btn grow"
        onClick={() => setIsEditing(false)}
      >
        <Trans>Cancel</Trans>
      </button>
      <button
        type="submit"
        className="btn btn-primary grow"
        disabled={isBookingUpdatePending}
      >
        <Trans>Confirm</Trans>
      </button>
    </div>
  ) : isBookingDeletionPending ? (
    <>
      <p className="text-base-content/75 text-lg">
        <Trans>Deleting booking...</Trans>
      </p>
      <div className="flex items-center justify-center">
        <div className="bg-base-100 h-4 w-full overflow-hidden rounded-xl">
          <div className="animate-booking-fake-progress-fast bg-primary h-full"></div>
        </div>
      </div>
    </>
  ) : isBookingUpdatePending ? (
    <>
      <p className="text-base-content/75 text-lg">
        <Trans>Stopping booking...</Trans>
      </p>
      <div className="flex items-center justify-center">
        <div className="bg-base-100 h-4 w-full overflow-hidden rounded-xl">
          <div className="animate-booking-fake-progress-fast bg-primary h-full"></div>
        </div>
      </div>
    </>
  ) : !alreadyStarted ? (
    <div className="flex flex-row gap-2">
      <button
        type="button"
        className="btn btn-error grow"
        onClick={(event) => {
          event.preventDefault();
          deleteBooking();
        }}
      >
        <Trans>Delete</Trans>
      </button>
      <button
        type="button"
        className="btn btn-primary grow"
        onClick={(event) => {
          event.preventDefault();
          setIsEditing(true);
        }}
      >
        <Trans>Edit</Trans>
      </button>
    </div>
  ) : canFinish ? (
    <div className="flex flex-row">
      <button
        type="button"
        className="btn btn-warning grow"
        onClick={() => finishBooking()}
      >
        <Trans>Finish now</Trans>
      </button>
    </div>
  ) : (
    <></>
  );

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={newSlot ? t`New booking` : t`Booking details`}
      containerClassName="p-4"
    >
      {newSlot ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitBooking();
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              submitBooking();
            }
          }}
        >
          <div className="flex flex-col gap-2">
            <input
              ref={titleInputRef}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t`Enter title...`}
              className="bg-base-300 focus:ring-primary w-full grow rounded-xl px-4 py-2 text-base outline-hidden focus:ring-2"
            />

            {BookingRooms}
            {BookingDate}
            {BookingTime}
            {BookingDateTime}
            {attendees && Attendees}

            {NoRoomsWarning}
            {NewBookingWarning}
            {NewBookingError}

            {NewBookingButtons}
          </div>
        </form>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateBooking();
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              updateBooking();
            }
          }}
        >
          <div className="flex flex-col gap-2">
            <div className="text-base-content/75 flex flex-row gap-2">
              {isEditing ? (
                <input
                  ref={titleInputRef}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t`Enter title...`}
                  className="bg-base-300 focus:ring-primary w-full grow rounded-xl px-4 py-2 text-base outline-hidden focus:ring-2"
                />
              ) : (
                <p className="text-base-content/75 flex flex-row gap-2 text-lg text-wrap">
                  {sanitizeBookingTitle(detailsBooking?.title)}
                </p>
              )}
            </div>

            {BookingRooms}
            {BookingDate}
            {BookingTime}
            {attendees && Attendees}
            {isEditing && BookingDateTime}
            {isEditing && NewBookingWarning}
            {UpdateBookingError}
            {DeleteBookingError}

            <div className="mt-2">
              {outlookBookingId && isAttending && MyBookingButtons}
            </div>
          </div>
        </form>
      )}
    </Modal>
  );
}
