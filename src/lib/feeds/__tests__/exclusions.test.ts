import { describe, expect, it } from "vitest";
import { applyExclusionRules, matchesExclusionRule } from "@/lib/feeds/exclusions";
import type { FeedRuleInput, NormalizedFeedEvent } from "@/lib/feeds/types";

const sampleEvent: NormalizedFeedEvent = {
  feedUid: "uid-1",
  title: "Lords Youth U13 net session",
  description: "Lana appears in the squad list in error.",
  date: new Date("2026-04-06T18:00:00.000Z"),
  startTime: new Date("2026-04-06T18:00:00.000Z"),
  endTime: new Date("2026-04-06T19:30:00.000Z"),
  venue: "Lords indoor school",
  opponent: null,
  notes: "Bring match shirt",
  rawPayload: {},
  sourceUrl: null,
  sourceStatus: null,
};

describe("feed exclusions", () => {
  it("matches the seeded Lords Youth U13 exclusion rule across title or description", () => {
    const rule: FeedRuleInput = {
      id: "rule-1",
      matchField: "either",
      matchType: "contains",
      matchValue: "U13",
      action: "log",
    };

    expect(matchesExclusionRule(rule, sampleEvent)).toBe(true);
  });

  it("supports exact and starts_with match modes", () => {
    expect(
      matchesExclusionRule(
        {
          id: "rule-exact",
          matchField: "title",
          matchType: "exact",
          matchValue: "lords youth u13 net session",
          action: "silent",
        },
        sampleEvent,
      ),
    ).toBe(true);

    expect(
      matchesExclusionRule(
        {
          id: "rule-starts",
          matchField: "description",
          matchType: "starts_with",
          matchValue: "lana appears",
          action: "log",
        },
        sampleEvent,
      ),
    ).toBe(true);
  });

  it("separates included and excluded events while preserving the matched action", () => {
    const result = applyExclusionRules(
      [
        {
          id: "rule-u13",
          matchField: "either",
          matchType: "contains",
          matchValue: "U13",
          action: "log",
        },
      ],
      [
        sampleEvent,
        {
          ...sampleEvent,
          feedUid: "uid-2",
          title: "Lords Youth U15 batting clinic",
        },
      ],
    );

    expect(result.excluded).toHaveLength(1);
    expect(result.excluded[0]?.action).toBe("log");
    expect(result.included).toHaveLength(1);
    expect(result.included[0]?.title).toContain("U15");
  });
});
