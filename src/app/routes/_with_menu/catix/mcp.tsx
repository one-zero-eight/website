import { Topbar } from "@/components/layout/Topbar.tsx";
import { CatixMcp } from "@/components/search/catix-docs/CatixMcp";
import { CatixPageTabs } from "@/components/search/ask/CatixPageTabs";
import { CatixTitle } from "@/components/search/ask/CatixTitle";
import { createFileRoute } from "@tanstack/react-router";
import { Helmet } from "@dr.pogodin/react-helmet";
import { useLingui } from "@lingui/react/macro";

export const Route = createFileRoute("/_with_menu/catix/mcp")({
  component: RouteComponent,
});

function RouteComponent() {
  const { t } = useLingui();
  return (
    <>
      <Helmet>
        <title>{t`catix MCP`}</title>
        <meta
          name="description"
          content={t`Connect your own AI agent to catix and InNoHassle through MCP.`}
        />
      </Helmet>

      <Topbar title={<CatixTitle />} />
      <CatixPageTabs />
      <CatixMcp />
    </>
  );
}
