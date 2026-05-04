import type {
  CalendarFeed,
  Event,
  EventSource,
  FeedSyncStatus,
  Prisma,
  PrismaClient,
} from "@prisma/client";
import { db } from "@/lib/db";
import { recomputeConflictsForChild } from "@/lib/events/conflicts";
import { isEventIncomplete } from "@/lib/events/completeness";
import { classifyFeedEvent } from "@/lib/feeds/classify";
import { applyExclusionRules } from "@/lib/feeds/exclusions";
import { buildEventDedupeKey, normalizeFeedUrl } from "@/lib/feeds/normalize";
import { parseIcalEvents } from "@/lib/feeds/parse-ical";
import type { FeedRuleInput, NormalizedFeedEvent, TeamCandidate } from "@/lib/feeds/types";
import { fetchSpondFeedEvents, isSpondFeedUrl } from "@/lib/spond/feed";

type RawTeamCandidate = {
  id: string;
  orgId: string;
  org: {
    name: string;
    contextSport: string;
  };
  childId: string;
  name: string;
  sport: string;
};

type FeedWithRelations = CalendarFeed & {
  rules: FeedRuleInput[];
  org: {
    id: string;
    name: string;
    contextSport: string;
  } | null;
  team: {
    id: string;
    orgId: string;
    org: {
      name: string;
      contextSport: string;
    };
    childId: string;
    name: string;
    sport: string;
  } | null;
  orgScopes: Array<{
    org: {
      id: string;
      name: string;
      contextSport: string;
    };
  }>;
  child: {
    id: string;
    teams: RawTeamCandidate[];
  };
};

export type FeedSyncSummary = {
  imported: number;
  updated: number;
  excluded: number;
  deduped: number;
  unclassified: number;
  conflictsFound: number;
};

export type PlannedFeedSyncOperation = {
  dedupeKey: string;
  event: NormalizedFeedEvent & {
    classification: ReturnType<typeof classifyFeedEvent>;
    incomplete: boolean;
    sourceStatus: Event["status"];
  };
};

export function planFeedSyncOperations(
  feed: FeedWithRelations,
  events: Array<NormalizedFeedEvent & { sourceStatus: Event["status"] }>,
) {
  const { included, excluded } = applyExclusionRules(feed.rules, events);
  const planned: PlannedFeedSyncOperation[] = [];
  const feedTeam = feed.team
    ? {
        ...feed.team,
        orgName: feed.team.org.name,
        orgContextSport: feed.team.org.contextSport,
      }
    : null;
  const availableTeams: TeamCandidate[] = feed.child.teams.map((team) => ({
    ...team,
    orgName: team.org.name,
    orgContextSport: team.org.contextSport,
  }));

  for (const event of included) {
    const classification = classifyFeedEvent(
      {
        topologyType: feed.topologyType,
        childId: feed.childId,
        orgId: feed.orgId,
        teamId: feed.teamId,
        organisations:
          feed.topologyType === "multi_org"
            ? feed.orgScopes.map((scope) => scope.org)
            : feed.org
              ? [feed.org]
              : [],
        teams:
          feed.topologyType === "single_team" && feedTeam
            ? [feedTeam]
            : availableTeams.filter((team) =>
                feed.orgId ? team.orgId === feed.orgId : true,
              ),
      },
      event,
    );

    planned.push({
      dedupeKey: buildEventDedupeKey(event),
      event: {
        ...event,
        classification,
        incomplete: isEventIncomplete(event),
        sourceStatus: event.sourceStatus,
      },
    });
  }

  return {
    excluded,
    planned,
  };
}

async function fetchFeedBody(url: string) {
  const response = await fetch(normalizeFeedUrl(url), {
    headers: {
      "user-agent": "SportsCal/0.1",
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Feed fetch failed with status ${response.status}`);
  }

  return response.text();
}

async function fetchFeedEvents(feed: FeedWithRelations) {
  if (isSpondFeedUrl(feed.url)) {
    return fetchSpondFeedEvents(feed.url);
  }

  const icsBody = await fetchFeedBody(feed.url);
  return parseIcalEvents(icsBody);
}

export async function syncFeed(
  feedId: string,
  prisma: PrismaClient = db,
): Promise<FeedSyncSummary> {
  const feed = await prisma.calendarFeed.findUnique({
    where: {
      id: feedId,
    },
    include: {
      rules: true,
      org: {
        select: {
          id: true,
          name: true,
          contextSport: true,
        },
      },
      team: {
        select: {
          id: true,
          orgId: true,
          org: {
            select: {
              name: true,
              contextSport: true,
            },
          },
          childId: true,
          name: true,
          sport: true,
        },
      },
      orgScopes: {
        select: {
          org: {
            select: {
              id: true,
              name: true,
              contextSport: true,
            },
          },
        },
      },
      child: {
        select: {
          id: true,
          teams: {
            select: {
              id: true,
              orgId: true,
              org: {
                select: {
                  name: true,
                  contextSport: true,
                },
              },
              childId: true,
              name: true,
              sport: true,
            },
          },
        },
      },
    },
  });

  if (!feed) {
    throw new Error(`Feed ${feedId} not found`);
  }

  try {
    await prisma.calendarFeed.update({
      where: {
        id: feedId,
      },
      data: {
        syncStatus: "pending",
        lastSyncError: null,
      },
    });

    const parsedEvents = await fetchFeedEvents(feed as FeedWithRelations);
    const { planned, excluded } = planFeedSyncOperations(
      feed as FeedWithRelations,
      parsedEvents,
    );

    let imported = 0;
    let updated = 0;
    let deduped = 0;
    let unclassified = 0;

    await prisma.$transaction(async (tx) => {
      for (const match of excluded.filter((item) => item.action === "log")) {
        await tx.excludedEventLog.create({
          data: {
            feedId: feed.id,
            feedUid: match.event.feedUid,
            rawTitle: match.event.title,
            eventDate: match.event.date,
            rawPayload: match.event.rawPayload,
            exclusionRuleId: match.rule.id,
          },
        });
      }

      for (const operation of planned) {
        const existing = await tx.event.findUnique({
          where: {
            feedId_dedupeKey: {
              feedId: feed.id,
              dedupeKey: operation.dedupeKey,
            },
          },
          include: {
            override: true,
          },
        });

        if (existing?.override) {
          deduped += 1;
          continue;
        }

        const classificationStatus =
          operation.event.classification.status === "classified"
            ? "classified"
            : "unclassified";

        const data: Prisma.EventUncheckedCreateInput = {
          childId: operation.event.classification.childId,
          teamId: operation.event.classification.teamId,
          orgId: operation.event.classification.orgId,
          feedId: feed.id,
          type: "other" as const,
          date: operation.event.date,
          startTime: operation.event.startTime,
          endTime: operation.event.endTime,
          opponent: operation.event.opponent,
          venue: operation.event.venue,
          venueAddress: null,
          homeAway: null,
          sport: operation.event.classification.sport,
          title: operation.event.title,
          notes: operation.event.notes,
          source: "feed" as EventSource,
          feedUid: operation.event.feedUid,
          dedupeKey: operation.dedupeKey,
          status: operation.event.sourceStatus,
          classificationStatus,
          selected: "unknown" as const,
          availability: "unknown" as const,
          incomplete: operation.event.incomplete,
        };

        if (!existing) {
          await tx.event.create({
            data,
          });
          imported += 1;
        } else {
          await tx.event.update({
            where: {
              id: existing.id,
            },
            data,
          });
          updated += 1;
        }

        if (operation.event.classification.status === "unclassified") {
          unclassified += 1;
        }
      }

      await tx.calendarFeed.update({
        where: {
          id: feed.id,
        },
        data: {
          lastSyncedAt: new Date(),
          syncStatus: "success",
          lastSyncError: null,
        },
      });
    });

    const conflictsFound = await recomputeConflictsForChild(feed.childId, prisma);

    return {
      imported,
      updated,
      excluded: excluded.length,
      deduped,
      unclassified,
      conflictsFound,
    };
  } catch (error) {
    await prisma.calendarFeed.update({
      where: {
        id: feedId,
      },
      data: {
        syncStatus: "error" as FeedSyncStatus,
        lastSyncError: error instanceof Error ? error.message : "Unknown sync error",
      },
    });

    throw error;
  }
}
