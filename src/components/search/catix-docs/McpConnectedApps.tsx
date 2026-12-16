import { useMyAccessToken } from "@/api/helpers/access-token.ts";
import { formatApiErrorDescriptor } from "@/api/helpers/create-query-client";
import { $search } from "@/api/search";
import { AuthWall } from "@/components/common/AuthWall.tsx";
import { useToast } from "@/components/toast";
import { msg } from "@lingui/core/macro";
import { Trans, useLingui } from "@lingui/react/macro";
import { useQueryClient } from "@tanstack/react-query";

const GRANTS_PATH = "/mcp-oauth/grants";

export function McpConnectedApps() {
  const [token] = useMyAccessToken();
  return (
    <section className="space-y-4">
      <h2 className="text-xl font-semibold">
        <Trans>Connected applications</Trans>
      </h2>
      {token ? <GrantList /> : <AuthWall />}
    </section>
  );
}

function GrantList() {
  const { i18n } = useLingui();
  const { showConfirm, showError, showInfo, showSuccess } = useToast();
  const queryClient = useQueryClient();
  const grantsQueryKey = $search.queryOptions("get", GRANTS_PATH).queryKey;
  const {
    data: grants,
    isPending,
    isError,
    refetch,
  } = $search.useQuery("get", GRANTS_PATH, undefined, { retry: false });
  const revoke = $search.useMutation("delete", "/mcp-oauth/grants/{grant_id}", {
    onSuccess: () => {
      showSuccess(msg`Application disconnected`);
      return queryClient.invalidateQueries({ queryKey: grantsQueryKey });
    },
    onError: (error) => {
      if (
        typeof error === "object" &&
        error !== null &&
        "httpCode" in error &&
        error.httpCode === 404
      ) {
        showInfo(msg`Application already disconnected`);
        return queryClient.invalidateQueries({ queryKey: grantsQueryKey });
      }
      showError(
        msg`Could not disconnect the application`,
        formatApiErrorDescriptor(error),
      );
    },
  });

  async function handleDisconnect(id: string, name: string) {
    const confirmed = await showConfirm({
      title: msg`Disconnect application`,
      message: msg`Disconnect ${name}? It will need to sign in again to use Catix.`,
      confirmText: msg`Disconnect`,
      type: "warning",
    });
    if (confirmed) revoke.mutate({ params: { path: { grant_id: id } } });
  }

  if (isPending) return <div className="skeleton h-24 w-full" />;
  if (isError) {
    return (
      <div className="alert alert-error">
        <Trans>Could not load connected applications.</Trans>
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => void refetch()}
        >
          <Trans>Retry</Trans>
        </button>
      </div>
    );
  }
  if (!grants?.length) {
    return (
      <p className="text-base-content/70">
        <Trans>No MCP applications connected yet.</Trans>
      </p>
    );
  }

  const formatDate = new Intl.DateTimeFormat(i18n.locale, {
    dateStyle: "medium",
    timeStyle: "short",
  });
  return (
    <ul className="space-y-2">
      {grants.map((grant) => {
        const name = grant.client_name?.trim() || grant.verified_client_host;
        const expires = formatDate.format(grant.expires_at * 1000);
        return (
          <li
            key={grant.id}
            className="rounded-box border-base-300 flex flex-wrap items-center justify-between gap-3 border p-4"
          >
            <div className="min-w-0 wrap-anywhere">
              <h3 className="font-medium">{name}</h3>
              {name !== grant.verified_client_host && (
                <p className="text-base-content/70 text-sm">
                  {grant.verified_client_host}
                </p>
              )}
              <p className="text-base-content/70 text-sm">
                <Trans>Access expires: {expires}</Trans>
              </p>
            </div>
            <button
              type="button"
              className="btn btn-outline btn-error btn-sm"
              disabled={revoke.isPending}
              onClick={() => void handleDisconnect(grant.id, name)}
            >
              <Trans>Disconnect</Trans>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
