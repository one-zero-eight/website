import { useNavigate } from "@tanstack/react-router";
import { useCallback } from "react";

/** Put the chosen term into the `term` search param of the current page. */
export function useSelectTermInUrl() {
  const navigate = useNavigate();
  return useCallback(
    (termId: string) =>
      navigate({
        to: ".",
        search: (previous: Record<string, unknown>) => ({
          ...previous,
          term: termId,
        }),
      }),
    [navigate],
  );
}
