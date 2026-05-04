import { describe, expect, it } from "vitest";
import { buildDashboardSnapshot, getFreeWeekendLabels } from "@/lib/events/dashboard";

describe("dashboard helpers", () => {
  it("finds weekends with no scheduled events", () => {
    const freeWeekends = getFreeWeekendLabels(
      [
        {
          id: "event-1",
          childName: "Lana",
          title: "Fixture",
          date: new Date("2026-04-04T10:00:00.000Z"),
          startTime: new Date("2026-04-04T10:00:00.000Z"),
          endTime: new Date("2026-04-04T12:00:00.000Z"),
          incomplete: false,
          classificationStatus: "classified",
          hasTransport: true,
        },
      ],
      new Date("2026-04-01T00:00:00.000Z"),
    );

    expect(freeWeekends).toContain("11 Apr – 12 Apr");
    expect(freeWeekends).not.toContain("4 Apr – 5 Apr");
  });

  it("builds next-event and alert counts", () => {
    const now = new Date();
    const tomorrow = new Date(now);
    tomorrow.setDate(now.getDate() + 1);

    const snapshot = buildDashboardSnapshot(
      [
        {
          id: "event-1",
          childName: "Lana",
          title: "Training",
          date: tomorrow,
          startTime: tomorrow,
          endTime: tomorrow,
          incomplete: true,
          classificationStatus: "unclassified",
          hasTransport: false,
        },
      ],
      2,
    );

    expect(snapshot.unresolvedConflictCount).toBe(2);
    expect(snapshot.transportGapCount).toBe(1);
    expect(snapshot.nextEvents[0]?.childName).toBe("Lana");
  });

  it("keeps earlier-today events visible for the rest of the day", () => {
    const now = new Date();
    const earlierToday = new Date(now);
    earlierToday.setHours(0, 1, 0, 0);

    const snapshot = buildDashboardSnapshot(
      [
        {
          id: "event-1",
          childName: "Lana",
          title: "Morning fixture",
          date: earlierToday,
          startTime: earlierToday,
          endTime: earlierToday,
          incomplete: false,
          classificationStatus: "classified",
          hasTransport: false,
        },
      ],
      0,
    );

    expect(snapshot.transportGapCount).toBe(1);
    expect(snapshot.nextEvents[0]?.title).toBe("Morning fixture");
  });
});
