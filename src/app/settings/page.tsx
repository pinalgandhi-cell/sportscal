import {
  addSportType,
  createCalendarFeed,
  createShareLink,
  deleteSportType,
  revokeShareLink,
  syncConfiguredFeeds,
} from "@/app/actions/family";
import { db } from "@/lib/db";
import { getOrganisationDisplayName } from "@/lib/organisations";

export const dynamic = "force-dynamic";

export default async function SettingsPage({
  searchParams,
}: {
  searchParams?: Promise<{ feedError?: string }>;
}) {
  const resolvedSearchParams = (await searchParams) ?? {};
  const feedError = resolvedSearchParams.feedError;
  const family = await db.family.findFirst({
    include: {
      children: {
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
      },
      organisations: {
        include: {
          sportLinks: {
            include: {
              sportType: true,
            },
          },
        },
        orderBy: {
          name: "asc",
        },
      },
      contacts: true,
      shareLinks: true,
      sportTypes: {
        orderBy: {
          name: "asc",
        },
      },
      members: {
        include: {
          user: true,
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

  const appUrl = process.env.APP_URL?.replace(/\/$/, "") ?? "";

  return (
    <main className="page-shell max-w-5xl">
      <div className="page-hero space-y-3">
        <span className="eyebrow">Settings</span>
        <h1 className="text-4xl font-semibold tracking-tight">Family configuration</h1>
      </div>

      <section className="grid gap-4 sm:grid-cols-2">
        <article className="surface-panel p-5">
          <h2 className="text-base font-semibold">Children and teams</h2>
          <div className="mt-4 space-y-4">
            {family.children.map((child) => (
              <div key={child.id} className="tint-panel p-4">
                <h3 className="font-semibold">{child.name}</h3>
                <p className="mt-1 text-sm text-[var(--muted-foreground)]">
                  Base colour: {child.baseColour}
                </p>
                <ul className="mt-3 space-y-2 text-sm text-[var(--muted-foreground)]">
                  {child.teams.map((team) => (
                    <li key={team.id}>
                      {team.name} · {team.sport} · {getOrganisationDisplayName(team.org)}
                    </li>
                  ))}
                  {child.teams.length === 0 ? <li>No teams configured yet.</li> : null}
                </ul>
              </div>
            ))}
          </div>
        </article>

        <article className="surface-panel p-5">
          <h2 className="text-base font-semibold">Organisations</h2>
          <div className="mt-4 space-y-4">
            {family.organisations.map((organisation) => (
              <div key={organisation.id} className="tint-panel p-4">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-semibold">{getOrganisationDisplayName(organisation)}</h3>
                  <span className="rounded-full bg-white/90 px-3 py-1 text-xs font-medium text-[var(--muted-foreground)] shadow-sm">
                    {organisation.type}
                  </span>
                </div>
                <p className="mt-2 text-sm text-[var(--muted-foreground)]">
                  Sports:{" "}
                  {organisation.sportLinks.length > 0
                    ? organisation.sportLinks.map((link) => link.sportType.name).join(", ")
                    : "None linked"}
                </p>
              </div>
            ))}
          </div>
        </article>

        <article className="surface-panel p-5">
          <h2 className="text-base font-semibold">Sports</h2>
          <div className="mt-4 space-y-4">
            <form action={addSportType} className="flex flex-col gap-3 sm:flex-row">
              <input
                className="h-10 flex-1 rounded-full border border-[var(--border)] bg-white px-4 text-sm"
                name="name"
                placeholder="Add sport, e.g. Gymnastics"
              />
              <button
                className="inline-flex h-10 items-center justify-center rounded-full bg-[var(--foreground)] px-4 text-sm font-semibold text-white"
                type="submit"
              >
                Add sport
              </button>
            </form>
            <div className="space-y-3">
              {family.sportTypes.map((sportType) => (
                <div
                  key={sportType.id}
                  className="tint-panel flex items-center justify-between gap-3 p-4"
                >
                  <span className="font-medium">{sportType.name}</span>
                  <form action={deleteSportType}>
                    <input name="sportTypeId" type="hidden" value={sportType.id} />
                    <button
                      className="secondary-action h-9 px-3 text-xs"
                      type="submit"
                    >
                      Remove
                    </button>
                  </form>
                </div>
              ))}
            </div>
          </div>
        </article>

        <article className="surface-panel p-5">
          <h2 className="text-base font-semibold">Calendar feeds</h2>
          {feedError ? (
            <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
              {feedError}
            </div>
          ) : null}
          <form action={createCalendarFeed} className="tint-panel mt-4 grid gap-3 p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                className="h-10 rounded-full border border-[var(--border)] bg-white px-4 text-sm"
                name="displayName"
                placeholder="Display name"
                required
              />
              <input
                className="h-10 rounded-full border border-[var(--border)] bg-white px-4 text-sm"
                name="providerLabel"
                placeholder="Provider, e.g. Pitchero"
                required
              />
            </div>
            <input
              className="h-10 rounded-full border border-[var(--border)] bg-white px-4 text-sm"
              name="url"
              placeholder="webcal://... or spond://events?max=100"
              required
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <select
                className="h-10 rounded-full border border-[var(--border)] bg-white px-4 text-sm"
                name="topologyType"
                required
              >
                <option value="">Select topology</option>
                <option value="single_team">Single-team</option>
                <option value="club_level">Club-level</option>
                <option value="multi_org">Multi-org</option>
              </select>
              <select
                className="h-10 rounded-full border border-[var(--border)] bg-white px-4 text-sm"
                name="childId"
                required
              >
                <option value="">Select child</option>
                {family.children.map((child) => (
                  <option key={child.id} value={child.id}>
                    {child.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <select
                className="h-10 rounded-full border border-[var(--border)] bg-white px-4 text-sm"
                name="orgId"
              >
                <option value="">Organisation (optional for multi-org)</option>
                {family.organisations.map((organisation) => (
                  <option key={organisation.id} value={organisation.id}>
                    {getOrganisationDisplayName(organisation)}
                  </option>
                ))}
              </select>
              <select
                className="h-10 rounded-full border border-[var(--border)] bg-white px-4 text-sm"
                name="teamId"
              >
                <option value="">Team (required for single-team)</option>
                {family.children.flatMap((child) =>
                  child.teams.map((team) => (
                    <option key={team.id} value={team.id}>
                      {child.name} · {team.name} · {getOrganisationDisplayName(team.org)}
                    </option>
                  )),
                )}
              </select>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                className="primary-action h-10 px-4"
                type="submit"
              >
                Add feed
              </button>
              <span className="text-xs text-[var(--muted-foreground)]">
                Topology is required. Use single-team for one team, club-level for one organisation with many teams, and multi-org when one URL mixes organisations. Spond API feeds use SPOND_USERNAME and SPOND_PASSWORD from the environment.
              </span>
            </div>
          </form>
          <form action={syncConfiguredFeeds} className="mt-4">
            <button
              className="secondary-action h-10 px-4"
              type="submit"
            >
              Run feed sync now
            </button>
          </form>
          <div className="mt-4 space-y-4">
            {feeds.map((feed) => (
              <div key={feed.id} className="tint-panel p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="font-semibold">{feed.displayName}</h3>
                    <p className="mt-1 text-sm text-[var(--muted-foreground)]">
                      {feed.child.name}
                      {feed.org ? ` · ${getOrganisationDisplayName(feed.org)}` : ""} ·{" "}
                      {feed.topologyType.replaceAll("_", " ")}
                    </p>
                  </div>
                  <span className="rounded-full bg-white/90 px-3 py-1 text-xs font-medium text-[var(--muted-foreground)] shadow-sm">
                    {feed.syncStatus}
                  </span>
                </div>
                <p className="mt-2 text-sm text-[var(--muted-foreground)]">
                  {feed.rules.length} exclusion rule{feed.rules.length === 1 ? "" : "s"} active
                  {feed.excludedEvents.length > 0
                    ? ` · ${feed.excludedEvents.length} logged exclusion${feed.excludedEvents.length === 1 ? "" : "s"}`
                    : ""}
                </p>
                <p className="mt-2 text-sm text-[var(--muted-foreground)]">
                  Last synced:{" "}
                  {feed.lastSyncedAt
                    ? feed.lastSyncedAt.toLocaleString()
                    : "Not synced yet"}
                </p>
                {feed.lastSyncError ? (
                  <p className="mt-2 text-sm text-[var(--danger)]">
                    Last error: {feed.lastSyncError}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        </article>

        <article className="surface-panel p-5">
          <h2 className="text-base font-semibold">Contacts, users, and sharing</h2>
          <div className="mt-4 space-y-5">
            <div>
              <h3 className="text-sm font-semibold uppercase tracking-[0.14em] text-[var(--muted-foreground)]">
                Family contacts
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
                App users
              </h3>
              <ul className="mt-3 space-y-2 text-sm text-[var(--muted-foreground)]">
                {family.members.map((member) => (
                  <li key={member.id}>
                    {member.user.email} — {member.role}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-sm font-semibold uppercase tracking-[0.14em] text-[var(--muted-foreground)]">
                Share links
              </h3>
              <form action={createShareLink} className="mt-3">
                <button
                  className="primary-action h-10 px-4"
                  type="submit"
                >
                  Generate read-only link
                </button>
              </form>
              <ul className="mt-3 space-y-3 text-sm text-[var(--muted-foreground)]">
                {family.shareLinks.map((link) => (
                  <li key={link.id} className="tint-panel p-3">
                    <div className="break-all">
                      {appUrl ? `${appUrl}/share/${link.token}` : `/share/${link.token}`}
                    </div>
                    <div className="mt-1">
                      {link.revokedAt ? "Revoked" : "Active"}
                    </div>
                    {!link.revokedAt ? (
                      <form action={revokeShareLink} className="mt-3">
                        <input name="shareLinkId" type="hidden" value={link.id} />
                        <button
                          className="secondary-action h-9 px-3 text-xs"
                          type="submit"
                        >
                          Revoke
                        </button>
                      </form>
                    ) : null}
                  </li>
                ))}
                {family.shareLinks.length === 0 ? <li>No share links yet.</li> : null}
              </ul>
              <a
                className="secondary-action mt-4 h-10 px-4"
                href="/api/export/ical"
              >
                Download iCal export
              </a>
            </div>
          </div>
        </article>
      </section>
    </main>
  );
}
