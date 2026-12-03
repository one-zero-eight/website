import { $search } from "@/api/search";
import { GROUP_CODE_PATTERN } from "./admin-utils";
import { Trans, useLingui } from "@lingui/react/macro";
import { useId, useState } from "react";

// Study group codes as chips, with the codes already in use as suggestions
export function GroupCodesInput({
  value,
  onChange,
  allowAll,
}: {
  value: string[];
  onChange: (codes: string[]) => void;
  allowAll: boolean;
}) {
  const { t } = useLingui();
  const listId = useId();
  const { data: knownCodes } = $search.useQuery("get", "/admin/groups");
  const [draft, setDraft] = useState("");
  const [isInvalid, setIsInvalid] = useState(false);
  const suggestions = knownCodes?.filter(
    (code) => !value.includes(code) && (allowAll || code !== "all"),
  );

  function handleAdd() {
    const code = draft.trim();
    if (code === "") return;
    if (!GROUP_CODE_PATTERN.test(code)) {
      setIsInvalid(true);
      return;
    }
    setIsInvalid(false);
    setDraft("");
    if (code.toLowerCase() === "all") {
      if (allowAll) onChange(["all"]);
      return;
    }
    const upper = code.toUpperCase();
    onChange([
      ...value.filter((item) => item !== "all" && item !== upper),
      upper,
    ]);
  }

  return (
    <div className="flex flex-col gap-2">
      {value.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {value.map((code) => (
            <span key={code} className="badge badge-soft gap-1">
              {code}
              <button
                type="button"
                className="btn btn-ghost btn-xs btn-circle size-5"
                onClick={() => onChange(value.filter((item) => item !== code))}
              >
                <span className="icon-[material-symbols--close]" />
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="flex gap-2">
        <input
          className="input min-w-0 flex-1"
          list={listId}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            handleAdd();
          }}
        />
        <button
          type="button"
          className="btn btn-sm self-center"
          onClick={handleAdd}
        >
          {t`Add`}
        </button>
      </div>
      <span className="text-base-content/75 text-sm">
        <Trans>
          A code also covers its groups: B26-CSE covers B26-CSE-01, B26-CSE-02
          and the next ones.
        </Trans>
      </span>
      <datalist id={listId}>
        {suggestions?.map((code) => (
          <option key={code} value={code} />
        ))}
      </datalist>
      {isInvalid && (
        <span className="text-error text-sm">
          <Trans>
            Letters, digits, dot, dash and underscore; up to 40 characters.
          </Trans>
        </span>
      )}
    </div>
  );
}
