import { TermStatus } from "@/api/schedule-assistant/types.ts";

export type PreferencesLocale = "ru" | "en";

export const PREFERENCES_LOCALE_STORAGE_KEY =
  "schedule-assistant:preferences-locale";

export function readStoredPreferencesLocale(): PreferencesLocale {
  if (typeof window === "undefined") return "ru";
  const stored = window.localStorage.getItem(PREFERENCES_LOCALE_STORAGE_KEY);
  if (stored === "en" || stored === "ru") return stored;
  return navigator.language.toLowerCase().startsWith("en") ? "en" : "ru";
}

export function storePreferencesLocale(locale: PreferencesLocale) {
  window.localStorage.setItem(PREFERENCES_LOCALE_STORAGE_KEY, locale);
}

type PreferencesCopy = {
  title: string;
  instruction: string;
  save: string;
  preferred: string;
  discouraged: string;
  banned: string;
  hintTouch: string;
  hintDesktop: string;
  termNotFound: string;
  openCurrentTerm: string;
  noTerms: string;
  termStatus: Record<TermStatus, string>;
};

export const PREFERENCES_COPY: Record<PreferencesLocale, PreferencesCopy> = {
  ru: {
    title: "Предпочтения по времени",
    instruction: "Нажмите уровень и нажмите на ячейки слотов в таблице.",
    save: "Сохранить",
    preferred: "Предпочтительно",
    discouraged: "Нежелательно",
    banned: "Запрещено",
    hintTouch:
      "Удерживайте и ведите пальцем, чтобы закрасить. Повторное нажатие тем же уровнем — сбросить.",
    hintDesktop: "ЛКМ — закрасить выбранным значением. ПКМ — сбросить ячейку.",
    termNotFound: "Семестр из ссылки не найден.",
    openCurrentTerm: "Открыть текущий семестр",
    noTerms: "Пока нет опубликованных семестров.",
    termStatus: {
      [TermStatus.hidden]: "скрыт",
      [TermStatus.preliminary]: "предварительный",
      [TermStatus.published]: "опубликован",
    },
  },
  en: {
    title: "Time preferences",
    instruction: "Select a level and tap the time slots in the table.",
    save: "Save",
    preferred: "Preferred",
    discouraged: "Discouraged",
    banned: "Forbidden",
    hintTouch:
      "Hold and drag to paint. Tap again with the same level to clear.",
    hintDesktop: "LMB — paint with the selected level. RMB — clear the cell.",
    termNotFound: "The term from the link was not found.",
    openCurrentTerm: "Open the current term",
    noTerms: "No published terms yet.",
    termStatus: {
      [TermStatus.hidden]: "hidden",
      [TermStatus.preliminary]: "preliminary",
      [TermStatus.published]: "published",
    },
  },
};
