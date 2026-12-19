const russianDayPlural = new Intl.PluralRules("ru");

const english = {
  today: (date: string) => `Today, ${date}`,
  tomorrow: (date: string) => `Tomorrow, ${date}`,
  noCalendarEvents: (days: number) =>
    `No upcoming events in the next ${days} days.`,
  noBookings: "No upcoming room bookings.",
  showBookings: "Show room bookings",
  hideBookings: "Hide room bookings",
  goToRoomBooking: "Go to room booking",
  sports: "Sports",
  daysLeft: (days: number) => (days === 1 ? "1 day left" : `${days} days left`),
  sportHours: (earned: number, required: number, debt: number) =>
    debt > 0
      ? `${earned} / ${required} + ${debt} (debt) hours`
      : `${earned} / ${required} hours`,
  noSportClasses: "No upcoming sport classes",
  showSportClasses: "Show sport classes",
  hideSportClasses: "Hide sport classes",
  goToSports: "Go to Sports",
};

const russian: typeof english = {
  today: (date) => `Сегодня, ${date}`,
  tomorrow: (date) => `Завтра, ${date}`,
  noCalendarEvents: (days) =>
    `Нет предстоящих событий на ближайшие ${days} дней.`,
  noBookings: "Нет предстоящих бронирований аудиторий.",
  showBookings: "Показать бронирования аудиторий",
  hideBookings: "Скрыть бронирования аудиторий",
  goToRoomBooking: "Перейти к бронированию",
  sports: "Спорт",
  daysLeft: (days) => {
    const form = russianDayPlural.select(days);
    if (form === "one") return `остался ${days} день`;
    if (form === "many") return `осталось ${days} дней`;
    return `осталось ${days} дня`;
  },
  sportHours: (earned, required, debt) =>
    debt > 0
      ? `${earned} из ${required} ч. + ${debt} ч. долга`
      : `${earned} из ${required} ч.`,
  noSportClasses: "Нет предстоящих спортивных занятий",
  showSportClasses: "Показать спортивные занятия",
  hideSportClasses: "Скрыть спортивные занятия",
  goToSports: "Перейти в раздел спорта",
};

export function getDashboardWidgetCopy(locale: string) {
  return locale === "ru" ? russian : english;
}
