/** A recurring or single event of an .ics calendar. Times are in Moscow time. */
export type IcsEvent = {
  uid: string;
  summary: string;
  /** "2026-10-12T09:00" */
  start: string;
  end: string;
  location?: string;
  description?: string;
  /** Repeats weekly until this date ("2026-12-20"). */
  weeklyUntil?: string;
};

/** "2026-10-12T09:00" -> "20261012T090000" */
function toIcsLocal(localMoscow: string) {
  return `${localMoscow.replace(/[-:]/g, "")}00`;
}

const moscowTimezone = [
  "BEGIN:VTIMEZONE",
  "TZID:Europe/Moscow",
  "BEGIN:STANDARD",
  "DTSTART:19700101T000000",
  "TZOFFSETFROM:+0300",
  "TZOFFSETTO:+0300",
  "TZNAME:MSK",
  "END:STANDARD",
  "END:VTIMEZONE",
];

function escapeText(value: string) {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

export function buildIcs(name: string, events: IcsEvent[]) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//InNoHassle//Visual tests//EN",
    `X-WR-CALNAME:${escapeText(name)}`,
    ...moscowTimezone,
  ];
  for (const event of events) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${event.uid}`,
      "DTSTAMP:20260901T000000Z",
      `DTSTART;TZID=Europe/Moscow:${toIcsLocal(event.start)}`,
      `DTEND;TZID=Europe/Moscow:${toIcsLocal(event.end)}`,
      `SUMMARY:${escapeText(event.summary)}`,
    );
    if (event.location) lines.push(`LOCATION:${escapeText(event.location)}`);
    if (event.description) {
      lines.push(`DESCRIPTION:${escapeText(event.description)}`);
    }
    if (event.weeklyUntil) {
      const until = new Date(`${event.weeklyUntil}T23:59:00+03:00`)
        .toISOString()
        .replace(/[-:]/g, "")
        .replace(/\.\d{3}/, "");
      lines.push(`RRULE:FREQ=WEEKLY;UNTIL=${until}`);
    }
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

const SEMESTER_END = "2026-12-20";

/** Weekly classes of a study group (the week of 2026-08-31 is the first one). */
export function groupClasses(alias: string): IcsEvent[] {
  const lesson = (
    id: string,
    summary: string,
    day: string,
    from: string,
    to: string,
    location: string,
  ): IcsEvent => ({
    uid: `${alias}-${id}@innohassle`,
    summary,
    start: `${day}T${from}`,
    end: `${day}T${to}`,
    location,
    weeklyUntil: SEMESTER_END,
  });
  return [
    lesson(
      "os-lec",
      "Operating Systems (lec)",
      "2026-08-31",
      "09:00",
      "10:30",
      "105",
    ),
    lesson(
      "os-lab",
      "Operating Systems (lab)",
      "2026-08-31",
      "10:40",
      "12:10",
      "312",
    ),
    lesson(
      "ps-lec",
      "Probability and Statistics (lec)",
      "2026-09-01",
      "09:00",
      "10:30",
      "108",
    ),
    lesson(
      "sp-tut",
      "Software Project (tut)",
      "2026-09-01",
      "12:40",
      "14:10",
      "301",
    ),
    lesson(
      "de-lec",
      "Differential Equations (lec)",
      "2026-09-02",
      "10:40",
      "12:10",
      "106",
    ),
    lesson("eng", "Английский язык", "2026-09-02", "14:20", "15:50", "320"),
    lesson(
      "net-lec",
      "Computer Networks (lec)",
      "2026-09-03",
      "09:00",
      "10:30",
      "105",
    ),
    lesson(
      "net-lab",
      "Computer Networks (lab)",
      "2026-09-04",
      "10:40",
      "12:10",
      "314",
    ),
  ];
}

export const musicRoomEvents: IcsEvent[] = [
  {
    uid: "music-1@innohassle",
    summary: "Music room: Ivan Petrov",
    start: "2026-10-14T18:00",
    end: "2026-10-14T19:30",
    location: "Music room",
  },
  {
    uid: "music-2@innohassle",
    summary: "Music room: Alina Gareeva",
    start: "2026-10-15T20:00",
    end: "2026-10-15T21:00",
    location: "Music room",
  },
];

export const sportEvents: IcsEvent[] = [
  {
    uid: "sport-football@innohassle",
    summary: "Football",
    start: "2026-10-15T19:00",
    end: "2026-10-15T20:30",
    location: "Sport complex, field",
  },
];

export const eventsCalendar: IcsEvent[] = [
  {
    uid: "event-hackathon@innohassle",
    summary: "Autumn Hackathon 2026",
    start: "2026-10-16T18:00",
    end: "2026-10-16T22:00",
    location: "Atrium",
  },
  {
    uid: "event-board-games@innohassle",
    summary: "Board games night",
    start: "2026-10-13T19:00",
    end: "2026-10-13T22:00",
    location: "Room 313",
  },
];

export const roomBookingEvents: IcsEvent[] = [
  {
    uid: "booking-team@innohassle",
    summary: "Team meeting",
    start: "2026-10-13T16:00",
    end: "2026-10-13T17:00",
    location: "303",
  },
];

export const moodleEvents: IcsEvent[] = [
  {
    uid: "moodle-os-hw@innohassle",
    summary: "OS: Homework 4 is due",
    start: "2026-10-16T23:59",
    end: "2026-10-16T23:59",
  },
];
