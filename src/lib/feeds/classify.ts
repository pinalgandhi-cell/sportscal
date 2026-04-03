import {
  normalizeComparableText,
  tokenizeComparableText,
} from "@/lib/feeds/normalize";
import { inferLanaClassification } from "@/lib/lana-classification";
import type {
  FeedClassificationContext,
  FeedSyncClassification,
  NormalizedFeedEvent,
  TeamCandidate,
} from "@/lib/feeds/types";

function scoreTeamCandidate(event: NormalizedFeedEvent, team: TeamCandidate) {
  const eventTokens = new Set(
    tokenizeComparableText(`${event.title} ${event.description ?? ""}`),
  );
  const teamTokens = tokenizeComparableText(team.name);

  if (teamTokens.length === 0) {
    return 0;
  }

  let score = 0;

  for (const token of teamTokens) {
    if (eventTokens.has(token)) {
      score += token.length <= 2 ? 8 : 20;
    }
  }

  if (eventTokens.has(normalizeComparableText(team.name))) {
    score += 40;
  }

  return score;
}

function classifyFromLanaHint(
  context: FeedClassificationContext,
  event: NormalizedFeedEvent,
): FeedSyncClassification | null {
  const hint = inferLanaClassification(
    [
      event.title,
      event.description,
      event.notes,
      event.venue,
      event.opponent,
    ]
      .filter(Boolean)
      .join(" "),
  );

  if (!hint) {
    return null;
  }

  const organisation = context.organisations.find(
    (candidate) =>
      candidate.name === hint.orgName && candidate.contextSport === hint.contextSport,
  );

  if (!organisation) {
    return null;
  }

  if (context.topologyType === "club_level" && hint.teamName === null) {
    return null;
  }

  const team =
    hint.teamName === null
      ? null
      : context.teams.find(
          (candidate) =>
            candidate.orgId === organisation.id &&
            candidate.orgName === hint.orgName &&
            candidate.orgContextSport === hint.contextSport &&
            candidate.name === hint.teamName,
        ) ?? null;

  return {
    status: "classified",
    childId: context.childId,
    orgId: organisation.id,
    teamId: team?.id ?? null,
    sport: hint.sport,
    reason: "Matched Lana's organisation/team classification rules.",
  };
}

export function classifyFeedEvent(
  context: FeedClassificationContext,
  event: NormalizedFeedEvent,
): FeedSyncClassification {
  if (context.topologyType === "single_team") {
    return {
      status: "classified",
      childId: context.childId,
      orgId: context.orgId,
      teamId: context.teamId,
      sport: context.teams.find((team) => team.id === context.teamId)?.sport ?? null,
      reason: "Single-team feed auto-assigned from feed configuration.",
    };
  }

  if (context.topologyType === "multi_org") {
    const lanaHintMatch = classifyFromLanaHint(context, event);

    if (lanaHintMatch) {
      return lanaHintMatch;
    }

    return {
      status: "unclassified",
      childId: context.childId,
      orgId: null,
      teamId: null,
      sport: null,
      reason: "Multi-org feeds always enter the classification queue.",
    };
  }

  const scoredCandidates = context.teams
    .map((team) => ({
      team,
      score: scoreTeamCandidate(event, team),
    }))
    .filter((candidate) => candidate.score > 0)
    .sort((left, right) => right.score - left.score);

  const winner = scoredCandidates[0];
  const runnerUp = scoredCandidates[1];

  if (!winner || winner.score < 24) {
    return {
      status: "unclassified",
      childId: context.childId,
      orgId: context.orgId,
      teamId: null,
      sport: null,
      reason: "No strong team-name match found in club-level feed text.",
    };
  }

  if (runnerUp && winner.score - runnerUp.score < 16) {
    return {
      status: "unclassified",
      childId: context.childId,
      orgId: context.orgId,
      teamId: null,
      sport: null,
      reason: "Event text matched multiple teams too closely.",
    };
  }

  return {
    status: "classified",
    childId: context.childId,
    orgId: winner.team.orgId,
    teamId: winner.team.id,
    sport: winner.team.sport,
    reason: "Club-level feed event matched a known team name.",
  };
}
