import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { toEffectiveEvent } from "@/lib/events/effective-event";
import { formatDateNumericLabel, formatTime12 } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function SharePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const shareLink = await db.shareLink.findUnique({
    where: {
      token,
    },
    include: {
      family: {
        include: {
          children: {
            orderBy: {
              name: "asc",
            },
          },
        },
      },
    },
  });

  if (!shareLink || shareLink.revokedAt) {
    notFound();
  }

  const events = await db.event.findMany({
    where: {
      hiddenAt: null,
      child: {
        familyId: shareLink.familyId,
      },
    },
    include: {
      child: true,
      team: true,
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
    take: 20,
  });

  const visibleEvents = events
    .map((event) => ({
      ...event,
      effective: toEffectiveEvent(event),
    }))
    .filter((event) => event.effective.classificationStatus !== "dismissed");

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-6 px-6 py-10 sm:px-10">
      <div className="space-y-3">
        <span className="text-sm font-medium text-[var(--brand)]">Read-only share</span>
        <h1 className="text-4xl font-semibold tracking-tight">
          {shareLink.family.name || "Family"} schedule
        </h1>
        <p className="max-w-3xl text-base leading-7 text-[var(--muted-foreground)]">
          Upcoming events shared through a revokable read-only link.
        </p>
      </div>

      <section className="grid gap-4 sm:grid-cols-2">
        {shareLink.family.children.map((child) => (
          <article
            key={child.id}
            className="rounded-2xl border border-[var(--border)] bg-white p-5 shadow-sm"
          >
            <h2 className="text-lg font-semibold">{child.name}</h2>
            <p className="mt-2 text-sm text-[var(--muted-foreground)]">
              Base colour: {child.baseColour}
            </p>
          </article>
        ))}
      </section>

      <section className="space-y-4">
        {visibleEvents.length === 0 ? (
          <article className="rounded-2xl border border-[var(--border)] bg-white p-6 shadow-sm">
            <p className="text-sm text-[var(--muted-foreground)]">
              No upcoming events available yet.
            </p>
          </article>
        ) : (
          visibleEvents.map((event) => (
            <article
              key={event.id}
              className="rounded-2xl border border-[var(--border)] bg-white p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[var(--surface)] px-3 py-1 text-xs font-medium text-[var(--muted-foreground)]">
                  {event.child.name}
                </span>
                {event.team?.name ? (
                  <span className="rounded-full bg-[var(--surface)] px-3 py-1 text-xs font-medium text-[var(--muted-foreground)]">
                    {event.team.name}
                  </span>
                ) : null}
              </div>
              <h2 className="mt-3 text-lg font-semibold">{event.effective.title}</h2>
              <p className="mt-2 text-sm text-[var(--muted-foreground)]">
                {formatDateNumericLabel(event.effective.date)}
                {event.effective.startTime
                  ? ` · ${formatTime12(event.effective.startTime)}`
                  : " · Time missing"}
                {event.effective.venue ? ` · ${event.effective.venue}` : ""}
              </p>
            </article>
          ))
        )}
      </section>
    </main>
  );
}
