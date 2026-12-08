import { Topbar } from "@/components/layout/Topbar.tsx";
import { CatixHowItWorks } from "@/components/search/catix-docs/CatixHowItWorks";
import { CatixPageTabs } from "@/components/search/ask/CatixPageTabs";
import { CatixTitle } from "@/components/search/ask/CatixTitle";
import { createFileRoute } from "@tanstack/react-router";
import { Helmet } from "@dr.pogodin/react-helmet";
import { useLingui } from "@lingui/react/macro";

export const Route = createFileRoute("/_with_menu/catix/how-it-works")({
  component: RouteComponent,
});

function RouteComponent() {
  const { t } = useLingui();
  return (
    <>
      <Helmet>
        <title>{t`How catix works`}</title>
        <meta
          name="description"
          content={t`Which model catix runs on, where it takes answers from and how it acts.`}
        />
      </Helmet>

      <Topbar title={<CatixTitle />} />
      <CatixPageTabs />
      <CatixHowItWorks />
    </>
  );
}
