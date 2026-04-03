import { describe, expect, it } from "vitest";
import { buildIcalExport } from "@/lib/events/export-ical";

describe("iCal export", () => {
  it("serializes feed and manual events into VCALENDAR output", () => {
    const output = buildIcalExport([
      {
        id: "event-1",
        title: "Girls U15A v St Paul's",
        description: "Bring pads and water",
        startTime: new Date("2026-05-01T16:30:00.000Z"),
        endTime: new Date("2026-05-01T18:30:00.000Z"),
        date: new Date("2026-05-01T16:30:00.000Z"),
        venue: "School Ground",
        status: "confirmed",
      },
    ]);

    expect(output).toContain("BEGIN:VCALENDAR");
    expect(output).toContain("SUMMARY:Girls U15A v St Paul's");
    expect(output).toContain("LOCATION:School Ground");
    expect(output).toContain("STATUS:CONFIRMED");
    expect(output).toContain("END:VCALENDAR");
  });
});
