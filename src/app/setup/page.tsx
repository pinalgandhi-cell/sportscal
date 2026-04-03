import { CheckCircle2, CircleAlert, RefreshCw } from "lucide-react";
import { syncConfiguredFeeds, updateFamilySetup } from "@/app/actions/family";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function SetupPage() {
  const family = await db.family.findFirst({
    include: {
      children: {
        orderBy: {
          createdAt: "asc",
        },
      },
      contacts: true,
      organisations: {
        orderBy: {
          name: "asc",
        },
      },
      sportTypes: {
        orderBy: {
          name: "asc",
        },
      },
    },
  });

  const feeds = await db.calendarFeed.findMany({
    where: {
      child: {
        familyId: family?.id,
      },
    },
    include: {
      child: true,
      org: true,
      team: true,
      rules: true,
      excludedEvents: {
        where: {
          restoredAt: null,
        },
      },
    },
    orderBy: {
      displayName: "asc",
    },
  });

  if (!family) {
    return null;
  }

  const configuredFeedCount = feeds.filter((feed) => Boolean(feed.url)).length;

  return (
    <main className="page-shell max-w-5xl">
      <div className="page-hero space-y-3">
        <span className="eyebrow">First-run setup</span>
        <h1 className="text-4xl font-semibold tracking-tight">Seeded family review</h1>
        <p className="max-w-3xl text-base leading-7 text-[var(--muted-foreground)]">
          Confirm names and colours, then trigger the first sync for any configured
          feed URLs. The Lords Youth U13 exclusion rule is already active in seed data.
        </p>
      </div>

      <section className="surface-panel p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold">Family identity</h2>
            <p className="mt-1 text-sm text-[var(--muted-foreground)]">
              This writes into the seeded family and child records.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 rounded-full bg-white/90 px-3 py-2 text-sm text-[var(--muted-foreground)] shadow-sm">
            {family.setupComplete ? (
              <CheckCircle2 className="h-4 w-4 text-[var(--brand)]" />
            ) : (
              <CircleAlert className="h-4 w-4 text-amber-600" />
            )}
            {family.setupComplete ? "Setup marked complete" : "Setup still needs confirmation"}
          </div>
        </div>

        <form action={updateFamilySetup} className="mt-6 space-y-6">
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="familyName">
              Family name
            </label>
            <input
              className="h-11 w-full rounded-2xl border border-[var(--border)] px-4 outline-none transition focus:border-[var(--brand)]"
              defaultValue={family.name}
              id="familyName"
              name="familyName"
              placeholder="Enter family name"
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {family.children.map((child) => (
              <article
                key={child.id}
                className="tint-panel p-4"
              >
                <h3 className="text-base font-semibold">{child.name}</h3>
                <div className="mt-4 space-y-3">
                  <div className="space-y-2">
                    <label className="text-sm font-medium" htmlFor={`child-name-${child.id}`}>
                      Child name
                    </label>
                    <input
                      className="h-11 w-full rounded-2xl border border-[var(--border)] bg-white px-4 outline-none transition focus:border-[var(--brand)]"
                      defaultValue={child.name}
                      id={`child-name-${child.id}`}
                      name={`childName:${child.id}`}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium" htmlFor={`child-colour-${child.id}`}>
                      Base colour
                    </label>
                    <input
                      className="h-11 w-full rounded-2xl border border-[var(--border)] bg-white px-4 outline-none transition focus:border-[var(--brand)]"
                      defaultValue={child.baseColour}
                      id={`child-colour-${child.id}`}
                      name={`childColour:${child.id}`}
                    />
                  </div>
                </div>
              </article>
            ))}
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              className="primary-action h-11 px-5"
              type="submit"
            >
              Save setup details
            </button>
          </div>
        </form>
        <form action={syncConfiguredFeeds} className="mt-3">
          <button
            className="secondary-action h-11 gap-2 px-5"
            type="submit"
          >
            <RefreshCw className="h-4 w-4" />
            Run first sync
          </button>
        </form>
      </section>

      <section className="grid gap-6 md:grid-cols-2">
        <article className="surface-panel p-6">
          <h2 className="text-lg font-semibold">Seeded family details</h2>
          <div className="mt-4 grid gap-6 md:grid-cols-2">
            <div>
              <h3 className="text-sm font-semibold uppercase tracking-[0.14em] text-[var(--muted-foreground)]">
                Contacts
              </h3>
              <ul className="mt-3 space-y-2 text-sm text-[var(--muted-foreground)]">
                {family.contacts.map((contact) => (
                  <li key={contact.id}>
                    {contact.name} — {contact.relationship}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-sm font-semibold uppercase tracking-[0.14em] text-[var(--muted-foreground)]">
                Sports configured
              </h3>
              <ul className="mt-3 space-y-2 text-sm text-[var(--muted-foreground)]">
                {family.sportTypes.map((sport) => (
                  <li key={sport.id}>{sport.name}</li>
                ))}
              </ul>
            </div>
          </div>
        </article>

        <article className="surface-panel p-6">
          <h2 className="text-lg font-semibold">Feeds ready to sync</h2>
          <p className="mt-1 text-sm text-[var(--muted-foreground)]">
            {configuredFeedCount} configured feed
            {configuredFeedCount === 1 ? "" : "s"} with URLs present.
          </p>
          <div className="mt-4 space-y-3">
            {feeds.map((feed) => (
              <div
                key={feed.id}
                className="tint-panel p-4"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-sm font-semibold">{feed.displayName}</h3>
                    <p className="mt-1 text-sm text-[var(--muted-foreground)]">
                      {feed.child.name} · {feed.topologyType.replaceAll("_", " ")} ·{" "}
                      {feed.providerLabel}
                    </p>
                  </div>
                  <span className="rounded-full bg-white/90 px-3 py-1 text-xs font-medium text-[var(--muted-foreground)] shadow-sm">
                    {feed.rules.length} rule{feed.rules.length === 1 ? "" : "s"}
                  </span>
                </div>
                <p className="mt-3 text-sm text-[var(--muted-foreground)]">
                  {feed.url ? "URL configured" : "URL missing in .env"} · status {feed.syncStatus}
                  {feed.excludedEvents.length > 0
                    ? ` · ${feed.excludedEvents.length} excluded event log entr${feed.excludedEvents.length === 1 ? "y" : "ies"}`
                    : ""}
                </p>
              </div>
            ))}
          </div>
        </article>
      </section>

      <section className="surface-panel p-6">
        <div className="grid gap-6 md:grid-cols-2">
          <div>
            <h2 className="text-lg font-semibold">Seeded children</h2>
            <ul className="mt-3 space-y-2 text-sm text-[var(--muted-foreground)]">
              <li>Lana — cricket, football</li>
              <li>Alessia — configured during setup</li>
            </ul>
          </div>
          <div>
            <h2 className="text-lg font-semibold">Seeded feed behaviour</h2>
            <ul className="mt-3 space-y-2 text-sm text-[var(--muted-foreground)]">
              <li>School feeds are single-team.</li>
              <li>Ealing CC and Lords Youth are club-level.</li>
              <li>Spond relay is multi-org and always unclassified.</li>
            </ul>
          </div>
        </div>
      </section>
    </main>
  );
}
