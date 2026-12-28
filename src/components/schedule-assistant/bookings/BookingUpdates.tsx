import type { SchemaBookingUpdate } from "@/api/schedule-assistant/types.ts";
import { Modal } from "@/components/common/Modal.tsx";
import { useState } from "react";
import { TreeRow } from "./BookingTree.tsx";
import { checkState } from "./bookingModel.ts";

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
  kind,
  updates,
  disabled,
  applying,
  onApply,
}: {
  kind: "placement" | "invitations";
  updates: SchemaBookingUpdate[];
  disabled: boolean;
  applying: boolean;
  onApply: (ids: string[]) => void;
}) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [confirmOpen, setConfirmOpen] = useState(false);
  const selected = updates.filter((item) => selectedIds.has(item.update_id));

  function handleToggle(ids: string[], checked: boolean) {
    setSelectedIds((previous) => {
      const next = new Set(previous);
      for (const id of ids) {
        if (checked) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  }

  function handleApply() {
    if (disabled || selected.length === 0) return;
    onApply(selected.map((item) => item.update_id));
    setConfirmOpen(false);
  }

  const invitations = kind === "invitations";
  const action = invitations ? "Отправить приглашения" : "Изменить";
  if (!invitations && updates.length === 0) return null;

  function renderUpdate(update: SchemaBookingUpdate) {
    return (
      <li key={update.update_id}>
        <label className="flex cursor-pointer items-start gap-1.5 py-1.5 has-disabled:cursor-default">
          <input
            type="checkbox"
            className="checkbox checkbox-xs mt-1 shrink-0"
            checked={selectedIds.has(update.update_id)}
            disabled={disabled}
            onChange={(event) =>
              handleToggle([update.update_id], event.currentTarget.checked)
            }
          />
          <BookingUpdateDetails update={update} />
        </label>
      </li>
    );
  }

  return (
    <section className="border-base-300 bg-base-100 rounded-box border px-3 py-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-sm font-medium">
          {invitations ? "Приглашения" : "Брони не совпадают с расписанием"} (
          {updates.length})
        </h2>
        <div className="ml-auto flex flex-wrap gap-2">
          {selected.length > 0 ? (
            <button
              type="button"
              className="btn btn-ghost btn-xs"
              disabled={disabled}
              onClick={() => setSelectedIds(new Set())}
            >
              Сбросить выбор
            </button>
          ) : null}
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
              {action} ({selected.length})
            </button>
          ) : null}
        </div>
      </div>
      {invitations ? (
        <p className="text-base-content/70 mt-1 text-sm">
          {updates.length === 0
            ? "Нет изменений в списках приглашённых для будущих броней."
            : "Выберите брони для обновления участников в Outlook. Добавленные участники получат приглашения, удалённые — отмены."}
        </p>
      ) : null}
      <ul className="divide-base-300/60 max-h-80 divide-y overflow-auto">
        {invitations
          ? Array.from(
              Map.groupBy(updates, (update) => update.title),
              ([title, group]) => {
                if (group.length === 1) return renderUpdate(group[0]);
                const ids = group.map((item) => item.update_id);
                const state = checkState(ids, selectedIds);
                return (
                  <InvitationGroup
                    key={title}
                    title={title}
                    count={ids.length}
                    state={state}
                    disabled={disabled}
                    onToggle={() => handleToggle(ids, state !== "all")}
                  >
                    {group.map(renderUpdate)}
                  </InvitationGroup>
                );
              },
            )
          : updates.map(renderUpdate)}
      </ul>
      <Modal
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={
          invitations ? "Отправить приглашения и отмены?" : "Изменить брони?"
        }
      >
        <p className="text-base-content/80 text-sm">
          Выбрано броней: {selected.length}.{" "}
          {invitations
            ? "Добавленные участники получат приглашения, удалённые — отмены. Остальные участники не получат повторных уведомлений."
            : "Новой аудитории может понадобиться одобрение. Уже приглашённые участники получат обновление встречи."}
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
            {invitations ? "Отправить" : "Изменить"}
          </button>
        </div>
      </Modal>
    </section>
  );
}

function InvitationGroup({
  title,
  count,
  state,
  disabled,
  onToggle,
  children,
}: {
  title: string;
  count: number;
  state: ReturnType<typeof checkState>;
  disabled: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  return (
    <li>
      <TreeRow
        depth={0}
        expanded={expanded}
        hasChildren
        checkState={state}
        checkDisabled={disabled}
        label={`${title} (${count})`}
        onToggleExpanded={() => setExpanded(!expanded)}
        onToggleCheck={onToggle}
      />
      {expanded ? <ul className="pl-7">{children}</ul> : null}
    </li>
  );
}
