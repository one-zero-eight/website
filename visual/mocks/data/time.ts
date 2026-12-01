/** ISO date-time in Moscow time with the offset, as the APIs return them. */
export function toMoscowIso(date: Date) {
  const moscow = new Date(date.getTime() + 3 * 60 * 60 * 1000);
  return `${moscow.toISOString().slice(0, 19)}+03:00`;
}
