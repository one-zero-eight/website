import type { ReactNode } from "react";

import type { SchemaReviewSlot } from "@/api/schedule-assistant/types.ts";
import Tooltip from "@/components/common/Tooltip.tsx";
import {
  BOOKING_STATUS_ORDER,
  type BookingReviewItem,
  type BookingSlotStatus,
  countSlotStatuses,
  disabledReasonLabel,
  formatConflictWhen,
  formatReviewSlotLabel,
  slotStatus,
} from "./bookingModel.ts";
import { cn } from "@/lib/ui/cn";

const STATUS_DOT_CLASS: Record<BookingSlotStatus, string> = {
  ready: "bg-success",
  booked: "bg-info",
  update: "bg-primary",
  pending_approval: "border border-info bg-info/25",
  declined: "bg-error",
  conflict: "bg-warning",
  unknown: "border border-warning bg-warning/25",
  disabled: "bg-error/40",
  online: "bg-base-content/25",
};

const STATUS_TITLE: Record<BookingSlotStatus, string> = {
  ready: "Готово к брони",
  booked: "Забронировано и подтверждено",
  update: "Нужно изменить",
  pending_approval: "Ждёт одобрения",
  declined: "Отклонено",
  conflict: "Конфликт",
  unknown: "Нужно проверить",
  disabled: "Нельзя бронировать",
  online: "Онлайн",
};

const LEGEND_STATUS_ORDER: BookingSlotStatus[] = [
  "ready",
  "booked",
  "update",
  "pending_approval",
  "declined",
  "conflict",
  "unknown",
  "disabled",
  "online",
];

const MAX_TOOLTIP_ITEMS = 5;

function SectionLabel({ children }: { children: string }) {
  return (
    <div className="text-base-content/60 text-[11px] font-semibold tracking-wide uppercase">
      {children}
    </div>
  );
}

function TooltipSection({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <SectionLabel>{title}</SectionLabel>
      {children}
    </div>
  );
}

function StatusDot({
  status,
  content,
}: {
  status: BookingSlotStatus;
  content: ReactNode;
}) {
  return (
    <Tooltip content={content}>
      <span
        className={cn(
          "inline-block size-2.5 shrink-0 rounded-full",
          STATUS_DOT_CLASS[status],
        )}
        onClick={(event) => event.stopPropagation()}
      />
    </Tooltip>
  );
}

function conflictHitLabel(hit: SchemaReviewSlot["conflicts"][number]) {
  const room = hit.room_id ? ` · ${hit.room_id}` : "";
  const title = hit.title ? ` · ${hit.title}` : "";
  return `${formatConflictWhen(hit.start, hit.end)}${room}${title}`;
}

function slotConflictLines(slot: SchemaReviewSlot) {
  return slot.conflicts
    .slice(0, MAX_TOOLTIP_ITEMS)
    .map((hit, index) => (
      <li key={`${hit.start}-${hit.room_id}-${index}`}>
        {conflictHitLabel(hit)}
      </li>
    ));
}

function statusDetail(status: BookingSlotStatus, slot: SchemaReviewSlot) {
  switch (status) {
    case "update":
      return "Бронь можно перенести под текущее расписание";
    case "pending_approval":
      return "Бронь ждёт одобрения аудитории";
    case "declined":
      return "Аудитория отклонила бронь";
    case "unknown":
      return "Бронь покрывает не все даты или аудитория ещё не ответила";
    case "disabled":
      return disabledReasonLabel(slot.disabled_reason) || "недоступно";
    case "online":
      return "Занятие онлайн, аудитория не бронируется";
    default:
      return null;
  }
}

function GroupItemLine({
  item,
  showComponent,
}: {
  item: BookingReviewItem;
  showComponent: boolean;
}) {
  const { slot } = item;
  const status = slotStatus(slot);
  const detail = statusDetail(status, slot);
  const remainingConflicts = slot.conflicts.length - MAX_TOOLTIP_ITEMS;

  return (
    <li className="flex flex-col gap-0.5">
      {showComponent ? (
        <div className="font-medium">{item.componentLabel}</div>
      ) : null}
      <div>{formatReviewSlotLabel(slot)}</div>
      {detail ? <div className="text-base-content/80">{detail}</div> : null}
      {status === "conflict" ? (
        slot.conflicts.length > 0 ? (
          <>
            <ul className="text-base-content/80 flex flex-col gap-0.5">
              {slotConflictLines(slot)}
            </ul>
            {remainingConflicts > 0 ? (
              <div className="text-base-content/60">
                и ещё {remainingConflicts}
              </div>
            ) : null}
          </>
        ) : (
          <div className="text-base-content/80">
            пересечение с другим бронированием
          </div>
        )
      ) : null}
    </li>
  );
}

export function BookingSlotStatusMark({ slot }: { slot: SchemaReviewSlot }) {
  const status = slotStatus(slot);
  const detail = statusDetail(status, slot);
  const remaining = slot.conflicts.length - MAX_TOOLTIP_ITEMS;

  return (
    <StatusDot
      status={status}
      content={
        <TooltipSection title={STATUS_TITLE[status]}>
          {detail ? <div className="text-sm">{detail}</div> : null}
          {status === "conflict" && slot.conflicts.length > 0 ? (
            <ul className="flex flex-col gap-1 text-sm">
              {slotConflictLines(slot)}
            </ul>
          ) : null}
          {status === "conflict" && remaining > 0 ? (
            <div className="text-base-content/60 text-sm">
              и ещё {remaining}
            </div>
          ) : null}
        </TooltipSection>
      }
    />
  );
}

export function BookingGroupStatusMarks({
  items,
  showComponent = false,
}: {
  items: BookingReviewItem[];
  showComponent?: boolean;
}) {
  const slots = items.map((item) => item.slot);
  const counts = countSlotStatuses(slots);
  const present = BOOKING_STATUS_ORDER.filter((status) => counts[status] > 0);
  if (present.length === 0) return null;

  return (
    <span
      className="flex shrink-0 items-center gap-1"
      onClick={(event) => event.stopPropagation()}
    >
      {present.map((status) => {
        const count = counts[status];
        const matching = items.filter(
          (item) => slotStatus(item.slot) === status,
        );
        const visible = matching.slice(0, MAX_TOOLTIP_ITEMS);
        const remaining = matching.length - visible.length;
        const showList = status !== "ready" && status !== "online";

        return (
          <StatusDot
            key={status}
            status={status}
            content={
              <div className="flex max-w-xs flex-col gap-2 py-0.5">
                <TooltipSection title={`${STATUS_TITLE[status]}: ${count}`}>
                  {showList ? (
                    <>
                      <ul className="flex flex-col gap-1.5 text-sm">
                        {visible.map((item) => (
                          <GroupItemLine
                            key={item.slot.slot_id}
                            item={item}
                            showComponent={showComponent}
                          />
                        ))}
                      </ul>
                      {remaining > 0 ? (
                        <div className="text-base-content/60 text-sm">
                          и ещё {remaining}
                        </div>
                      ) : null}
                    </>
                  ) : null}
                </TooltipSection>
              </div>
            }
          />
        );
      })}
    </span>
  );
}

export function BookingStatusLegend({
  stats,
  extraCount,
}: {
  stats: Record<BookingSlotStatus, number>;
  extraCount: number;
}) {
  return (
    <div className="text-base-content/70 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
      {LEGEND_STATUS_ORDER.filter((status) => stats[status] > 0).map(
        (status) => (
          <span key={status} className="inline-flex items-center gap-1.5">
            <span
              className={cn(
                "inline-block size-2.5 shrink-0 rounded-full",
                STATUS_DOT_CLASS[status],
              )}
            />
            {STATUS_TITLE[status]}: {stats[status]}
          </span>
        ),
      )}
      {extraCount > 0 ? <span>Лишние: {extraCount}</span> : null}
    </div>
  );
}
