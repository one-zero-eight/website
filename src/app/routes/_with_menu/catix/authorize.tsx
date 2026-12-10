import { RequireAuth } from "@/components/common/AuthWall.tsx";
import { Topbar } from "@/components/layout/Topbar.tsx";
import { McpConsentPage } from "@/components/search/McpConsentPage.tsx";
import { CatixTitle } from "@/components/search/ask/CatixTitle";
import { createFileRoute } from "@tanstack/react-router";
import { Helmet } from "@dr.pogodin/react-helmet";
import { useLingui } from "@lingui/react/macro";

export const Route = createFileRoute("/_with_menu/catix/authorize")({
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
        <title>{t`Connect an app to catix`}</title>
        <meta
          name="description"
          content={t`Allow an application to use catix on your behalf.`}
        />

        {/* Do not scan this page */}
        <meta name="robots" content="noindex, follow" />
      </Helmet>

      <Topbar title={<CatixTitle />} />
      <div className="flex w-full flex-row justify-center">
        <div className="bg-base-200 rounded-box @container/account m-4 flex w-full max-w-md flex-col gap-4 px-4 py-6">
          <RequireAuth>
            <McpConsentPage requestId={request} />
          </RequireAuth>
        </div>
      </div>
    </>
  );
}
