import { $accounts } from "@/api/accounts";
import { formatApiErrorMessage } from "@/api/helpers/create-query-client";
import { OAUTH_SCOPE_LABELS } from "@/components/account/oauthScopes.ts";
import { AuthWall } from "@/components/common/AuthWall.tsx";
import { useToast } from "@/components/toast";
import { Trans, useLingui } from "@lingui/react/macro";
import { useState } from "react";

function getHttpCode(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null || !("httpCode" in error)) {
    return undefined;
  }
  const { httpCode } = error;
  return typeof httpCode === "number" ? httpCode : undefined;
}

function ExpiredRequest() {
  return (
    <>
      <h1 className="text-center text-2xl font-medium wrap-break-word">
        <Trans>Request expired</Trans>
      </h1>
      <p className="text-base-content/75 text-center">
        <Trans>
          This request has expired or was already used. Start connecting the app
          again in the app.
        </Trans>
      </p>
    </>
  );
}

export function ConsentPage({ requestId }: { requestId: string | undefined }) {
  if (!requestId) return <ExpiredRequest />;
  return <ConsentRequestView requestId={requestId} />;
}

function ConsentRequestView({ requestId }: { requestId: string }) {
  const { t, i18n } = useLingui();
  const { showError } = useToast();
  const [returning, setReturning] = useState(false);

  const { data, error, isPending } = $accounts.useQuery(
    "get",
    "/oauth/requests/{request_id}",
    { params: { path: { request_id: requestId } } },
    { retry: false },
  );

  const mutationOptions = {
    onSuccess: ({ redirect_to }: { redirect_to: string }) => {
      setReturning(true);
      window.location.assign(redirect_to);
    },
    onError: (error: unknown) => {
      showError(t`Error`, formatApiErrorMessage(error));
    },
  };
  const { mutate: approve, isPending: isApproving } = $accounts.useMutation(
    "post",
    "/oauth/requests/{request_id}/approve",
    mutationOptions,
  );
  const { mutate: deny, isPending: isDenying } = $accounts.useMutation(
    "post",
    "/oauth/requests/{request_id}/deny",
    mutationOptions,
  );
  const params = { path: { request_id: requestId } };

  if (isPending) {
    return <div className="skeleton h-64 w-full" />;
  }

  if (error) {
    const httpCode = getHttpCode(error);
    if (httpCode === 401) return <AuthWall />;
    if (httpCode === 404) return <ExpiredRequest />;
    return (
      <p className="text-error text-center">{formatApiErrorMessage(error)}</p>
    );
  }

  if (returning) {
    return (
      <div className="flex flex-col items-center gap-2 text-center">
        <span className="loading loading-spinner loading-sm" />
        <Trans>Returning to the app… You can close this tab.</Trans>
      </div>
    );
  }

  const name = data.client_name ?? t`an unnamed app`;
  const redirectTarget = data.redirect_target;
  const isBusy = isApproving || isDenying;

  return (
    <>
      <h1 className="text-center text-2xl font-medium wrap-break-word">
        <Trans>Allow {name} to access your InNoHassle account?</Trans>
      </h1>
      <ul className="flex flex-col">
        {data.scopes.map((scope) => (
          <li key={scope} className="flex px-3 py-2 text-base">
            <span className="icon-[mdi--tick-outline] my-0.5 mr-2 shrink-0 text-xl text-green-500" />
            <div>
              {OAUTH_SCOPE_LABELS[scope]
                ? i18n._(OAUTH_SCOPE_LABELS[scope])
                : scope}
            </div>
          </li>
        ))}
      </ul>
      <p className="wrap-break-word">
        <Trans>You will be returned to {redirectTarget}.</Trans>
      </p>
      <p className="text-base-content/75">
        <Trans>
          The app chose its name itself. Allow only if you have just started
          connecting it.
        </Trans>
      </p>
      <div className="flex flex-row justify-end gap-2">
        <button
          type="button"
          className="btn"
          disabled={isBusy}
          onClick={() => deny({ params })}
        >
          {isDenying && <span className="loading loading-spinner loading-sm" />}
          <Trans>Deny</Trans>
        </button>
        <button
          type="button"
          className="btn btn-primary"
          disabled={isBusy}
          onClick={() => approve({ params })}
        >
          {isApproving && (
            <span className="loading loading-spinner loading-sm" />
          )}
          <Trans>Allow</Trans>
        </button>
      </div>
    </>
  );
}
