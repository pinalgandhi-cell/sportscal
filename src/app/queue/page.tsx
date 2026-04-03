import {
  classifyAllRecognizedQueueEvents,
  classifyQueueEvent,
  dismissQueueEvent,
} from "@/app/actions/family";
import { db } from "@/lib/db";
import { toEffectiveEvent } from "@/lib/events/effective-event";
import { inferLanaClassification } from "@/lib/lana-classification";
import { getOrganisationDisplayName } from "@/lib/organisations";
import { formatDateNumericLabel, formatTime12 } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function QueuePage() {
  const family = await db.family.findFirst({
    include: {
      sportTypes: {
        orderBy: {
          name: "asc",
        },
      },
    },
  });
  const events = await db.event.findMany({
    where: {
      classificationStatus: "unclassified",
      hiddenAt: null,
      child: family ? { familyId: family.id } : undefined,
    },
    include: {
      child: true,
      feed: true,
      override: true,
    },
    orderBy: [
      {
        date: "asc",
      },
      {
        startTime: "asc",
      },
    ],
  });

  const effectiveEvents = events
    .map((event) => ({
      ...event,
      effective: toEffectiveEvent(event),
    }))
    .filter((event) => event.effective.classificationStatus === "unclassified");
  const recognizedEventCount = effectiveEvents.filter((event) =>
    Boolean(
      inferLanaClassification(
        [
          event.effective.title,
          event.effective.notes,
          event.effective.venue,
          event.effective.opponent,
        ]
          .filter(Boolean)
          .join(" "),
      ),
    ),
  ).length;

  const teams = await db.team.findMany({
    where: family
      ? {
          child: {
            familyId: family.id,
          },
        }
      : undefined,
    include: {
      child: true,
      org: true,
    },
    orderBy: [
      {
        child: {
          name: "asc",
        },
      },
      {
        name: "asc",
      },
    ],
  });
  const children = await db.child.findMany({
    where: {
      familyId: family?.id,
    },
    orderBy: {
      name: "asc",
    },
  });
  const organisations = await db.organisation.findMany({
    where: {
      familyId: family?.id,
    },
    orderBy: {
      name: "asc",
    },
  });

  return (
    <main className="page-shell max-w-5xl">
      <div className="page-hero space-y-3">
        <span className="eyebrow">Classification queue</span>
        <h1 className="text-4xl font-semibold tracking-tight">Unclassified feed triage</h1>
        <p className="max-w-3xl text-base leading-7 text-[var(--muted-foreground)]">
          Multi-org feeds land here automatically, and club-level feeds land here
          when team matching is ambiguous. Classification is stored as an event override
          so it survives future feed syncs.
        </p>
        {recognizedEventCount > 0 ? (
          <form action={classifyAllRecognizedQueueEvents} className="pt-2">
            <button
              className="primary-action h-11 px-5"
              type="submit"
            >
              Auto-classify {recognizedEventCount} recognised Lana event
              {recognizedEventCount === 1 ? "" : "s"}
            </button>
          </form>
        ) : null}
      </div>

      {effectiveEvents.length === 0 ? (
        <section className="surface-panel p-8 text-center">
          <h2 className="text-xl font-semibold">No events need classifying</h2>
          <p className="mt-3 text-sm leading-6 text-[var(--muted-foreground)]">
            Run a feed sync from the setup page to pull events into the queue, or
            keep your feed URLs blank until you are ready.
          </p>
        </section>
      ) : (
        <section className="space-y-4">
          {effectiveEvents.map((event) => {
            const hint = inferLanaClassification(
              [
                event.effective.title,
                event.effective.notes,
                event.effective.venue,
                event.effective.opponent,
              ]
                .filter(Boolean)
                .join(" "),
            );
            const suggestedOrganisation = hint
              ? organisations.find(
                  (organisation) =>
                    organisation.name === hint.orgName &&
                    organisation.contextSport === hint.contextSport,
                ) ?? null
              : null;
            const fallbackSport =
              event.effective.sport &&
              !family?.sportTypes.some((sportType) => sportType.name === event.effective.sport)
                ? event.effective.sport
                : null;
            const defaultSportValue = hint?.sport ?? event.effective.sport ?? "";

            return (
              <article
                key={event.id}
                className="surface-panel p-6"
              >
                <div className="flex flex-col justify-between gap-4 lg:flex-row">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-[var(--surface)] px-3 py-1 text-xs font-medium text-[var(--muted-foreground)]">
                        {event.child.name}
                      </span>
                      <span className="rounded-full bg-[var(--surface)] px-3 py-1 text-xs font-medium text-[var(--muted-foreground)]">
                        {event.feed?.displayName ?? "Manual import"}
                      </span>
                    </div>
                    <h2 className="text-xl font-semibold">{event.effective.title}</h2>
                    <p className="text-sm text-[var(--muted-foreground)]">
                      {formatDateNumericLabel(event.effective.date)} ·{" "}
                      {event.effective.startTime
                        ? formatTime12(event.effective.startTime)
                        : "Time missing"}
                      {event.effective.venue ? ` · ${event.effective.venue}` : ""}
                    </p>
                    <p className="text-sm leading-6 text-[var(--muted-foreground)]">
                      {event.effective.notes ?? "No additional notes from the source feed."}
                    </p>
                    {hint && suggestedOrganisation ? (
                      <p className="text-sm font-medium text-[var(--brand)]">
                        Suggested classification: {getOrganisationDisplayName(suggestedOrganisation)}
                        {" · "}
                        {hint.sport}
                        {hint.teamName ? ` · ${hint.teamName}` : ""}
                        {hint.type ? ` · ${hint.type}` : ""}
                      </p>
                    ) : null}
                  </div>

                  <div className="grid gap-3 sm:min-w-80">
                    <form action={classifyQueueEvent} className="tint-panel grid gap-3 p-4">
                      <input name="eventId" type="hidden" value={event.id} />
                      <label className="text-sm font-medium" htmlFor={`team-${event.id}`}>
                        Assign to team
                      </label>
                      <select
                        className="h-11 rounded-2xl border border-[var(--border)] px-4"
                        defaultValue=""
                        id={`team-${event.id}`}
                        name="teamId"
                      >
                        <option disabled value="">
                          Select a team
                        </option>
                        {children.map((child) => {
                          const childTeams = teams.filter((team) => team.childId === child.id);

                          if (childTeams.length === 0) {
                            return null;
                          }

                          return (
                            <optgroup key={child.id} label={child.name}>
                              {childTeams.map((team) => (
                                <option key={team.id} value={team.id}>
                                  {getOrganisationDisplayName(team.org)} · {team.name}
                                </option>
                              ))}
                            </optgroup>
                          );
                        })}
                      </select>
                      <p className="text-xs text-[var(--muted-foreground)]">
                        Or classify without an existing team:
                      </p>
                      <select
                        className="h-11 rounded-2xl border border-[var(--border)] px-4"
                        defaultValue={suggestedOrganisation?.id ?? ""}
                        name="orgId"
                      >
                        <option value="">Select organisation</option>
                        {organisations.map((organisation) => (
                          <option key={organisation.id} value={organisation.id}>
                            {getOrganisationDisplayName(organisation)}
                          </option>
                        ))}
                      </select>
                      <select
                        className="h-11 rounded-2xl border border-[var(--border)] px-4"
                        defaultValue={event.childId}
                        name="childId"
                      >
                        {children.map((child) => (
                          <option key={child.id} value={child.id}>
                            {child.name}
                          </option>
                        ))}
                      </select>
                      <input
                        className="h-11 rounded-2xl border border-[var(--border)] px-4"
                        name="newTeamName"
                        placeholder="Create new team name (optional)"
                      />
                      <select
                        className="h-11 rounded-2xl border border-[var(--border)] px-4"
                        defaultValue={defaultSportValue}
                        name="sport"
                      >
                        <option value="">Select sport</option>
                        {family?.sportTypes.map((sportType) => (
                          <option key={sportType.id} value={sportType.name}>
                            {sportType.name}
                          </option>
                        ))}
                        {fallbackSport ? <option value={fallbackSport}>{fallbackSport}</option> : null}
                      </select>
                      <input
                        className="h-11 rounded-2xl border border-[var(--border)] px-4"
                        name="customSport"
                        placeholder="If not listed, enter a new sport"
                      />
                      <button
                        className="primary-action h-11 px-5"
                        type="submit"
                      >
                        Classify event
                      </button>
                    </form>

                    <form action={dismissQueueEvent}>
                      <input name="eventId" type="hidden" value={event.id} />
                      <button
                        className="secondary-action h-11 px-5"
                        type="submit"
                      >
                        Dismiss from queue
                      </button>
                    </form>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </main>
  );
}
