import {
  TermStatus,
  type TermStatus as TermStatusType,
} from "@/api/schedule-assistant/types.ts";
import { SelectDropdown } from "@/components/common/SelectDropdown.tsx";
import { useTermContext } from "./TermContext.tsx";

export function TermSelect({
  statusLabel,
  className,
}: {
  statusLabel: (status: TermStatusType) => string;
  className?: string;
}) {
  const { term, terms, selectTerm } = useTermContext();
  const options = terms.map((candidate) => ({
    value: candidate.id,
    label:
      candidate.status === TermStatus.published
        ? candidate.name
        : `${candidate.name} · ${statusLabel(candidate.status)}`,
  }));

  return (
    <SelectDropdown
      value={term.id}
      onChange={selectTerm}
      options={options}
      className={className}
    />
  );
}
