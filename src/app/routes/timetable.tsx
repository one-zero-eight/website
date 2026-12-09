import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/timetable")({
  validateSearch: (
    search: Record<string, unknown>,
  ): { meeting?: string; term?: string } => ({
    meeting:
      typeof search.meeting === "string" && search.meeting.trim()
        ? search.meeting.trim()
        : undefined,
    term:
      typeof search.term === "string" && search.term.trim()
        ? search.term.trim()
        : undefined,
  }),
});
