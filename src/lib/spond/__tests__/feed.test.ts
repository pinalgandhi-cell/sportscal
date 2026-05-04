import { describe, expect, it } from "vitest";
import { isSpondFeedUrl, parseSpondFeedUrl } from "@/lib/spond/feed";

describe("Spond feed URL parsing", () => {
  it("identifies Spond API feed URLs", () => {
    expect(isSpondFeedUrl("spond://events")).toBe(true);
    expect(isSpondFeedUrl("webcal://example.com/spond.ics")).toBe(false);
  });

  it("maps query parameters to Spond event filters", () => {
    const options = parseSpondFeedUrl(
      "spond://events?groupId=group-1&subGroupId=subgroup-1&scheduled=true&includeHidden=1&minStart=2026-05-01T00:00:00.000Z&max=250",
    );

    expect(options).toEqual({
      groupId: "group-1",
      subgroupId: "subgroup-1",
      includeScheduled: true,
      includeHidden: true,
      minStart: new Date("2026-05-01T00:00:00.000Z"),
      maxStart: undefined,
      minEnd: undefined,
      maxEnd: undefined,
      maxEvents: 250,
    });
  });
});
