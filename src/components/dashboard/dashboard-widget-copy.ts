const russianDayPlural = new Intl.PluralRules("ru");

const english = {
  today: (date: string) => `Today, ${date}`,
  tomorrow: (date: string) => `Tomorrow, ${date}`,
  calendarLoadError: "Could not load calendar events.",
  noCalendarEvents: (days: number) =>
    `No upcoming events in the next ${days} days.`,
  bookingLoadError: "Could not load your room bookings.",
  roomNamesLoadError: "Could not load room names.",
  noBookings: "No upcoming room bookings.",
  goToRoomBooking: "Go to room booking",
  sports: "Sports",
  daysLeft: (days: number) => (days === 1 ? "1 day left" : `${days} days left`),
  sportHours: (earned: number, required: number, debt: number) =>
    debt > 0
      ? `${earned} / ${required} + ${debt} (debt) hours`
      : `${earned} / ${required} hours`,
  sportLoadError: "Some sport data could not be loaded.",
  noSportCheckIns: "No upcoming sport check-ins.",
  goToSports: "Go to Sports",
};

const russian: typeof english = {
  today: (date) => `Сегодня, ${date}`,
  tomorrow: (date) => `Завтра, ${date}`,
  calendarLoadError: "Не удалось загрузить события календаря.",
  noCalendarEvents: (days) =>
    `Нет предстоящих событий на ближайшие ${days} дней.`,
  bookingLoadError: "Не удалось загрузить ваши бронирования.",
  roomNamesLoadError: "Не удалось загрузить названия аудиторий.",
  noBookings: "Нет предстоящих бронирований аудиторий.",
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
  sportLoadError: "Не удалось загрузить часть данных о спорте.",
  noSportCheckIns: "Нет предстоящих тренировок, на которые вы записаны.",
  goToSports: "Перейти в раздел спорта",
};

export function getDashboardWidgetCopy(locale: string) {
  return locale === "ru" ? russian : english;
}
