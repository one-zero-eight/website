import { RequireAuth } from "@/components/common/AuthWall.tsx";
import { Topbar } from "@/components/layout/Topbar.tsx";
import { FitnessTestListPage } from "@/components/sport/fitness-test/FitnessTestListPage";
import { SportPageShell } from "@/components/sport/SportPageShell.tsx";
import { SportTabs } from "@/components/sport/SportTabs.tsx";
import { Helmet } from "@dr.pogodin/react-helmet";
import { Trans, useLingui } from "@lingui/react/macro";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_with_menu/sport/fitness-test/")({
  component: RouteComponent,
});

function RouteComponent() {
  const { t } = useLingui();
  return (
    <>
      <Helmet>
        <title>{t`Fitness test`}</title>
      </Helmet>
      <Topbar title={<Trans>Sport</Trans>} hideOnMobile />
      <SportTabs />
      <RequireAuth>
        <SportPageShell adminOnly>
          <FitnessTestListPage />
        </SportPageShell>
      </RequireAuth>
    </>
  );
}
