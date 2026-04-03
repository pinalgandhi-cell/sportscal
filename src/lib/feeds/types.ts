import type {
  ExclusionAction,
  ExclusionMatchField,
  ExclusionMatchType,
  FeedTopologyType,
  Prisma,
} from "@prisma/client";

export type NormalizedFeedEvent = {
  feedUid: string | null;
  title: string;
  description: string | null;
  date: Date;
  startTime: Date | null;
  endTime: Date | null;
  venue: string | null;
  opponent: string | null;
  notes: string | null;
  rawPayload: Prisma.InputJsonValue;
  sourceUrl: string | null;
  sourceStatus: string | null;
};

export type FeedRuleInput = {
  id: string;
  matchField: ExclusionMatchField;
  matchType: ExclusionMatchType;
  matchValue: string;
  action: ExclusionAction;
};

export type TeamCandidate = {
  id: string;
  orgId: string;
  orgName: string;
  orgContextSport: string;
  childId: string;
  name: string;
  sport: string;
};

export type OrganisationCandidate = {
  id: string;
  name: string;
  contextSport: string;
};

export type FeedClassificationContext = {
  topologyType: FeedTopologyType;
  childId: string;
  orgId: string | null;
  teamId: string | null;
  teams: TeamCandidate[];
  organisations: OrganisationCandidate[];
};

export type FeedSyncClassification =
  | {
      status: "classified";
      childId: string;
      orgId: string | null;
      teamId: string | null;
      sport: string | null;
      reason: string;
    }
  | {
      status: "unclassified";
      childId: string;
      orgId: string | null;
      teamId: null;
      sport: string | null;
      reason: string;
    };
