import {
  TermStatus,
  type TermStatus as TermStatusType,
} from "@/api/schedule-assistant/types.ts";
import { cn } from "@/lib/ui/cn";
import { useTermContext } from "./TermContext.tsx";

export function TermSelect({
  statusLabel,
  className,
}: {
  statusLabel: (status: TermStatusType) => string;
  className?: string;
}) {
  const { term, terms, selectTerm } = useTermContext();

  return (
    <select
      className={cn("select select-sm", className)}
      value={term.id}
      onChange={(event) => selectTerm(event.target.value)}
    >
      {terms.map((candidate) => (
        <option key={candidate.id} value={candidate.id}>
          {candidate.status === TermStatus.published
            ? candidate.name
            : `${candidate.name} · ${statusLabel(candidate.status)}`}
        </option>
      ))}
    </select>
  );
}
