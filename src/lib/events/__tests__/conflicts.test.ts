import { describe, expect, it } from "vitest";
import { detectConflictingEventSets } from "@/lib/events/conflicts";

describe("conflict detection", () => {
  it("groups overlapping events for the same child", () => {
    const conflicts = detectConflictingEventSets([
      {
        id: "event-1",
        childId: "child-1",
        startTime: new Date("2026-05-02T09:00:00.000Z"),
        endTime: new Date("2026-05-02T10:00:00.000Z"),
      },
      {
        id: "event-2",
        childId: "child-1",
        startTime: new Date("2026-05-02T09:30:00.000Z"),
        endTime: new Date("2026-05-02T10:30:00.000Z"),
      },
      {
        id: "event-3",
        childId: "child-1",
        startTime: new Date("2026-05-02T12:00:00.000Z"),
        endTime: new Date("2026-05-02T13:00:00.000Z"),
      },
    ]);

    expect(conflicts).toEqual([["event-1", "event-2"]]);
  });
});
