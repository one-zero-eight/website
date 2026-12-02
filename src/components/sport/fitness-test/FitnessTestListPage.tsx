import { $sport } from "@/api/sport";
import type { SchemaFitnessTestListItemSchema } from "@/api/sport/types.ts";
import { Trans, useLingui } from "@lingui/react/macro";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { FitnessTestError, FitnessTestSkeleton } from "./FitnessTestFeedback";
import { fitnessDate } from "./fitness-test-utils";

export function FitnessTestListPage() {
  const { t, i18n } = useLingui();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [date, setDate] = useState(() => fitnessDate(new Date()));
  const query = $sport.useQuery(
    "get",
    "/fitness-test/sessions",
    { params: { query: { date } } },
    { refetchInterval: 30_000 },
  );
  const create = $sport.useMutation("post", "/fitness-test/sessions", {
    onSuccess: (session) => {
      queryClient.invalidateQueries({
        queryKey: $sport.queryOptions("get", "/fitness-test/sessions").queryKey,
      });
      navigate({
        to: "/sport/fitness-test/$sessionId",
        params: { sessionId: String(session.session_id) },
      });
    },
  });

  useEffect(() => {
    if (!query.data) return;
    const serverNow = new Date(query.data.server_now);
    const today = fitnessDate(serverNow);
    setDate(today);
    const tomorrow = new Date(
      new Date(`${today}T00:00:00+03:00`).getTime() + 86_400_000,
    );
    const timer = setTimeout(
      () => setDate(fitnessDate(tomorrow)),
      Math.max(0, tomorrow.getTime() - serverNow.getTime()),
    );
    return () => clearTimeout(timer);
  }, [query.data]);

  function handleOpen(item: SchemaFitnessTestListItemSchema) {
    if (item.training_id === null) return;
    create.mutate({ body: { training_id: item.training_id } });
  }

  return (
    <section className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">
            <Trans>Fitness test</Trans>
          </h1>
          <p className="text-base-content/60 text-sm">
            <Trans>Today</Trans> · {date} · MSK
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => create.mutate({ body: {} })}
          disabled={create.isPending}
        >
          {create.isPending ? (
            <span className="loading loading-spinner loading-sm" />
          ) : (
            <span className="icon-[material-symbols--add] text-xl" />
          )}
          <Trans>Create session</Trans>
        </button>
      </div>
      {create.isError && <FitnessTestError error={create.error} />}
      {query.isPending ? (
        <FitnessTestSkeleton />
      ) : query.isError ? (
        <FitnessTestError error={query.error} onRetry={() => query.refetch()} />
      ) : query.data.items.length === 0 ? (
        <p className="text-base-content/60 py-8 text-center">
          <Trans>No fitness tests today. You can create a session.</Trans>
        </p>
      ) : (
        <ul className="divide-base-300 border-base-300 rounded-box divide-y border">
          {query.data.items.map((item) => {
            const time = new Date(item.date).toLocaleTimeString(i18n.locale, {
              timeZone: "Europe/Moscow",
              hour: "2-digit",
              minute: "2-digit",
            });
            const content = (
              <>
                <span className="text-primary shrink-0 font-medium tabular-nums">
                  {time}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">
                    {item.title ?? t`Session`}{" "}
                    {item.training_id === null && `#${item.session_id}`}
                  </span>
                  <span className="text-base-content/60 block text-sm">
                    {[item.semester_name, item.location]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>
                {!item.can_edit && (
                  <span className="badge badge-ghost">
                    <Trans>Read only</Trans>
                  </span>
                )}
                <span className="icon-[material-symbols--chevron-right] shrink-0 text-xl" />
              </>
            );
            const className =
              "hover:bg-base-200 flex w-full items-center gap-3 px-4 py-4 text-left";
            return (
              <li
                key={
                  item.training_id !== null
                    ? `training-${item.training_id}`
                    : `session-${item.session_id}`
                }
              >
                {item.session_id !== null ? (
                  <Link
                    to="/sport/fitness-test/$sessionId"
                    params={{ sessionId: String(item.session_id) }}
                    className={className}
                  >
                    {content}
                  </Link>
                ) : (
                  <button
                    type="button"
                    className={className}
                    disabled={create.isPending || !item.can_edit}
                    onClick={() => handleOpen(item)}
                  >
                    {content}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
