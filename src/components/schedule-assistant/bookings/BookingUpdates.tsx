import type { SchemaBookingUpdate } from "@/api/schedule-assistant/types.ts";
import { Modal } from "@/components/common/Modal.tsx";
import { useState } from "react";

function BookingUpdateDetails({ update }: { update: SchemaBookingUpdate }) {
  return (
    <div className="min-w-0 text-sm wrap-anywhere">
      <p>{update.title}</p>
      <dl className="text-base-content/60 grid grid-cols-[auto_1fr] gap-x-2 text-xs">
        <dt>Было</dt>
        <dd>{update.before}</dd>
        <dt>Станет</dt>
        <dd>{update.after}</dd>
      </dl>
    </div>
  );
}

export function BookingUpdates({
  updates,
  disabled,
  applying,
  onApply,
}: {
  updates: SchemaBookingUpdate[];
  disabled: boolean;
  applying: boolean;
  onApply: (ids: string[]) => void;
}) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [confirmOpen, setConfirmOpen] = useState(false);
  const selected = updates.filter((item) => selectedIds.has(item.update_id));

  function handleToggle(updateId: string, checked: boolean) {
    setSelectedIds((previous) => {
      const next = new Set(previous);
      if (checked) next.add(updateId);
      else next.delete(updateId);
      return next;
    });
  }

  function handleApply() {
    if (disabled || selected.length === 0) return;
    onApply(selected.map((item) => item.update_id));
    setConfirmOpen(false);
  }

  if (updates.length === 0) return null;

  return (
    <section className="border-base-300 bg-base-100 rounded-box border px-3 py-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-sm font-medium">
          Брони не совпадают с расписанием ({updates.length})
        </h2>
        <div className="ml-auto flex flex-wrap gap-2">
          {selected.length < updates.length ? (
            <button
              type="button"
              className="btn btn-ghost btn-xs"
              disabled={disabled}
              onClick={() =>
                setSelectedIds(new Set(updates.map((item) => item.update_id)))
              }
            >
              Выбрать все
            </button>
          ) : null}
          {selected.length > 0 ? (
            <button
              type="button"
              className="btn btn-primary btn-xs"
              disabled={disabled}
              onClick={() => setConfirmOpen(true)}
            >
              {applying ? (
                <span className="loading loading-spinner loading-xs" />
              ) : null}
              Изменить ({selected.length})
            </button>
          ) : null}
        </div>
      </div>
      <ul className="divide-base-300/60 max-h-80 divide-y overflow-auto">
        {updates.map((update) => (
          <li key={update.update_id}>
            <label className="flex cursor-pointer items-start gap-1.5 py-1.5 has-disabled:cursor-default">
              <input
                type="checkbox"
                className="checkbox checkbox-xs mt-1 shrink-0"
                checked={selectedIds.has(update.update_id)}
                disabled={disabled}
                onChange={(event) =>
                  handleToggle(update.update_id, event.currentTarget.checked)
                }
              />
              <BookingUpdateDetails update={update} />
            </label>
          </li>
        ))}
      </ul>
      <Modal
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Изменить брони?"
      >
        <p className="text-base-content/80 text-sm">
          Будет изменено броней: {selected.length}. Новой аудитории может
          понадобиться одобрение.
        </p>
        <p className="text-base-content/80 mt-2 text-sm">
          Добавленные участники получат приглашения, удалённые — отмены. Если
          меняется только список приглашённых, остальные участники не получат
          повторных уведомлений.
        </p>
        <ul className="divide-base-300/60 mt-2 max-h-64 divide-y overflow-auto">
          {selected.map((update) => (
            <li key={update.update_id} className="py-2">
              <BookingUpdateDetails update={update} />
            </li>
          ))}
        </ul>
        <div className="mt-3 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => setConfirmOpen(false)}
          >
            Отмена
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleApply}
            disabled={disabled || selected.length === 0}
          >
            Изменить
          </button>
        </div>
      </Modal>
    </section>
  );
}
