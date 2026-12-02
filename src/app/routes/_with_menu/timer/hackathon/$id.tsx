import { RequireAuth } from "@/components/common/AuthWall.tsx";
import { Topbar } from "@/components/layout/Topbar.tsx";
import { HackathonTimerPage } from "@/components/timer/hackathon/HackathonTimerPage.tsx";
import { TimerPageTabs } from "@/components/timer/TimerPageTabs.tsx";
import { createFileRoute } from "@tanstack/react-router";
import { Helmet } from "@dr.pogodin/react-helmet";

export const Route = createFileRoute("/_with_menu/timer/hackathon/$id")({
  component: RouteComponent,
});

function RouteComponent() {
  const { id } = Route.useParams();

  return (
    <>
      <Helmet>
        <title>Checkpoint Timer</title>
        <meta
          name="description"
          content="Track milestones and see how much time is left until the next checkpoint."
        />
      </Helmet>

      <Topbar title="Checkpoint Timer" />
      <TimerPageTabs />
      <RequireAuth>
        <HackathonTimerPage id={id} />
      </RequireAuth>
    </>
  );
}
