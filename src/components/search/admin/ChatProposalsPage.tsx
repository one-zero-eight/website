import { $search, searchTypes } from "@/api/search";
import { formatApiErrorDescriptor } from "@/api/helpers/create-query-client";
import { useToast } from "@/components/toast";
import { msg } from "@lingui/core/macro";
import { Plural, Trans } from "@lingui/react/macro";
import { useEffect, useState } from "react";
import { AdminError, AdminLoading } from "./AdminStates";
import { apiDetail, useInvalidateAdmin } from "./admin-utils";
import { ConnectProposalModal } from "./ConnectProposalModal";

const PAGE_SIZE = 50;

type Proposal = searchTypes.SchemaProposalView;

export function ChatProposalsPage() {
  const [offset, setOffset] = useState(0);
  const [connecting, setConnecting] = useState<Proposal | null>(null);
  const { showError, showConfirm } = useToast();
  const invalidateAdmin = useInvalidateAdmin();
  const {
    data: proposals,
    isPending,
    error,
    refetch,
  } = $search.useQuery("get", "/admin/chat-proposals", {
    params: { query: { offset, limit: PAGE_SIZE } },
  });
  const { mutate: dismiss } = $search.useMutation(
    "post",
    "/admin/chat-proposals/dismiss",
    {
      onSuccess: () => invalidateAdmin(),
      onError: (error) =>
        showError(
          msg`Error`,
          apiDetail(error) ?? formatApiErrorDescriptor(error),
        ),
    },
  );

  // After hide / connect the current page may be empty: step back one page
  useEffect(() => {
    if (!proposals || offset === 0 || proposals.items.length > 0) return;
    setOffset(Math.max(0, offset - PAGE_SIZE));
  }, [proposals, offset]);

  async function handleHide(proposal: Proposal) {
    const confirmed = await showConfirm({
      title: msg`Hide proposal`,
      message: msg`Hide this link? It will not be proposed again.`,
      confirmText: msg`Hide`,
    });
    if (!confirmed) return;
    dismiss({ body: { link: proposal.link } });
  }

  if (isPending) return <AdminLoading />;
  if (error || !proposals)
    return <AdminError error={error} onRetry={refetch} />;

  function renderActions(proposal: Proposal) {
    return (
      <div className="flex gap-2">
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => setConnecting(proposal)}
        >
          <Trans>Connect</Trans>
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => handleHide(proposal)}
        >
          <Trans>Hide</Trans>
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-4">
      {proposals.items.length === 0 && (
        <p>
          <Trans>No links yet.</Trans>
        </p>
      )}
      <ul className="flex flex-col gap-2 @3xl/content:hidden">
        {proposals.items.map((item) => (
          <li
            key={item.link}
            className="bg-base-200 flex flex-col gap-2 rounded-xl p-3"
          >
            <a
              className="link break-all"
              href={item.link}
              target="_blank"
              rel="noreferrer"
            >
              {item.link}
            </a>
            <div className="flex flex-wrap items-center gap-2">
              <span className="badge badge-outline">
                {item.platform === "telegram" ? "Telegram" : "MAX"}
              </span>
              {item.study_groups.map((code) => (
                <span key={code} className="badge badge-soft">
                  {code}
                </span>
              ))}
            </div>
            <div className="text-base-content/75 text-sm">
              {item.courses.join(", ")}
            </div>
            <div className="text-base-content/75 text-sm">
              {new Date(item.found_at).toLocaleDateString()} ·{" "}
              <FoundBy finders={item.finders} />
            </div>
            {renderActions(item)}
          </li>
        ))}
      </ul>
      <div className="hidden overflow-x-auto @3xl/content:block">
        <table className="table">
          <thead>
            <tr>
              <th>
                <Trans>Link</Trans>
              </th>
              <th>
                <Trans>Courses</Trans>
              </th>
              <th>
                <Trans>Study groups</Trans>
              </th>
              <th>
                <Trans>Found</Trans>
              </th>
              <th>
                <Trans>Found by</Trans>
              </th>
              <th />
            </tr>
          </thead>
          <tbody>
            {proposals.items.map((item) => (
              <tr key={item.link}>
                <td className="break-all">
                  <a
                    className="link"
                    href={item.link}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {item.link}
                  </a>
                  <span className="badge badge-outline ml-2">
                    {item.platform === "telegram" ? "Telegram" : "MAX"}
                  </span>
                </td>
                <td>{item.courses.join(", ")}</td>
                <td>
                  <div className="flex flex-wrap gap-1">
                    {item.study_groups.map((code) => (
                      <span key={code} className="badge badge-soft">
                        {code}
                      </span>
                    ))}
                  </div>
                </td>
                <td className="whitespace-nowrap">
                  {new Date(item.found_at).toLocaleDateString()}
                </td>
                <td>
                  <FoundBy finders={item.finders} />
                </td>
                <td>{renderActions(item)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="btn btn-sm"
          disabled={offset === 0}
          onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
        >
          <Trans>Prev</Trans>
        </button>
        <span className="text-sm">
          {Math.min(offset + 1, proposals.total)}–
          {Math.min(offset + PAGE_SIZE, proposals.total)} / {proposals.total}
        </span>
        <button
          type="button"
          className="btn btn-sm"
          disabled={offset + PAGE_SIZE >= proposals.total}
          onClick={() => setOffset(offset + PAGE_SIZE)}
        >
          <Trans>Next</Trans>
        </button>
      </div>
      {connecting && (
        <ConnectProposalModal
          key={connecting.link}
          proposal={connecting}
          open
          onOpenChange={(open) => {
            if (!open) setConnecting(null);
          }}
        />
      )}
    </div>
  );
}

function FoundBy({ finders }: { finders: number }) {
  return (
    <Plural
      value={finders}
      one="Found by # student"
      other="Found by # students"
    />
  );
}
