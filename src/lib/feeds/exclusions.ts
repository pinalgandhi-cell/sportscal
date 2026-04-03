import type { ExclusionAction } from "@prisma/client";
import { normalizeComparableText } from "@/lib/feeds/normalize";
import type { FeedRuleInput, NormalizedFeedEvent } from "@/lib/feeds/types";

export type ExclusionMatch = {
  event: NormalizedFeedEvent;
  rule: FeedRuleInput;
  action: ExclusionAction;
};

function getComparableValues(
  event: Pick<NormalizedFeedEvent, "title" | "description">,
  matchField: FeedRuleInput["matchField"],
) {
  if (matchField === "title") {
    return [normalizeComparableText(event.title)];
  }

  if (matchField === "description") {
    return [normalizeComparableText(event.description)];
  }

  return [
    normalizeComparableText(event.title),
    normalizeComparableText(event.description),
  ];
}

export function matchesExclusionRule(
  rule: FeedRuleInput,
  event: Pick<NormalizedFeedEvent, "title" | "description">,
) {
  const needle = normalizeComparableText(rule.matchValue);

  if (!needle) {
    return false;
  }

  return getComparableValues(event, rule.matchField).some((value) => {
    if (!value) {
      return false;
    }

    if (rule.matchType === "exact") {
      return value === needle;
    }

    if (rule.matchType === "starts_with") {
      return value.startsWith(needle);
    }

    return value.includes(needle);
  });
}

export function applyExclusionRules<TEvent extends NormalizedFeedEvent>(
  rules: FeedRuleInput[],
  events: TEvent[],
): {
  included: TEvent[];
  excluded: Array<Omit<ExclusionMatch, "event"> & { event: TEvent }>;
} {
  const included: TEvent[] = [];
  const excluded: Array<Omit<ExclusionMatch, "event"> & { event: TEvent }> = [];

  for (const event of events) {
    const matchedRule = rules.find((rule) => matchesExclusionRule(rule, event));

    if (!matchedRule) {
      included.push(event);
      continue;
    }

    excluded.push({
      event,
      rule: matchedRule,
      action: matchedRule.action,
    });
  }

  return {
    included,
    excluded,
  };
}
