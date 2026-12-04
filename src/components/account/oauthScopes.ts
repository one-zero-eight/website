import { msg } from "@lingui/core/macro";
import type { MessageDescriptor } from "@lingui/core";

export const OAUTH_SCOPE_LABELS: Record<string, MessageDescriptor> = {
  me: msg`Act on your behalf in InNoHassle services: schedule, bookings, events, clubs, your calendar`,
  sport: msg`Your InNoHassle Sport: hours, trainings, check-in`,
};
