import { formatApiErrorMessage } from "@/api/helpers/create-query-client";
import { $search, type searchTypes } from "@/api/search";
import { useLingui } from "@lingui/react/macro";
import { useState } from "react";
import { useSaveBlob } from "./save-blob";

// A Moodle course file the answer cites: the API serves it to the asker (or their study group) only, so fetch it on demand.
export function AskMoodleFile({
  file,
}: {
  file: searchTypes.SchemaMoodleFileLink;
}) {
  const { t } = useLingui();
  const { refetch, isFetching, error } = $search.useQuery(
    "get",
    "/users/my-moodle/files/{sha256}",
    {
      params: { path: { sha256: file.sha256 } },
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
      if (result.data) save(result.data, file.filename);
    } catch (error) {
      setDownloadError(error);
    }
  };
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <button
        type="button"
        title={t`Download file`}
        className="flex min-w-0 items-center gap-2 rounded border border-current/20 px-2 py-1 text-sm hover:bg-current/10"
        disabled={isFetching}
        onClick={handleDownload}
      >
        {isFetching ? (
          <span className="loading loading-spinner loading-sm" />
        ) : (
          <span className="icon-[material-symbols--download-rounded] shrink-0 text-lg" />
        )}
        <span className="truncate" title={file.filename}>
          {file.filename}
        </span>
      </button>
      {(downloadError || error) && (
        <span className="text-sm">
          {formatApiErrorMessage(downloadError || error)}
        </span>
      )}
    </div>
  );
}
