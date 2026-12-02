import { $clubs } from "@/api/clubs";
import { Trans } from "@lingui/react/macro";
import { useLingui } from "@lingui/react";
import { getDescriptionImageUrl } from "@/api/clubs/links.ts";
import { $events } from "@/api/events";
import { ClubLogo } from "@/components/clubs/ClubLogo.tsx";
import { DescriptionViewer } from "@/components/editor/DescriptionViewer.tsx";
import { EventSummaryCard } from "@/components/events/shared/EventSummaryCard.tsx";
import { getEventImageUrl } from "@/components/events/utils/links.ts";
import { cn } from "@/lib/ui/cn";
import { Helmet } from "@dr.pogodin/react-helmet";
import { Link } from "@tanstack/react-router";
import moment from "moment";
import { useMemo } from "react";
import {
  getClubTypeColor,
  getClubTypeLabel,
  getLinkIconClass,
  getLinkLabel,
} from "./constants.ts";
import { canUserEditClub } from "./permissions.ts";

export function ClubPage({ clubSlug }: { clubSlug: string }) {
  useLingui();
  const { data: clubsUser } = $clubs.useQuery("get", "/users/me");
  const { data: club, isPending: clubPending } = $clubs.useQuery(
    "get",
    "/clubs/by-slug/{slug}",
    {
      params: { path: { slug: clubSlug } },
    },
  );
  const { data: clubLeader } = $clubs.useQuery(
    "get",
    "/leaders/by-club-slug/{slug}",
    {
      params: { path: { slug: clubSlug } },
    },
  );

  const eventsRange = useMemo(
    () => ({
      from: moment().toISOString(),
      to: moment().add(3, "months").toISOString(),
    }),
    [],
  );
  const { data: events, isPending: eventsPending } = $events.useQuery(
    "get",
    "/events/",
    { params: { query: { ...eventsRange, club: club?.id ?? undefined } } },
    { enabled: !!club?.id },
  );
  const clubEvents = (events ?? []).sort(
    (a, b) =>
      moment(a.data.starts_at).valueOf() - moment(b.data.starts_at).valueOf(),
  );

  if (clubPending) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="text-base-content/30 text-lg">
          <Trans>Loading club information...</Trans>
        </div>
      </div>
    );
  }

  if (!club) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="text-base-content/30 text-lg">
          <Trans>Club not found</Trans>
        </div>
      </div>
    );
  }

  const canEditClub = canUserEditClub(clubsUser, club.id);

  return (
    <div className="@container/content mx-auto w-full max-w-5xl space-y-6 px-4 py-4">
      <Helmet>
        <title>{club.title}</title>
        <meta name="description" content={club.short_description} />
      </Helmet>

      {club.pending_update && (
        <div className="alert alert-info items-start">
          <span className="icon-[mdi--clock-outline] size-5" />
          <span>
            <Trans>This club has changes waiting for admin review.</Trans>{" "}
            {clubsUser?.role === "admin" ? (
              <Link
                to="/clubs/$slug/review"
                params={{ slug: clubSlug }}
                className="link link-primary"
              >
                <Trans>Review changes</Trans>
              </Link>
            ) : (
              <Link
                to="/clubs/$slug/edit"
                params={{ slug: clubSlug }}
                className="link link-primary"
              >
                <Trans>View your submitted changes</Trans>
              </Link>
            )}
          </span>
        </div>
      )}

      {/* Header Section */}
      <div className="card card-border">
        <div className="relative flex items-center justify-center p-8">
          <div
            style={{ backgroundImage: "url(/pattern.svg)" }}
            className="absolute inset-0 bg-repeat"
          />
          <ClubLogo
            clubId={club.id}
            logoFileId={club.logo_file_id}
            className="size-48"
          />
        </div>
        <div className="card-body">
          <div className="flex flex-col items-start justify-between gap-2 @2xl/content:flex-row @2xl/content:items-center">
            <h1 className="card-title min-w-0 text-3xl font-bold wrap-break-word">
              {club.title}
            </h1>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {!club.is_active && (
                <span className="badge badge-error">
                  <Trans>Inactive</Trans>
                </span>
              )}
              {canEditClub && (
                <Link
                  to="/clubs/$slug/edit"
                  params={{ slug: clubSlug }}
                  className="btn btn-primary btn-soft"
                >
                  <span className="icon-[mynaui--pencil] size-5" />
                  <Trans>Edit club</Trans>
                </Link>
              )}
            </div>
          </div>
          <span className={cn("badge", getClubTypeColor(club.type))}>
            {getClubTypeLabel(club.type)}
          </span>
          <p className="text-base-content/80 text-base leading-relaxed">
            {club.short_description}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Main Content */}
        <div className="order-2 space-y-6 lg:order-1 lg:col-span-2">
          {/* Description Section */}
          <div className="card card-border">
            <div className="card-body">
              <h2 className="card-title">
                <span className="icon-[material-symbols--article-outline-rounded] size-6" />
                <Trans>About</Trans>
              </h2>

              <div className="-mx-6 -mb-6">
                <DescriptionViewer
                  className="px-6 pb-6"
                  content={club.description}
                  imageHandlers={{ resolveImageUrl: getDescriptionImageUrl }}
                />
              </div>
            </div>
          </div>

          {/* Upcoming Events Section */}
          <div className="card card-border">
            <div className="card-body">
              <div className="flex items-center justify-between gap-2">
                <h2 className="card-title">
                  <span className="icon-[mdi--calendar] size-6" />
                  <Trans>Upcoming Events</Trans>
                </h2>
                {clubsUser?.leader_in_clubs.some((c) => c.id === club.id) && (
                  <Link to="/events/drafts" className="btn btn-primary btn-sm">
                    <Trans>Manage events</Trans>
                  </Link>
                )}
              </div>
              <div className="space-y-4">
                {eventsPending ? (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="skeleton h-48 rounded-2xl" />
                    <div className="skeleton h-48 rounded-2xl" />
                  </div>
                ) : clubEvents.length === 0 ? (
                  <p className="text-base-content/50 italic">
                    <Trans>No events yet.</Trans>
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {clubEvents.map((event) => (
                      <EventSummaryCard
                        key={event.id}
                        href={`/events/p/${event.id}`}
                        imageUrl={
                          event.data.image_id
                            ? getEventImageUrl(event.id)
                            : null
                        }
                        name={event.data.name}
                        publicHosts={event.data.hosts}
                        startsAt={event.data.starts_at}
                        location={event.data.location}
                        compact
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Sidebar */}
        <div className="order-1 space-y-6 lg:order-2 lg:col-span-1">
          {/* Links Section */}
          {club.links && club.links.length > 0 && (
            <div className="card card-border">
              <div className="card-body">
                <h2 className="card-title">
                  <Trans>Resources & Links</Trans>
                </h2>
                <ul className="menu w-full p-0">
                  {club.links.map((link, index) => (
                    <li key={index}>
                      <a
                        href={link.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-3 p-3"
                      >
                        <span
                          className={cn(
                            "text-base-content shrink-0",
                            getLinkIconClass(link.type),
                            "size-5",
                          )}
                        />
                        <span className="text-base-content font-medium">
                          {link.label ? link.label : getLinkLabel(link.type)}
                        </span>
                        <span className="icon-[mdi--open-in-new] text-base-content/30 ml-auto size-4 shrink-0" />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {/* Leader Section */}
          <div className="card card-border">
            <div className="card-body">
              <h2 className="card-title">
                <span className="icon-[mdi--account] size-6" />
                <Trans>Club Leader</Trans>
              </h2>
              {clubLeader ? (
                <div className="space-y-3">
                  {clubLeader.name && (
                    <div className="flex items-start gap-3">
                      <span className="icon-[mdi--account] text-base-content/50 mt-0.5 size-5" />
                      <div>
                        <div className="text-base-content/50 text-sm">
                          <Trans>Name</Trans>
                        </div>
                        <div className="text-base-content font-medium">
                          {clubLeader.name}
                        </div>
                      </div>
                    </div>
                  )}
                  {clubLeader.telegram_alias && (
                    <div className="flex items-start gap-3">
                      <span className="icon-[mdi--telegram] text-base-content/50 mt-0.5 size-5" />
                      <div>
                        <div className="text-base-content/50 text-sm">
                          Telegram
                        </div>
                        <a
                          href={`https://telegram.me/${clubLeader.telegram_alias}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="link link-hover link-primary"
                        >
                          @{clubLeader.telegram_alias}
                        </a>
                      </div>
                    </div>
                  )}
                  {!clubLeader.telegram_alias &&
                    (clubsUser?.role === "admin" ||
                      clubsUser?.leader_in_clubs?.some(
                        (v) => v.id === club.id,
                      )) && (
                      /* Ask leader to connect telegram */
                      <div className="alert alert-warning items-start">
                        <span className="icon-[mdi--alert] size-4" />
                        <span>
                          <Trans>
                            The club leader should connect their Telegram
                            account to InNoHassle using the{" "}
                            <a
                              href="https://innohassle.ru/account/connect-telegram"
                              target="_blank"
                              rel="noopener noreferrer"
                              className="link link-primary"
                            >
                              link
                            </a>
                            .
                          </Trans>
                        </span>
                      </div>
                    )}
                </div>
              ) : (
                <p className="text-base-content/50 italic">
                  <Trans>No leader information available.</Trans>
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
