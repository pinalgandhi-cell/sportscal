import { describe, expect, it } from "vitest";
import { classifyFeedEvent } from "@/lib/feeds/classify";
import type { FeedClassificationContext, NormalizedFeedEvent } from "@/lib/feeds/types";

const baseEvent: NormalizedFeedEvent = {
  feedUid: "event-1",
  title: "Girls U15A v St Pauls",
  description: "School fixture",
  date: new Date("2026-05-01T17:00:00.000Z"),
  startTime: new Date("2026-05-01T17:00:00.000Z"),
  endTime: new Date("2026-05-01T19:00:00.000Z"),
  venue: "School",
  opponent: "St Pauls",
  notes: null,
  rawPayload: {},
  sourceUrl: null,
  sourceStatus: null,
};

describe("feed classification", () => {
  it("auto-assigns single-team feeds", () => {
    const result = classifyFeedEvent(
      {
        topologyType: "single_team",
        childId: "child-1",
        orgId: "org-school",
        teamId: "team-u15a",
        organisations: [
          {
            id: "org-school",
            name: "School",
            contextSport: "Cricket",
          },
        ],
        teams: [
          {
            id: "team-u15a",
            orgId: "org-school",
            orgName: "School",
            orgContextSport: "Cricket",
            childId: "child-1",
            name: "Girls U15A",
            sport: "Cricket",
          },
        ],
      },
      baseEvent,
    );

    expect(result.status).toBe("classified");
    expect(result.teamId).toBe("team-u15a");
  });

  it("leaves multi-org feeds unclassified", () => {
    const result = classifyFeedEvent(
      {
        topologyType: "multi_org",
        childId: "child-1",
        orgId: null,
        teamId: null,
        organisations: [],
        teams: [],
      },
      baseEvent,
    );

    expect(result.status).toBe("unclassified");
    expect(result.orgId).toBeNull();
  });

  it("classifies club-level events when one team is a clear winner", () => {
    const context: FeedClassificationContext = {
      topologyType: "club_level",
      childId: "child-1",
      orgId: "org-school",
      teamId: null,
      organisations: [
        {
          id: "org-school",
          name: "School",
          contextSport: "Cricket",
        },
      ],
      teams: [
        {
          id: "team-1",
          orgId: "org-school",
          orgName: "School",
          orgContextSport: "Cricket",
          childId: "child-1",
          name: "Girls 1st XI",
          sport: "Cricket",
        },
        {
          id: "team-2",
          orgId: "org-school",
          orgName: "School",
          orgContextSport: "Cricket",
          childId: "child-1",
          name: "Girls U15A",
          sport: "Cricket",
        },
      ],
    };

    const result = classifyFeedEvent(context, baseEvent);

    expect(result.status).toBe("classified");
    expect(result.teamId).toBe("team-2");
  });

  it("keeps ambiguous club-level events unclassified", () => {
    const result = classifyFeedEvent(
      {
        topologyType: "club_level",
        childId: "child-1",
        orgId: "org-ealing",
        teamId: null,
        organisations: [
          {
            id: "org-ealing",
            name: "Ealing CC",
            contextSport: "Cricket",
          },
        ],
        teams: [
          {
            id: "team-a",
            orgId: "org-ealing",
            orgName: "Ealing CC",
            orgContextSport: "Cricket",
            childId: "child-1",
            name: "Girls U15A",
            sport: "Cricket",
          },
          {
            id: "team-b",
            orgId: "org-ealing",
            orgName: "Ealing CC",
            orgContextSport: "Cricket",
            childId: "child-1",
            name: "Girls U15B",
            sport: "Cricket",
          },
        ],
      },
      {
        ...baseEvent,
        title: "Girls U15 training block",
        description: "Ealing CC all-girls programme",
      },
    );

    expect(result.status).toBe("unclassified");
  });

  it("auto-classifies multi-org Middlesex events using Lana rules", () => {
    const result = classifyFeedEvent(
      {
        topologyType: "multi_org",
        childId: "child-1",
        orgId: null,
        teamId: null,
        organisations: [
          {
            id: "org-middlesex-cricket",
            name: "Middlesex CCC",
            contextSport: "Cricket",
          },
        ],
        teams: [
          {
            id: "team-u15",
            orgId: "org-middlesex-cricket",
            orgName: "Middlesex CCC",
            orgContextSport: "Cricket",
            childId: "child-1",
            name: "U15",
            sport: "Cricket",
          },
        ],
      },
      {
        ...baseEvent,
        title: "Middlesex CCC U15 indoor session",
      },
    );

    expect(result.status).toBe("classified");
    expect(result.orgId).toBe("org-middlesex-cricket");
    expect(result.teamId).toBe("team-u15");
    expect(result.sport).toBe("Cricket");
  });
});
