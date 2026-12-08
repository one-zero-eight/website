// Chats newer than this many days sit in one «recent» group; older ones are grouped by month
export const RECENT_DAYS = 30;

const DAY_MS = 86_400_000;

// Splits chats (the last updated first) into runs: «recent», then one run per month, keeping the input order
export function groupChatsByDate<T extends { updated_at: string }>(
  chats: T[],
  now: Date,
): { key: string; chats: T[] }[] {
  const groups: { key: string; chats: T[] }[] = [];
  for (const chat of chats) {
    const updated = new Date(chat.updated_at);
    const key =
      now.getTime() - updated.getTime() < RECENT_DAYS * DAY_MS
        ? "recent"
        : `${updated.getFullYear()}-${String(updated.getMonth() + 1).padStart(2, "0")}`;
    const last = groups.at(-1);
    if (last?.key === key) last.chats.push(chat);
    else groups.push({ key, chats: [chat] });
  }
  return groups;
}

// «Ноябрь 2026» / «November 2026» for a "2026-11" key
export function monthLabel(key: string, locale: string): string {
  const [year, month] = key.split("-").map(Number);
  const label = new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
  })
    .formatToParts(new Date(year, month - 1, 1))
    .filter((part) => part.type === "month" || part.type === "year")
    .map((part) => part.value)
    .join(" ");
  return label.charAt(0).toLocaleUpperCase(locale) + label.slice(1);
}
