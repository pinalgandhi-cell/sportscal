import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  CarFront,
  Download,
  FlagTriangleRight,
  ShieldCheck,
} from "lucide-react";
import { DashboardSummary } from "@/components/dashboard/dashboard-summary";
import { db } from "@/lib/db";
import {
  buildDashboardSnapshot,
  groupEventsByDayLabel,
} from "@/lib/events/dashboard";
import { toEffectiveEvent } from "@/lib/events/effective-event";
import { formatTime12 } from "@/lib/time";

export const dynamic = "force-dynamic";

const featureCards = [
  {
    title: "Multi-team family calendar",
    description:
      "See Lana, Alessia, school, club, county, and academy events together in one colour-coded calendar.",
    icon: CalendarDays,
  },
  {
    title: "Feed triage and exclusions",
    description:
      "Import webcal/iCal feeds, exclude noisy events like stray U13 fixtures, and queue the rest for classification.",
    icon: FlagTriangleRight,
  },
  {
    title: "Transport planning",
    description:
      "Track separate drop-off and pick-up responsibilities, spectator attendance, and weekly transport gaps.",
    icon: CarFront,
  },
  {
    title: "Family sharing",
    description:
      "Keep parents and grandparents aligned with role-based access and revokable read-only sharing.",
    icon: ShieldCheck,
  },
] as const;

export default async function HomePage() {
  const family = await db.family.findFirst({
    include: {
      children: {
        orderBy: {
          name: "asc",
        },
      },
    },
  });

  const events = await db.event.findMany({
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
  });

  const effectiveEvents = events
    .map((event) => ({
      ...event,
      effective: toEffectiveEvent(event),
    }))
    .filter((event) => event.effective.classificationStatus !== "dismissed");

  const conflicts = await db.conflict.findMany({
    where: {
      resolvedAt: null,
      child: family ? { familyId: family.id } : undefined,
    },
  });

  const snapshot = buildDashboardSnapshot(
    effectiveEvents.map((event) => ({
      id: event.id,
      childName: event.child.name,
      title: event.effective.title,
      date: event.effective.date,
      startTime: event.effective.startTime,
      endTime: event.effective.endTime,
      incomplete: event.effective.incomplete,
      classificationStatus: event.effective.classificationStatus,
      hasTransport:
        Boolean(event.transport?.dropOffContactId) ||
        Boolean(event.transport?.dropOffFreetext) ||
        Boolean(event.transport?.pickUpContactId) ||
        Boolean(event.transport?.pickUpFreetext),
    })),
    conflicts.length,
  );

  const thisWeekGroups = groupEventsByDayLabel(
    effectiveEvents
      .filter((event) => {
        const now = new Date();
        const today = new Date(now);
        today.setHours(0, 0, 0, 0);
        const inOneWeek = new Date(now);
        inOneWeek.setDate(now.getDate() + 7);

        return event.effective.date >= today && event.effective.date <= inOneWeek;
      })
      .map((event) => ({
        id: event.id,
        title: event.effective.title,
        date: event.effective.date,
        startTime: event.effective.startTime,
        childName: event.child.name,
        teamName: event.team?.name ?? null,
        classificationStatus: event.effective.classificationStatus,
      })),
  );

  return (
    <main className="page-shell max-w-7xl lg:px-12">
      <section className="page-hero grid gap-10 lg:grid-cols-[1.3fr_0.9fr]">
        <div className="space-y-6">
          <span className="eyebrow">
            SportsCal dashboard
          </span>
          <div className="space-y-4">
            <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-[var(--foreground)] sm:text-5xl">
              Family sports scheduling for the real multi-club chaos.
            </h1>
            <p className="max-w-2xl text-lg leading-8 text-[var(--muted-foreground)]">
              Built for households managing overlapping cricket, football, school,
              county, and academy commitments across multiple children.
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link
              className="primary-action text-white"
              href="/calendar"
            >
              Open calendar
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              className="secondary-action"
              href="/api/export/ical"
            >
              <Download className="h-4 w-4" />
              Export iCal
            </a>
          </div>
        </div>
        <div className="tint-panel p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            {featureCards.map(({ title, description, icon: Icon }) => (
              <article
                key={title}
                className="soft-panel p-4"
              >
                <Icon className="mb-3 h-5 w-5 text-[var(--brand)]" />
                <h2 className="text-base font-semibold text-[var(--foreground)]">
                  {title}
                </h2>
                <p className="mt-2 text-sm leading-6 text-[var(--muted-foreground)]">
                  {description}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <DashboardSummary snapshot={snapshot} />

      <section className="grid gap-6 lg:grid-cols-[0.68fr_0.32fr]">
        <article className="surface-panel p-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold">This week at a glance</h2>
              <p className="mt-1 text-sm text-[var(--muted-foreground)]">
                Upcoming events grouped by day.
              </p>
            </div>
            <Link className="text-sm font-medium text-[var(--brand)]" href="/calendar">
              View full calendar
            </Link>
          </div>
          <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {thisWeekGroups.length === 0 ? (
              <div className="soft-panel border-dashed p-6 text-sm text-[var(--muted-foreground)]">
                No events this week yet.
              </div>
            ) : (
              thisWeekGroups.map((group) => (
                <article
                  key={group.label}
                  className="tint-panel p-4"
                >
                  <h3 className="text-sm font-semibold uppercase tracking-[0.14em] text-[var(--muted-foreground)]">
                    {group.label}
                  </h3>
                  <ul className="mt-4 space-y-3">
                    {group.events.map((event) => (
                      <li key={event.id} className="rounded-xl bg-white/90 px-3 py-2 text-sm shadow-sm">
                        <div className="font-medium">{event.title}</div>
                        <div className="mt-1 text-xs text-[var(--muted-foreground)]">
                          {event.childName}
                          {event.teamName ? ` · ${event.teamName}` : ""}
                          {event.startTime
                            ? ` · ${formatTime12(event.startTime)}`
                            : " · Time missing"}
                          {event.classificationStatus === "unclassified"
                            ? " · needs classification"
                            : ""}
                        </div>
                      </li>
                    ))}
                  </ul>
                </article>
              ))
            )}
          </div>
        </article>

        <aside className="space-y-6">
          <article className="surface-panel p-6">
            <h2 className="text-xl font-semibold">Next event per child</h2>
            <div className="mt-4 space-y-4">
              {snapshot.nextEvents.map((event) => (
                <div key={event.childName} className="tint-panel p-4">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-semibold">{event.childName}</h3>
                    <span className="rounded-full bg-white/90 px-3 py-1 text-xs font-medium text-[var(--muted-foreground)] shadow-sm">
                      {event.transportReady ? "Transport ready" : "Transport gap"}
                    </span>
                  </div>
                  <p className="mt-2 text-sm">{event.title}</p>
                  <p className="mt-1 text-sm text-[var(--muted-foreground)]">
                    {event.when}
                  </p>
                </div>
              ))}
              {snapshot.nextEvents.length === 0 ? (
                <p className="text-sm text-[var(--muted-foreground)]">
                  No upcoming events yet.
                </p>
              ) : null}
            </div>
          </article>

          <article className="surface-panel p-6">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-600" />
              <h2 className="text-xl font-semibold">Attention needed</h2>
            </div>
            <ul className="mt-4 space-y-3 text-sm text-[var(--muted-foreground)]">
              <li>{snapshot.unresolvedConflictCount} unresolved conflicts</li>
              <li>{snapshot.unclassifiedCount} events waiting in the queue</li>
              <li>{snapshot.incompleteCount} incomplete events</li>
              <li>{snapshot.transportGapCount} events without transport</li>
            </ul>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                className="primary-action h-10 px-4 text-white"
                href="/queue"
              >
                Open queue
              </Link>
              <Link
                className="secondary-action h-10 px-4"
                href="/settings"
              >
                Manage sharing
              </Link>
            </div>
          </article>
        </aside>
      </section>
    </main>
  );
}
