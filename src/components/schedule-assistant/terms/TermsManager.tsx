import { formatApiErrorMessage } from "@/api/helpers/create-query-client";
import { $scheduleAssistant } from "@/api/schedule-assistant";
import {
  TermStatus,
  type SchemaTermSummary,
} from "@/api/schedule-assistant/types.ts";
import { Modal } from "@/components/common/Modal.tsx";
import { useToast } from "@/components/toast";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { CreateTermModal } from "./CreateTermModal.tsx";
import { useTermContext } from "./TermContext.tsx";
import { TERM_STATUS_DESCRIPTIONS, TERM_STATUS_LABELS } from "./terms.ts";

const CREATE_TERM_VALUE = "__create_term__";

/** Compact term management beside the semester settings heading. */
export function TermsManager() {
  const { term, terms, selectTerm } = useTermContext();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const queryClient = useQueryClient();
  const { showError } = useToast();
  const { mutate, isPending } = $scheduleAssistant.useMutation(
    "patch",
    "/terms/{term_id}",
    {
      onSuccess: () =>
        queryClient.invalidateQueries({ queryKey: ["scheduleAssistant"] }),
      onError: (error) =>
        showError(
          "Не удалось изменить видимость",
          formatApiErrorMessage(error),
        ),
    },
  );

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <select
        className="select select-sm w-48 max-w-full"
        title="Выбрать или создать семестр"
        value={term.id}
        onChange={(event) => {
          if (event.target.value === CREATE_TERM_VALUE) {
            setIsCreateOpen(true);
            return;
          }
          selectTerm(event.target.value);
        }}
      >
        {terms.map((candidate) => (
          <option key={candidate.id} value={candidate.id}>
            {candidate.name}
            {candidate.status === TermStatus.published
              ? ""
              : ` · ${TERM_STATUS_LABELS[candidate.status]}`}
          </option>
        ))}
        <option value={CREATE_TERM_VALUE}>+ Новый семестр…</option>
      </select>
      <select
        className="select select-sm w-44"
        value={term.status}
        title={TERM_STATUS_DESCRIPTIONS[term.status]}
        disabled={isPending}
        onChange={(event) =>
          mutate({
            params: { path: { term_id: term.id } },
            body: { status: event.target.value as TermStatus },
          })
        }
      >
        {Object.values(TermStatus).map((status) => (
          <option key={status} value={status}>
            {TERM_STATUS_LABELS[status]}
          </option>
        ))}
      </select>
      {isPending ? (
        <span className="loading loading-spinner loading-sm" />
      ) : null}
      <button
        type="button"
        className="btn btn-ghost btn-sm btn-square text-error"
        title="Удалить семестр"
        onClick={() => setIsDeleteOpen(true)}
      >
        <span className="icon-[mdi--trash-can-outline] text-lg" />
      </button>
      <CreateTermModal
        open={isCreateOpen}
        onOpenChange={setIsCreateOpen}
        terms={terms}
        onCreated={(created) => selectTerm(created.id)}
      />
      <DeleteTermModal
        term={isDeleteOpen ? term : null}
        onOpenChange={setIsDeleteOpen}
        onDeleted={(deleted) => {
          const next = terms.find((candidate) => candidate.id !== deleted.id);
          if (next) selectTerm(next.id);
        }}
      />
    </div>
  );
}

function DeleteTermModal({
  term,
  onOpenChange,
  onDeleted,
}: {
  term: SchemaTermSummary | null;
  onOpenChange: (open: boolean) => void;
  onDeleted: (term: SchemaTermSummary) => void;
}) {
  const queryClient = useQueryClient();
  const { mutate, isPending, error } = $scheduleAssistant.useMutation(
    "delete",
    "/terms/{term_id}",
    {
      onSuccess: (_data, variables) => {
        const deleted = term;
        onOpenChange(false);
        // Leave a deleted open term before its queries refetch and fail.
        if (deleted && deleted.id === variables.params.path.term_id) {
          onDeleted(deleted);
        }
        queryClient.invalidateQueries({ queryKey: ["scheduleAssistant"] });
      },
    },
  );

  return (
    <Modal
      open={term !== null}
      onOpenChange={onOpenChange}
      title="Удалить семестр?"
    >
      {term && (
        <div className="flex flex-col gap-3">
          <p className="text-sm">
            Семестр «{term.name}» удалится вместе со всеми курсами, группами,
            аудиториями, преподавателями, загрузками распределений и ссылками
            для предпочтений. Это нельзя отменить.
          </p>
          {error && (
            <div className="alert alert-error text-sm">
              {formatApiErrorMessage(error)}
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => onOpenChange(false)}
            >
              Отмена
            </button>
            <button
              type="button"
              className="btn btn-error btn-sm"
              disabled={isPending}
              onClick={() => mutate({ params: { path: { term_id: term.id } } })}
            >
              {isPending && (
                <span className="loading loading-spinner loading-sm" />
              )}
              Удалить
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
