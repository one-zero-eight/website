import { RequireAuth } from "@/components/common/AuthWall.tsx";
import { Topbar } from "@/components/layout/Topbar.tsx";
import { FitnessTestSessionPage } from "@/components/sport/fitness-test/FitnessTestSessionPage";
import { SportPageShell } from "@/components/sport/SportPageShell.tsx";
import { SportTabs } from "@/components/sport/SportTabs.tsx";
import { Helmet } from "@dr.pogodin/react-helmet";
import { Trans, useLingui } from "@lingui/react/macro";
import { createFileRoute, notFound } from "@tanstack/react-router";

export const Route = createFileRoute(
  "/_with_menu/sport/fitness-test/$sessionId",
)({
  beforeLoad: ({ params }) => {
    if (
      !/^\d+$/.test(params.sessionId) ||
      !Number.isSafeInteger(Number(params.sessionId)) ||
      Number(params.sessionId) <= 0
    )
      throw notFound();
  },
  component: RouteComponent,
});

function RouteComponent() {
  const { sessionId } = Route.useParams();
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
          <FitnessTestSessionPage sessionId={Number(sessionId)} />
        </SportPageShell>
      </RequireAuth>
    </>
  );
}
