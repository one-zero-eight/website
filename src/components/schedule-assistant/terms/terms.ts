import {
  TermStatus,
  type SchemaTermSummary,
} from "@/api/schedule-assistant/types.ts";

export const TERM_STATUS_LABELS: Record<TermStatus, string> = {
  [TermStatus.hidden]: "Скрыт",
  [TermStatus.preliminary]: "Предварительный",
  [TermStatus.published]: "Опубликован",
};

export const TERM_STATUS_DESCRIPTIONS: Record<TermStatus, string> = {
  [TermStatus.hidden]: "Видят только модераторы",
  [TermStatus.preliminary]:
    "Видят все, расписание помечено как предварительное",
  [TermStatus.published]: "Видят все, окончательное расписание",
};

export const TERM_ID_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const REMEMBERED_TERM_STORAGE_KEY = "schedule-assistant-term";

export function readRememberedTermId(): string | null {
  return localStorage.getItem(REMEMBERED_TERM_STORAGE_KEY);
}

export function rememberTermId(termId: string) {
  localStorage.setItem(REMEMBERED_TERM_STORAGE_KEY, termId);
}

/** Local calendar date as YYYY-MM-DD, comparable with API dates as strings. */
export function localIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isTermRunning(term: SchemaTermSummary, today: string) {
  return (
    term.teaching_window.start_date <= today &&
    today <= term.teaching_window.end_date
  );
}

/**
 * Term to open without an explicit choice in the URL:
 * the remembered choice if it is still available, otherwise the latest started running term,
 * else the nearest upcoming term, else the latest term.
 * `terms` are ordered by start date, as the API returns them.
 */
export function pickDefaultTermId(
  terms: SchemaTermSummary[],
  today: string,
  rememberedTermId: string | null,
): string | undefined {
  const remembered = terms.find((term) => term.id === rememberedTermId);
  if (remembered) return remembered.id;
  const running = terms.filter((term) => isTermRunning(term, today));
  if (running.length > 0) return running[running.length - 1].id;
  const upcoming = terms.find(
    (term) => term.teaching_window.start_date > today,
  );
  if (upcoming) return upcoming.id;
  return terms[terms.length - 1]?.id;
}
