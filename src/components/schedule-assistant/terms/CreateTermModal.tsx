import { formatApiErrorMessage } from "@/api/helpers/create-query-client";
import { $scheduleAssistant } from "@/api/schedule-assistant";
import {
  TermStatus,
  type SchemaTermSummary,
} from "@/api/schedule-assistant/types.ts";
import { Modal } from "@/components/common/Modal.tsx";
import { DateInput } from "@/components/schedule-assistant/DateInput.tsx";
import { cn } from "@/lib/ui/cn";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  TERM_ID_PATTERN,
  TERM_STATUS_DESCRIPTIONS,
  TERM_STATUS_LABELS,
} from "./terms.ts";

function termIdFromName(name: string) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function CreateTermModal({
  open,
  onOpenChange,
  terms,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  terms: SchemaTermSummary[];
  onCreated: (term: SchemaTermSummary) => void;
}) {
  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Новый семестр">
      <CreateTermForm
        terms={terms}
        onClose={() => onOpenChange(false)}
        onCreated={onCreated}
      />
    </Modal>
  );
}

function CreateTermForm({
  terms,
  onClose,
  onCreated,
}: {
  terms: SchemaTermSummary[];
  onClose: () => void;
  onCreated: (term: SchemaTermSummary) => void;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [customId, setCustomId] = useState<string | null>(null);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [status, setStatus] = useState<TermStatus>(TermStatus.hidden);
  const [copyFrom, setCopyFrom] = useState(terms[terms.length - 1]?.id ?? "");
  const { mutate, isPending, error } = $scheduleAssistant.useMutation(
    "post",
    "/terms/",
    {
      onSuccess: (created) => {
        queryClient.invalidateQueries({ queryKey: ["scheduleAssistant"] });
        onClose();
        onCreated(created);
      },
    },
  );

  const termId = customId ?? termIdFromName(name);
  const isIdValid = TERM_ID_PATTERN.test(termId);
  const isIdTaken = terms.some((term) => term.id === termId);
  const areDatesValid = !!startDate && !!endDate && startDate <= endDate;
  const canSubmit =
    !!name.trim() && isIdValid && !isIdTaken && areDatesValid && !isPending;

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!canSubmit) return;
    mutate({
      body: {
        id: termId,
        name: name.trim(),
        semester: { start_date: startDate, end_date: endDate },
        status,
        copy_from: copyFrom || null,
      },
    });
  }

  return (
    <form
      className="@container/modal flex flex-col gap-3"
      onSubmit={handleSubmit}
    >
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">Название</span>
        <input
          className="input input-sm w-full"
          placeholder="Spring 2027"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">Идентификатор в ссылках</span>
        <input
          className={cn(
            "input input-sm w-full font-mono",
            termId && (!isIdValid || isIdTaken) && "input-error",
          )}
          placeholder="spring-2027"
          value={termId}
          onChange={(event) => setCustomId(event.target.value)}
        />
        <span className="text-base-content/60 text-xs">
          {isIdTaken
            ? "Семестр с таким идентификатором уже есть."
            : "Латиница в нижнем регистре, цифры и дефисы. Изменить потом нельзя."}
        </span>
      </label>
      <div className="grid grid-cols-1 gap-3 @sm/modal:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium">Начало</span>
          <DateInput
            showWeekday
            value={startDate}
            max={endDate || undefined}
            onChange={setStartDate}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium">Конец</span>
          <DateInput
            showWeekday
            value={endDate}
            min={startDate || undefined}
            onChange={setEndDate}
          />
        </label>
      </div>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">Видимость</span>
        <select
          className="select select-sm w-full"
          value={status}
          onChange={(event) => setStatus(event.target.value as TermStatus)}
        >
          {Object.values(TermStatus).map((value) => (
            <option key={value} value={value}>
              {TERM_STATUS_LABELS[value]} — {TERM_STATUS_DESCRIPTIONS[value]}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">Скопировать из семестра</span>
        <select
          className="select select-sm w-full"
          value={copyFrom}
          onChange={(event) => setCopyFrom(event.target.value)}
        >
          <option value="">Не копировать — пустой семестр</option>
          {terms.map((term) => (
            <option key={term.id} value={term.id}>
              {term.name}
            </option>
          ))}
        </select>
        <span className="text-base-content/60 text-xs">
          Копируются настройки, секции и программы, группы со студентами,
          аудитории, преподаватели и сетки занятий. Периоды и курсы не
          копируются; создаётся основной период с новыми датами.
        </span>
      </label>
      {error && (
        <div className="alert alert-error text-sm">
          {formatApiErrorMessage(error)}
        </div>
      )}
      <div className="mt-1 flex justify-end gap-2">
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={onClose}
        >
          Отмена
        </button>
        <button
          type="submit"
          className="btn btn-primary btn-sm"
          disabled={!canSubmit}
        >
          {isPending && <span className="loading loading-spinner loading-sm" />}
          Создать
        </button>
      </div>
    </form>
  );
}
