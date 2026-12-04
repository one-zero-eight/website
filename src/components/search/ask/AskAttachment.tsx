import { formatApiErrorMessage } from "@/api/helpers/create-query-client";
import { $search, type searchTypes } from "@/api/search";
import { Plural, Trans, useLingui } from "@lingui/react/macro";
import { useState } from "react";
import { useSaveBlob } from "./save-blob";

export function AttachmentLabel({
  attachment,
}: {
  attachment: searchTypes.SchemaAttachmentInfo;
}) {
  const { i18n } = useLingui();
  const size = i18n.number(attachment.size_bytes);
  return (
    <span className="flex min-w-0 flex-col text-left">
      <span className="truncate" title={attachment.filename}>
        {attachment.filename}
      </span>
      <span className="text-xs opacity-70">
        <Trans>{size} bytes</Trans>
        {attachment.pages != null && (
          <>
            {" "}
            · <Plural value={attachment.pages} one="# page" other="# pages" />
          </>
        )}
      </span>
    </span>
  );
}

// Never put authenticated API URLs in links or images. Fetch a private blob on demand.
export function AskAttachment({
  attachment,
}: {
  attachment: searchTypes.SchemaAttachmentInfo;
}) {
  const { t } = useLingui();
  const { refetch, isFetching, error } = $search.useQuery(
    "get",
    "/ask/attachments/{attachment_id}/content",
    {
      params: { path: { attachment_id: attachment.id } },
      parseAs: "blob",
      cache: "no-store",
    },
    { enabled: false, gcTime: 0, staleTime: 0, retry: false },
  );
  const [downloadError, setDownloadError] = useState<unknown>(null);
  const save = useSaveBlob();
  const handleDownload = async () => {
    setDownloadError(null);
    try {
      const result = await refetch();
      if (result.error) throw result.error;
      if (result.data) save(result.data, attachment.filename);
    } catch (error) {
      setDownloadError(error);
    }
  };
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <button
        type="button"
        title={t`Download attachment`}
        className="flex min-w-0 items-center gap-2 rounded border border-current/20 px-2 py-1 text-sm hover:bg-current/10"
        disabled={isFetching}
        onClick={handleDownload}
      >
        {isFetching ? (
          <span className="loading loading-spinner loading-sm" />
        ) : (
          <span className="icon-[material-symbols--download-rounded] shrink-0 text-lg" />
        )}
        <AttachmentLabel attachment={attachment} />
      </button>
      {(downloadError || error) && (
        <span className="text-sm">
          {formatApiErrorMessage(downloadError || error)}
        </span>
      )}
    </div>
  );
}
