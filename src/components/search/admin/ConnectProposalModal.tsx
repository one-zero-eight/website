import { $search, searchTypes } from "@/api/search";
import { formatApiErrorDescriptor } from "@/api/helpers/create-query-client";
import { Modal } from "@/components/common/Modal.tsx";
import { useToast } from "@/components/toast";
import { msg } from "@lingui/core/macro";
import { Trans, useLingui } from "@lingui/react/macro";
import { useState } from "react";
import { AdminError } from "./AdminStates";
import {
  apiDetail,
  areGroupCodesValid,
  Mode,
  streamCodes,
  useInvalidateAdmin,
} from "./admin-utils";
import { GroupCodesInput } from "./GroupCodesInput";
import { ModeSelect } from "./TelegramChatPage";
import { useRefreshTelegram } from "./useRefreshTelegram";

const MODES: Mode[] = ["store", "search", "off"];

// Connects a proposed link to a chat the userbot / MAX account already sees
export function ConnectProposalModal({
  proposal,
  open,
  onOpenChange,
}: {
  proposal: searchTypes.SchemaProposalView;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useLingui();
  const { showSuccess, showError } = useToast();
  const invalidateAdmin = useInvalidateAdmin();
  const isMax = proposal.platform === "max";
  const {
    data,
    isPending: isChatsPending,
    error: chatsError,
    refetch: refetchChats,
  } = $search.useQuery("get", "/admin/chats");
  const candidates = (data?.chats ?? []).filter(
    (chat) => chat.platform === proposal.platform && !chat.connected,
  );
  const [search, setSearch] = useState("");
  const [chosenId, setChosenId] = useState(
    candidates.some((chat) => chat.chat_id === proposal.match_chat_id)
      ? proposal.match_chat_id
      : null,
  );
  const [groupCodes, setGroupCodes] = useState(
    proposal.study_groups.length ? streamCodes(proposal.study_groups) : ["all"],
  );
  const [mode, setMode] = useState<Mode>("store");

  const { refresh: refreshTelegram, isPending: isRefreshingTelegram } =
    useRefreshTelegram(refetchChats);
  const { mutate: refreshMax, isPending: isRefreshingMax } =
    $search.useMutation("post", "/admin/max/refresh", {
      onSuccess: () => {
        invalidateAdmin();
        showSuccess(msg`Catalog refresh requested`);
      },
      onError: (error) =>
        showError(msg`Error`, formatApiErrorDescriptor(error)),
    });
  const isRefreshing = isRefreshingTelegram || isRefreshingMax;

  const { data: maxDetail, refetch: refetchMaxDetail } = $search.useQuery(
    "get",
    "/admin/max/{chat_id}",
    { params: { path: { chat_id: Number(chosenId) } } },
    { enabled: isMax && chosenId !== null },
  );

  function handleSaved() {
    invalidateAdmin();
    showSuccess(msg`Chat connected`);
    onOpenChange(false);
  }

  function handleError(error: unknown) {
    const detail = apiDetail(error);
    if (detail === "changed") {
      showError(msg`Settings or access changed; reloaded`);
      refetchMaxDetail();
      return;
    }
    if (detail === "source_unavailable") {
      showError(
        msg`No fresh access confirmation; catalog refresh requested. Try again after it.`,
      );
      return;
    }
    showError(msg`Error`, detail ?? formatApiErrorDescriptor(error));
  }

  const { mutate: saveTelegram, isPending: isSavingTelegram } =
    $search.useMutation("put", "/admin/telegram/chats/{chat_id}", {
      onSuccess: handleSaved,
      onError: handleError,
    });
  const { mutate: saveMax, isPending: isSavingMax } = $search.useMutation(
    "put",
    "/admin/max/{chat_id}",
    { onSuccess: handleSaved, onError: handleError },
  );

  const query = search.trim().toLocaleLowerCase();
  const shown = candidates.filter(
    (chat) =>
      chat.title.toLocaleLowerCase().includes(query) ||
      chat.chat_id.includes(query),
  );
  const canSave =
    chosenId !== null &&
    areGroupCodesValid(groupCodes, true) &&
    (!isMax || maxDetail !== undefined) &&
    !isSavingTelegram &&
    !isSavingMax;

  function handleSave() {
    if (chosenId === null) return;
    if (!isMax) {
      saveTelegram({
        params: { path: { chat_id: Number(chosenId) } },
        body: {
          group_codes: groupCodes,
          default_mode: mode,
          topic_modes: {},
          reader: "auto",
          proposal_link: proposal.link,
        },
      });
      return;
    }
    if (!maxDetail) return;
    saveMax({
      params: { path: { chat_id: Number(chosenId) } },
      body: {
        group_codes: groupCodes,
        enabled: true,
        legacy_chat_id: null,
        config_version: maxDetail.config_version,
        generation: maxDetail.generation,
        proposal_link: proposal.link,
      },
    });
  }

  return (
    <Modal open={open} onOpenChange={onOpenChange} title={t`Connect chat`}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <a
            className="link break-all"
            href={proposal.link}
            target="_blank"
            rel="noreferrer"
          >
            {proposal.link}
          </a>
          <span className="text-base-content/75 text-sm">
            {proposal.courses.join(", ")}
          </span>
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-base-content/75 text-sm">
              <Trans>Join the chat yourself, then refresh the list</Trans>
            </span>
            <button
              type="button"
              className="btn btn-sm"
              disabled={isRefreshing}
              onClick={() => (isMax ? refreshMax({}) : refreshTelegram())}
            >
              {isRefreshing && (
                <span className="loading loading-spinner loading-sm" />
              )}
              <Trans>Refresh list</Trans>
            </button>
          </div>
          {isChatsPending ? (
            <div className="flex flex-col gap-2">
              <div className="skeleton h-10 w-full" />
              <div className="skeleton h-10 w-full" />
            </div>
          ) : chatsError || !data ? (
            <AdminError error={chatsError} onRetry={refetchChats} />
          ) : candidates.length === 0 ? (
            <p>
              <Trans>
                No unconnected chats. Join the chat, then refresh the list.
              </Trans>
            </p>
          ) : (
            <>
              <input
                className="input w-full"
                placeholder={t`Search by title or id`}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
              <ul className="flex max-h-64 flex-col gap-1 overflow-y-auto">
                {shown.map((chat) => (
                  <li key={chat.chat_id}>
                    <label className="bg-base-200 flex cursor-pointer flex-wrap items-center gap-2 rounded-lg p-2">
                      <input
                        type="radio"
                        className="radio"
                        checked={chosenId === chat.chat_id}
                        onChange={() => setChosenId(chat.chat_id)}
                      />
                      <span className="min-w-32 flex-1 break-words">
                        {chat.title || <Trans>Untitled</Trans>}
                      </span>
                      {chat.forum && (
                        <span className="badge badge-soft">
                          <Trans>Forum</Trans>
                        </span>
                      )}
                      {chat.bot_in && (
                        <span className="badge badge-soft">
                          <Trans>Bot in chat</Trans>
                        </span>
                      )}
                    </label>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>

        <div className="flex flex-col gap-1">
          <span className="font-medium">
            <Trans>Study group</Trans>
          </span>
          <GroupCodesInput
            value={groupCodes}
            onChange={setGroupCodes}
            allowAll
          />
        </div>

        {!isMax && (
          <label className="flex flex-col gap-1">
            <span className="font-medium">
              <Trans>Whole chat</Trans>
            </span>
            <ModeSelect value={mode} modes={MODES} onChange={setMode} />
          </label>
        )}

        <div className="flex justify-end">
          <button
            type="button"
            className="btn btn-primary"
            disabled={!canSave}
            onClick={handleSave}
          >
            {(isSavingTelegram || isSavingMax) && (
              <span className="loading loading-spinner loading-sm" />
            )}
            <Trans>Save</Trans>
          </button>
        </div>
      </div>
    </Modal>
  );
}
