import { describe, expect, it } from "vitest";
import { buildEventDedupeKey } from "@/lib/feeds/normalize";
import { planFeedSyncOperations } from "@/lib/feeds/sync-feed";
import type { NormalizedFeedEvent } from "@/lib/feeds/types";

const feed = {
  id: "feed-1",
  childId: "child-1",
  orgId: "org-school",
  teamId: "team-u15a",
  topologyType: "single_team",
  url: "webcal://example.com/feed.ics",
  providerLabel: "SchoolsSports",
  displayName: "School — Girls U15A",
  syncFrequency: 60,
  lastSyncedAt: null,
  syncStatus: "idle",
  lastSyncError: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  rules: [],
  org: {
    id: "org-school",
    name: "School",
    contextSport: "Cricket",
  },
  team: {
    id: "team-u15a",
    orgId: "org-school",
    org: {
      name: "School",
      contextSport: "Cricket",
    },
    childId: "child-1",
    name: "Girls U15A",
    sport: "Cricket",
  },
  orgScopes: [],
  child: {
    id: "child-1",
    teams: [
      {
        id: "team-u15a",
        orgId: "org-school",
        org: {
          name: "School",
          contextSport: "Cricket",
        },
        childId: "child-1",
        name: "Girls U15A",
        sport: "Cricket",
      },
    ],
  },
};

const event: NormalizedFeedEvent & { sourceStatus: "confirmed" } = {
  feedUid: "ical-uid-1",
  title: "Girls U15A fixture v St Pauls",
  description: "Confirmed fixture",
  date: new Date("2026-05-04T16:30:00.000Z"),
  startTime: new Date("2026-05-04T16:30:00.000Z"),
  endTime: new Date("2026-05-04T18:30:00.000Z"),
  venue: "School",
  opponent: "St Pauls",
  notes: "Bring spikes",
  rawPayload: {},
  sourceUrl: null,
  sourceStatus: "confirmed",
};

describe("feed sync planning", () => {
  it("uses iCal UID as the primary dedupe key", () => {
    expect(buildEventDedupeKey(event)).toBe("ical-uid-1");
  });

  it("falls back to a stable hash when no UID exists", () => {
    const dedupeKey = buildEventDedupeKey({
      ...event,
      feedUid: null,
    });

    expect(dedupeKey).toHaveLength(64);
  });

  it("marks single-team events classified and complete when fields are present", () => {
    const result = planFeedSyncOperations(feed, [event]);

    expect(result.excluded).toHaveLength(0);
    expect(result.planned).toHaveLength(1);
    expect(result.planned[0]?.event.classification.status).toBe("classified");
    expect(result.planned[0]?.event.incomplete).toBe(false);
  });

  it("keeps unclassified counts available for queueing", () => {
    const result = planFeedSyncOperations(
      {
        ...feed,
        teamId: null,
        topologyType: "multi_org",
        orgId: null,
        org: null,
        orgScopes: [],
      },
      [event],
    );

    expect(result.planned[0]?.event.classification.status).toBe("unclassified");
  });
});
