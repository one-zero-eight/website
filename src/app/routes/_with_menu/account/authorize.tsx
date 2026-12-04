import { ConsentPage } from "@/components/account/ConsentPage.tsx";
import { RequireAuth } from "@/components/common/AuthWall.tsx";
import { Topbar } from "@/components/layout/Topbar.tsx";
import { createFileRoute } from "@tanstack/react-router";
import { Helmet } from "@dr.pogodin/react-helmet";
import { Trans, useLingui } from "@lingui/react/macro";

export const Route = createFileRoute("/_with_menu/account/authorize")({
  component: RouteComponent,
  validateSearch: (
    search: Record<string, unknown>,
  ): { request: string | undefined } => {
    return {
      request: typeof search.request === "string" ? search.request : undefined,
    };
  },
});

function RouteComponent() {
  const { t } = useLingui();
  const { request } = Route.useSearch();
  return (
    <>
      <Helmet>
        <title>{t`Connect an app`}</title>
        <meta
          name="description"
          content={t`Allow an application to access your InNoHassle Account.`}
        />

        {/* Do not scan this page */}
        <meta name="robots" content="noindex, follow" />
      </Helmet>

      <Topbar title={<Trans>My account</Trans>} />
      <div className="flex w-full flex-row justify-center">
        <div className="bg-base-200 rounded-box @container/account m-4 flex w-full max-w-md flex-col gap-4 px-4 py-6">
          <RequireAuth>
            <ConsentPage requestId={request} />
          </RequireAuth>
        </div>
      </div>
    </>
  );
}
