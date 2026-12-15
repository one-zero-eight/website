import { formatApiErrorMessage } from "@/api/helpers/create-query-client";
import { $scheduleAssistant } from "@/api/schedule-assistant";
import type { SchemaTermSummary } from "@/api/schedule-assistant/types.ts";
import {
  createContext,
  Fragment,
  useCallback,
  useContext,
  useMemo,
  type ReactNode,
} from "react";
import {
  localIsoDate,
  pickDefaultTermId,
  readRememberedTermId,
  rememberTermId,
} from "./terms.ts";

type TermContextValue = {
  term: SchemaTermSummary;
  terms: SchemaTermSummary[];
  selectTerm: (termId: string) => void;
};

const TermContext = createContext<TermContextValue | null>(null);

export function useOptionalTermContext(): TermContextValue | null {
  return useContext(TermContext);
}

export function useTermContext(): TermContextValue {
  const value = useOptionalTermContext();
  if (!value) throw new Error("useTermContext must be used inside TermGate");
  return value;
}

export function useTerm(): SchemaTermSummary {
  return useTermContext().term;
}

export function useTermId(): string {
  return useTermContext().term.id;
}

/**
 * Resolves the selected term and provides it to the children.
 * The URL term wins; without it the default term is used (see pickDefaultTermId).
 * The children are remounted when the term changes, so no state leaks between terms.
 */
export function TermGate({
  urlTermId,
  onSelectTerm,
  emptyState,
  notFoundMessage,
  selectDefaultLabel,
  children,
}: {
  urlTermId: string | undefined;
  onSelectTerm: (termId: string) => void;
  emptyState: ReactNode;
  notFoundMessage: string;
  selectDefaultLabel: string;
  children: ReactNode;
}) {
  const termsQuery = $scheduleAssistant.useQuery("get", "/terms/");
  const terms = termsQuery.data;
  const defaultTermId = useMemo(
    () =>
      terms
        ? pickDefaultTermId(
            terms,
            localIsoDate(new Date()),
            readRememberedTermId(),
          )
        : undefined,
    [terms],
  );
  const selectTerm = useCallback(
    (termId: string) => {
      rememberTermId(termId);
      onSelectTerm(termId);
    },
    [onSelectTerm],
  );
  const term =
    terms?.find((candidate) => candidate.id === urlTermId) ??
    (urlTermId === undefined
      ? terms?.find((candidate) => candidate.id === defaultTermId)
      : undefined);
  const value = useMemo(
    () => (term && terms ? { term, terms, selectTerm } : null),
    [term, terms, selectTerm],
  );

  if (termsQuery.isPending) {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center p-8">
        <span className="loading loading-spinner loading-lg" />
      </div>
    );
  }

  if (termsQuery.isError) {
    return (
      <div className="text-error flex min-h-0 flex-1 items-center justify-center p-8 text-sm">
        {formatApiErrorMessage(termsQuery.error)}
      </div>
    );
  }

  if (termsQuery.data.length === 0) {
    return emptyState;
  }

  if (!value) {
    return (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
        <p className="text-base-content/75">{notFoundMessage}</p>
        {defaultTermId && (
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => selectTerm(defaultTermId)}
          >
            {selectDefaultLabel}
          </button>
        )}
      </div>
    );
  }

  return (
    <TermContext value={value}>
      <Fragment key={value.term.id}>{children}</Fragment>
    </TermContext>
  );
}
