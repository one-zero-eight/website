import { msg } from "@lingui/core/macro";
import { useQueryClient } from "@tanstack/react-query";

// The cAtIx API answers its errors with a short code in `detail` ("changed", "already_admin"...)
export function apiDetail(error: unknown): string | undefined {
  const detail = (error as { body?: { detail?: unknown } } | null)?.body
    ?.detail;
  return typeof detail === "string" ? detail : undefined;
}

export const MODE_LABELS = {
  store: msg`Store`,
  search: msg`Search only`,
  off: msg`Off`,
};

export type Mode = keyof typeof MODE_LABELS;

// The pattern of a study group code (the API: groups.CODE_RE)
export const GROUP_CODE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$/;

// A list of study group codes is valid when every code is: "all" only alone and only where allowed
export function areGroupCodesValid(
  codes: string[],
  allowAll: boolean,
): boolean {
  if (codes.length === 0) return false;
  if (!codes.every((code) => GROUP_CODE_PATTERN.test(code))) return false;
  if (!codes.includes("all")) return true;
  return allowAll && codes.length === 1;
}

// The streams of study groups: B26-CSE-01 → B26-CSE; a code without a numeric last part stays as it is
export function streamCodes(codes: string[]): string[] {
  return [...new Set(codes.map((code) => code.replace(/-\d+$/, "")))].sort();
}

// After any admin change every admin list and card is stale: reload them all
export function useInvalidateAdmin() {
  const queryClient = useQueryClient();
  return () =>
    queryClient.invalidateQueries({
      predicate: (query) =>
        query.queryKey.some(
          (part) => typeof part === "string" && part.startsWith("/admin"),
        ),
    });
}
