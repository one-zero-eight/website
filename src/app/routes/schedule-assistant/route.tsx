import { createFileRoute, retainSearchParams } from "@tanstack/react-router";

type SearchParams = {
  term?: string | undefined;
};

export const Route = createFileRoute("/schedule-assistant")({
  validateSearch: (search: Record<string, unknown>): SearchParams => ({
    term:
      typeof search.term === "string" && search.term.trim()
        ? search.term.trim()
        : undefined,
  }),
  search: {
    // Keep the chosen term while moving between schedule-assistant pages.
    middlewares: [retainSearchParams(["term"])],
  },
});
