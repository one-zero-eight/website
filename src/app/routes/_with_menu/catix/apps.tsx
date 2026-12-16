import { Topbar } from "@/components/layout/Topbar.tsx";
import { CatixPageTabs } from "@/components/search/ask/CatixPageTabs";
import { CatixTitle } from "@/components/search/ask/CatixTitle";
import { McpConnectedApps } from "@/components/search/catix-docs/McpConnectedApps";
import { Helmet } from "@dr.pogodin/react-helmet";
import { useLingui } from "@lingui/react/macro";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_with_menu/catix/apps")({
  component: RouteComponent,
});

function RouteComponent() {
  const { t } = useLingui();
  return (
    <>
      <Helmet>
        <title>{t`Connected applications`}</title>
      </Helmet>
      <Topbar title={<CatixTitle />} />
      <CatixPageTabs />
      <div className="mx-auto w-full max-w-4xl px-4 py-4 lg:py-16">
        <McpConnectedApps />
      </div>
    </>
  );
}
