// Based on https://github.com/mifi/ical-expander/tree/v3.2.0

import ICAL from "ical.js";

type ExpansionResults = {
  events: ICAL.Event[];
  occurrences: ReturnType<ICAL.Event["getOccurrenceDetails"]>[];
};

function isCancelled(event: ICAL.Event) {
  return event.component.getFirstPropertyValue("status") === "CANCELLED";
}

export class IcalExpander {
  maxIterations: number;
  skipInvalidDates: boolean;
  jCalData: any;
  component: ICAL.Component;
  events: ICAL.Event[];

  constructor(opts: {
    maxIterations?: number;
    skipInvalidDates?: boolean;
    ics: string;
  }) {
    this.maxIterations = opts.maxIterations ?? 1000;
    this.skipInvalidDates = opts.skipInvalidDates ?? false;

    this.jCalData = ICAL.parse(opts.ics);
    this.component = new ICAL.Component(this.jCalData);
    this.events = this.component
      .getAllSubcomponents("vevent")
      .map((vevent) => new ICAL.Event(vevent, { exceptions: [] }));

    if (this.skipInvalidDates) {
      this.events = this.events.filter((event) => {
        try {
          if (event.isRecurrenceException()) {
            event.recurrenceId.toJSDate();
          }
          if (!isCancelled(event)) {
            event.startDate.toJSDate();
            event.endDate.toJSDate();
          }
          return true;
        } catch {
          return false;
        }
      });
    }

    for (const exception of this.events) {
      if (
        !exception.isRecurrenceException() ||
        !exception.modifiesFuture() ||
        isCancelled(exception)
      )
        continue;
      this.events
        .find(
          (event) =>
            !event.isRecurrenceException() && event.uid === exception.uid,
        )
        ?.relateException(exception);
    }
  }

  between(after: Date | undefined, before: Date | undefined): ExpansionResults {
    function isEventWithinRange(startTime: number, endTime: number) {
      return (
        (!after || endTime >= after.getTime()) &&
        (!before || startTime <= before.getTime())
      );
    }

    function getTimes(
      eventOrOccurrence:
        | ICAL.Event
        | ReturnType<ICAL.Event["getOccurrenceDetails"]>,
    ) {
      const startTime = eventOrOccurrence.startDate.toJSDate().getTime();
      let endTime = eventOrOccurrence.endDate.toJSDate().getTime();

      // An all-day event ends just before midnight of the next day.
      if (eventOrOccurrence.endDate.isDate && endTime > startTime) {
        endTime -= 1;
      }

      return { startTime, endTime };
    }

    const result: ExpansionResults = { events: [], occurrences: [] };
    const cancelledSeries = new Set<string>();
    const overrides = new Map<string, Set<number>>();
    for (const event of this.events) {
      if (event.isRecurrenceException()) {
        const dates = overrides.get(event.uid) ?? new Set<number>();
        dates.add(event.recurrenceId.toJSDate().getTime());
        overrides.set(event.uid, dates);
      } else if (isCancelled(event)) {
        cancelledSeries.add(event.uid);
      }
    }

    for (const event of this.events) {
      if (isCancelled(event) || cancelledSeries.has(event.uid)) continue;
      if (event.isRecurrenceException() || !event.isRecurring()) {
        const { startTime, endTime } = getTimes(event);
        if (isEventWithinRange(startTime, endTime)) result.events.push(event);
        continue;
      }

      // The iterator applies EXDATE. Suppress overrides by their original
      // start and check moved instances against the range on their own.
      const iterator = event.iterator();
      const overriddenStarts = overrides.get(event.uid);
      for (
        let index = 0;
        !this.maxIterations || index < this.maxIterations;
        index++
      ) {
        const next = iterator.next();
        if (!next) break;
        if (overriddenStarts?.has(next.toJSDate().getTime())) continue;

        const occurrence = event.getOccurrenceDetails(next);
        const { startTime, endTime } = getTimes(occurrence);
        if (before && startTime > before.getTime()) break;
        if (isEventWithinRange(startTime, endTime))
          result.occurrences.push(occurrence);
      }
    }

    return result;
  }

  before(before: Date): ExpansionResults {
    return this.between(undefined, before);
  }

  after(after: Date): ExpansionResults {
    return this.between(after, undefined);
  }

  all(): ExpansionResults {
    return this.between(undefined, undefined);
  }
}
