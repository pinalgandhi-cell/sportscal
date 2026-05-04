import { describe, expect, it } from "vitest";
import { mapSpondEventToNormalizedEvent } from "@/lib/spond/mapper";

describe("Spond event mapper", () => {
  it("normalizes Spond events for the existing feed sync pipeline", () => {
    const event = mapSpondEventToNormalizedEvent({
      id: "spond-1",
      heading: "U15A v Ealing CC",
      description: "Bring whites",
      startTimestamp: "2026-05-04T16:30:00.000Z",
      endTimestamp: "2026-05-04T18:30:00.000Z",
      location: {
        feature: "Main pitch",
        address: "Cricket Lane",
      },
    });

    expect(event).toMatchObject({
      feedUid: "spond-1",
      title: "U15A v Ealing CC",
      description: "Bring whites",
      opponent: "Ealing CC",
      venue: "Main pitch",
      notes: "Bring whites",
      sourceStatus: "confirmed",
    });
    expect(event?.date).toEqual(new Date("2026-05-04T16:30:00.000Z"));
    expect(event?.startTime).toEqual(new Date("2026-05-04T16:30:00.000Z"));
    expect(event?.endTime).toEqual(new Date("2026-05-04T18:30:00.000Z"));
  });

  it("marks cancelled Spond events as cancelled", () => {
    const event = mapSpondEventToNormalizedEvent({
      id: "spond-2",
      heading: "Training",
      startTimestamp: "2026-05-04T16:30:00.000Z",
      cancelled: true,
    });

    expect(event?.sourceStatus).toBe("cancelled");
  });

  it("skips Spond events without a valid start time", () => {
    const event = mapSpondEventToNormalizedEvent({
      id: "spond-3",
      heading: "Training",
    });

    expect(event).toBeNull();
  });
});
