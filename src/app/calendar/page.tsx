import Link from "next/link";
import {
  resolveConflictSelection,
  updateTransportAssignment,
} from "@/app/actions/family";
import { FullCalendarView } from "@/components/calendar/full-calendar-view";
import { db } from "@/lib/db";
import { toEffectiveEvent } from "@/lib/events/effective-event";
import { getOrganisationDisplayName } from "@/lib/organisations";
import { formatDateLabel, formatTime12 } from "@/lib/time";

export const dynamic = "force-dynamic";

function getTransportSummary(event: {
  transport: {
    dropOffContact?: { name: string } | null;
    dropOffFreetext?: string | null;
    pickUpContact?: { name: string } | null;
    pickUpFreetext?: string | null;
  } | null;
}) {
  const dropOff =
    event.transport?.dropOffContact?.name ?? event.transport?.dropOffFreetext ?? null;
  const pickUp =
    event.transport?.pickUpContact?.name ?? event.transport?.pickUpFreetext ?? null;

  if (!dropOff && !pickUp) {
    return "";
  }

  return `Drop-off: ${dropOff ?? "—"} · Pick-up: ${pickUp ?? "—"}`;
}

export default async function CalendarPage() {
  const family = await db.family.findFirst({
    include: {
      sportTypes: {
        orderBy: {
          name: "asc",
        },
      },
    },
  });

  const [contacts, events, hiddenEvents, children, organisations] = await Promise.all([
    db.familyContact.findMany({
      where: {
        familyId: family?.id,
      },
      orderBy: {
        name: "asc",
      },
    }),
    db.event.findMany({
      where: {
        hiddenAt: null,
        child: family ? { familyId: family.id } : undefined,
      },
      include: {
        child: true,
        team: true,
        org: true,
        feed: true,
        override: true,
        transport: {
          include: {
            dropOffContact: true,
            pickUpContact: true,
          },
        },
      },
      orderBy: [
        {
          date: "asc",
        },
        {
          startTime: "asc",
        },
      ],
    }),
    db.event.findMany({
      where: {
        hiddenAt: {
          not: null,
        },
        child: family ? { familyId: family.id } : undefined,
      },
      include: {
        child: true,
        team: true,
        org: true,
        override: true,
      },
      orderBy: [
        {
          hiddenAt: "desc",
        },
        {
          date: "desc",
        },
      ],
    }),
    db.child.findMany({
      where: {
        familyId: family?.id,
      },
      include: {
        teams: {
          include: {
            org: true,
          },
          orderBy: {
            name: "asc",
          },
        },
      },
      orderBy: {
        name: "asc",
      },
    }),
    db.organisation.findMany({
      where: {
        familyId: family?.id,
      },
      orderBy: {
        name: "asc",
      },
      select: {
        id: true,
        name: true,
        contextSport: true,
      },
    }),
  ]);

  const effectiveEvents = events
    .map((event) => ({
      ...event,
      effective: toEffectiveEvent(event),
    }))
    .filter((event) => event.effective.classificationStatus !== "dismissed");
  const effectiveHiddenEvents = hiddenEvents.map((event) => ({
    ...event,
    effective: toEffectiveEvent(event),
  }));

  const unresolvedConflicts = await db.conflict.findMany({
    where: {
      resolvedAt: null,
      child: family ? { familyId: family.id } : undefined,
    },
    include: {
      child: true,
      events: {
        include: {
          event: {
            include: {
              team: true,
              override: true,
            },
          },
        },
      },
    },
    orderBy: {
      createdAt: "asc",
    },
  });
  const prioritizedConflicts = [...unresolvedConflicts].sort((left, right) => {
    const leftPriority = Math.max(
      ...left.events.map(({ event }) => toEffectiveEvent(event).priority ?? 0),
    );
    const rightPriority = Math.max(
      ...right.events.map(({ event }) => toEffectiveEvent(event).priority ?? 0),
    );

    return rightPriority - leftPriority;
  });

  const calendarEvents = effectiveEvents.map((event) => ({
    id: event.id,
    title: event.effective.title,
    start: event.effective.startTime?.toISOString() ?? event.effective.date.toISOString(),
    end:
      event.effective.endTime?.toISOString() ??
      event.effective.startTime?.toISOString() ??
      undefined,
    backgroundColor:
      event.effective.classificationStatus === "unclassified"
        ? "#98a2b3"
        : event.team?.colour ?? event.child.baseColour,
    borderColor: event.child.baseColour,
    textColor: "#ffffff",
    extendedProps: {
      childName: event.child.name,
      teamName: event.team?.name ?? null,
      orgName: event.org ? getOrganisationDisplayName(event.org) : null,
      venue: event.effective.venue ?? null,
      notes: event.effective.notes ?? null,
      sourceLabel: event.feed?.displayName ?? null,
      sport: event.effective.sport ?? null,
      status: event.effective.status,
      classificationStatus: event.effective.classificationStatus,
      incomplete: event.effective.incomplete,
      transportSummary: getTransportSummary(event),
      dropOffContactId: event.transport?.dropOffContactId ?? null,
      dropOffFreetext: event.transport?.dropOffFreetext ?? null,
      pickUpContactId: event.transport?.pickUpContactId ?? null,
      pickUpFreetext: event.transport?.pickUpFreetext ?? null,
      dropOffNotes: event.transport?.dropOffNotes ?? null,
      pickUpNotes: event.transport?.pickUpNotes ?? null,
      bothParentsAttending: event.transport?.bothParentsAttending ?? false,
      type: event.effective.type,
      opponent: event.effective.opponent ?? null,
      venueAddress: event.effective.venueAddress ?? null,
      homeAway: event.effective.homeAway ?? null,
      priority: event.effective.priority ?? null,
      availability: event.effective.availability,
      selected: event.effective.selected,
      childId: event.effective.childId,
      orgId: event.effective.orgId ?? null,
      teamId: event.effective.teamId ?? null,
    },
  }));
  const hiddenCalendarEvents = effectiveHiddenEvents.map((event) => ({
    id: event.id,
    title: event.effective.title,
    start: event.effective.startTime?.toISOString() ?? event.effective.date.toISOString(),
    end:
      event.effective.endTime?.toISOString() ??
      event.effective.startTime?.toISOString() ??
      undefined,
    backgroundColor:
      event.effective.classificationStatus === "unclassified"
        ? "#98a2b3"
        : event.team?.colour ?? event.child.baseColour,
    borderColor: event.child.baseColour,
    textColor: "#ffffff",
    extendedProps: {
      childName: event.child.name,
      teamName: event.team?.name ?? null,
      orgName: event.org ? getOrganisationDisplayName(event.org) : null,
      venue: event.effective.venue ?? null,
      notes: event.effective.notes ?? null,
      sourceLabel: null,
      sport: event.effective.sport ?? null,
      status: event.effective.status,
      classificationStatus: event.effective.classificationStatus,
      incomplete: event.effective.incomplete,
      transportSummary: "",
      dropOffContactId: null,
      dropOffFreetext: null,
      pickUpContactId: null,
      pickUpFreetext: null,
      dropOffNotes: null,
      pickUpNotes: null,
      bothParentsAttending: false,
      type: event.effective.type,
      opponent: event.effective.opponent ?? null,
      venueAddress: event.effective.venueAddress ?? null,
      homeAway: event.effective.homeAway ?? null,
      priority: event.effective.priority ?? null,
      availability: event.effective.availability,
      selected: event.effective.selected,
      childId: event.effective.childId,
      orgId: event.effective.orgId ?? null,
      teamId: event.effective.teamId ?? null,
    },
  }));

  const upcomingEvents = effectiveEvents.filter((event) => event.effective.date >= new Date());

  return (
    <main className="page-shell max-w-7xl">
      <div className="page-hero space-y-3">
        <span className="eyebrow">Calendar</span>
        <h1 className="text-4xl font-semibold tracking-tight">Schedule, transport, and conflicts</h1>
        <p className="max-w-3xl text-base leading-7 text-[var(--muted-foreground)]">
          FullCalendar now renders the real event table, while the side panels handle
          conflict resolution and transport assignments.
        </p>
      </div>

      <section className="grid gap-6 xl:grid-cols-[0.68fr_0.32fr]">
        <div className="surface-panel p-6">
          {calendarEvents.length === 0 ? (
            <div className="soft-panel border-dashed p-6 text-sm text-[var(--muted-foreground)]">
              No events imported yet. Run a configured feed sync from setup.
            </div>
          ) : (
            <FullCalendarView
              events={calendarEvents}
              hiddenEvents={hiddenCalendarEvents}
              calendarChildren={children.map((child) => ({
                id: child.id,
                name: child.name,
                teams: child.teams.map((team) => ({
                  id: team.id,
                  name: team.name,
                  orgId: team.orgId,
                  orgName: getOrganisationDisplayName(team.org),
                  sport: team.sport,
                })),
              }))}
              organisations={organisations.map((organisation) => ({
                id: organisation.id,
                name: getOrganisationDisplayName(organisation),
              }))}
              contacts={contacts.map((contact) => ({
                id: contact.id,
                name: contact.name,
              }))}
              sportOptions={family?.sportTypes.map((sportType) => sportType.name) ?? []}
            />
          )}
        </div>

        <aside className="space-y-6">
          <article className="surface-panel p-6">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-xl font-semibold">Unresolved conflicts</h2>
              <Link className="text-sm font-medium text-[var(--brand)]" href="/queue">
                Queue
              </Link>
            </div>
            <div className="mt-4 space-y-4">
              {prioritizedConflicts.length === 0 ? (
                <p className="text-sm text-[var(--muted-foreground)]">
                  No unresolved conflicts right now.
                </p>
              ) : (
                prioritizedConflicts.map((conflict) => (
                  <form
                    key={conflict.id}
                    action={resolveConflictSelection}
                    className="tint-panel p-4"
                  >
                    <input name="conflictId" type="hidden" value={conflict.id} />
                    <h3 className="font-semibold">{conflict.child.name}</h3>
                    <p className="mt-1 text-sm text-[var(--muted-foreground)]">
                      Pick the event they will attend.
                      {Math.max(
                        ...conflict.events.map(({ event }) => toEffectiveEvent(event).priority ?? 0),
                      ) > 0
                        ? ` Highest priority: ${Math.max(
                            ...conflict.events.map(
                              ({ event }) => toEffectiveEvent(event).priority ?? 0,
                            ),
                          )}`
                        : ""}
                    </p>
                    <div className="mt-4 space-y-2">
                      {conflict.events.map(({ event }) => {
                        const effective = toEffectiveEvent(event);

                        return (
                          <label
                            key={event.id}
                            className="flex items-start gap-3 rounded-xl bg-white/90 px-3 py-2 text-sm shadow-sm"
                          >
                            <input
                              defaultChecked={false}
                              name="resolutionEventId"
                              type="radio"
                              value={event.id}
                            />
                            <span>
                              <span className="block font-medium">{effective.title}</span>
                              <span className="mt-1 block text-xs text-[var(--muted-foreground)]">
                                {formatDateLabel(effective.date)}
                                {effective.startTime
                                  ? ` · ${formatTime12(effective.startTime)}`
                                  : ""}
                                {event.team?.name ? ` · ${event.team.name}` : ""}
                              </span>
                            </span>
                          </label>
                        );
                      })}
                    </div>
                    <button
                      className="primary-action mt-4 h-10 px-4"
                      type="submit"
                    >
                      Resolve conflict
                    </button>
                  </form>
                ))
              )}
            </div>
          </article>

          <article className="surface-panel p-6">
            <h2 className="text-xl font-semibold">Upcoming transport assignments</h2>
            <div className="mt-4 space-y-4">
              {upcomingEvents.slice(0, 6).map((event) => (
                <form
                  key={event.id}
                  action={updateTransportAssignment}
                  className="tint-panel p-4"
                >
                  <input name="eventId" type="hidden" value={event.id} />
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-semibold">{event.effective.title}</h3>
                      <p className="mt-1 text-sm text-[var(--muted-foreground)]">
                        {event.child.name}
                        {event.team?.name ? ` · ${event.team.name}` : ""}
                        {event.effective.startTime
                          ? ` · ${formatTime12(event.effective.startTime)}`
                          : " · Time missing"}
                      </p>
                    </div>
                    <span className="rounded-full bg-white/90 px-3 py-1 text-xs font-medium text-[var(--muted-foreground)] shadow-sm">
                      {event.transport ? "Saved" : "Open"}
                    </span>
                  </div>

                  <div className="mt-4 grid gap-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-2">
                        <label className="text-sm font-medium" htmlFor={`drop-${event.id}`}>
                          Drop-off contact
                        </label>
                        <select
                          className="h-11 w-full rounded-2xl border border-[var(--border)] bg-white px-4"
                          defaultValue={event.transport?.dropOffContactId ?? ""}
                          id={`drop-${event.id}`}
                          name="dropOffContactId"
                        >
                          <option value="">None selected</option>
                          {contacts.map((contact) => (
                            <option key={contact.id} value={contact.id}>
                              {contact.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-medium" htmlFor={`pickup-${event.id}`}>
                          Pick-up contact
                        </label>
                        <select
                          className="h-11 w-full rounded-2xl border border-[var(--border)] bg-white px-4"
                          defaultValue={event.transport?.pickUpContactId ?? ""}
                          id={`pickup-${event.id}`}
                          name="pickUpContactId"
                        >
                          <option value="">None selected</option>
                          {contacts.map((contact) => (
                            <option key={contact.id} value={contact.id}>
                              {contact.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <input
                        className="h-11 rounded-2xl border border-[var(--border)] bg-white px-4"
                        defaultValue={event.transport?.dropOffFreetext ?? ""}
                        name="dropOffFreetext"
                        placeholder="Drop-off free text"
                      />
                      <input
                        className="h-11 rounded-2xl border border-[var(--border)] bg-white px-4"
                        defaultValue={event.transport?.pickUpFreetext ?? ""}
                        name="pickUpFreetext"
                        placeholder="Pick-up free text"
                      />
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <input
                        className="h-11 rounded-2xl border border-[var(--border)] bg-white px-4"
                        defaultValue={event.transport?.dropOffNotes ?? ""}
                        name="dropOffNotes"
                        placeholder="Drop-off notes"
                      />
                      <input
                        className="h-11 rounded-2xl border border-[var(--border)] bg-white px-4"
                        defaultValue={event.transport?.pickUpNotes ?? ""}
                        name="pickUpNotes"
                        placeholder="Pick-up notes"
                      />
                    </div>

                    <label className="flex items-center gap-3 text-sm">
                      <input
                        defaultChecked={event.transport?.bothParentsAttending ?? false}
                        name="bothParentsAttending"
                        type="checkbox"
                      />
                      Both parents watching
                    </label>
                  </div>

                  <button
                    className="primary-action mt-4 h-10 px-4"
                    type="submit"
                  >
                    Save transport
                  </button>
                </form>
              ))}
              {upcomingEvents.length === 0 ? (
                <p className="text-sm text-[var(--muted-foreground)]">
                  No upcoming events yet.
                </p>
              ) : null}
            </div>
          </article>
        </aside>
      </section>
    </main>
  );
}
