import { $accounts } from "@/api/accounts";
import { formatApiErrorMessage } from "@/api/helpers/create-query-client";
import { OAUTH_SCOPE_LABELS } from "@/components/account/oauthScopes.ts";
import { useToast } from "@/components/toast";
import { Trans, useLingui } from "@lingui/react/macro";
import { useQueryClient } from "@tanstack/react-query";

export function ConnectedAppsPage() {
  const { t, i18n } = useLingui();
  const { showError } = useToast();
  const queryClient = useQueryClient();
  const { data, error, isPending } = $accounts.useQuery("get", "/oauth/grants");

  const { mutate: revoke, isPending: isRevoking } = $accounts.useMutation(
    "delete",
    "/oauth/grants/{grant_id}",
    {
      onSuccess: () =>
        queryClient.invalidateQueries({
          queryKey: $accounts.queryOptions("get", "/oauth/grants").queryKey,
        }),
      onError: (error) => showError(t`Error`, formatApiErrorMessage(error)),
    },
  );

  function formatDate(value: string) {
    return new Date(value).toLocaleDateString(i18n.locale);
  }

  return (
    <>
      <h1 className="text-2xl font-medium wrap-break-word">
        <Trans>Connected apps</Trans>
      </h1>
      {isPending && <div className="skeleton h-24 w-full" />}
      {error && <p className="text-error">{formatApiErrorMessage(error)}</p>}
      {data && data.length === 0 && (
        <p className="text-base-content/75">
          <Trans>No connected apps.</Trans>
        </p>
      )}
      {data?.map((app) => {
        const connectedAt = formatDate(app.created_at);
        const lastUsedAt = formatDate(app.last_used_at);
        return (
          <div
            key={app.id}
            className="bg-base-100 rounded-box flex flex-col gap-2 p-4"
          >
            <div className="flex flex-row items-center justify-between gap-2">
              <p className="text-lg font-medium wrap-break-word">
                {app.client_name ?? t`an unnamed app`}
              </p>
              <button
                type="button"
                className="text-primary hover:bg-base-300 w-fit rounded-xl p-2"
                disabled={isRevoking}
                onClick={() =>
                  revoke({ params: { path: { grant_id: app.id } } })
                }
              >
                <Trans>Revoke</Trans>
              </button>
            </div>
            <ul className="text-base-content/75 list-disc pl-5">
              {app.scopes.map((scope) => (
                <li key={scope}>
                  {OAUTH_SCOPE_LABELS[scope]
                    ? i18n._(OAUTH_SCOPE_LABELS[scope])
                    : scope}
                </li>
              ))}
            </ul>
            <p className="text-base-content/75 text-sm">
              <Trans>Connected {connectedAt}</Trans>
              {" · "}
              <Trans>Last used {lastUsedAt}</Trans>
            </p>
          </div>
        );
      })}
    </>
  );
}
