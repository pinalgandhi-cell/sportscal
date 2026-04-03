import { describe, expect, it } from "vitest";
import { parseIcalEvents } from "@/lib/feeds/parse-ical";

describe("parseIcalEvents", () => {
  it("parses basic vevent fields without node-ical", () => {
    const events = parseIcalEvents(`BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
UID:test-uid-1
SUMMARY:Girls U15A v St Paul's
DESCRIPTION:Bring pads\\nMeet early
DTSTART:20260501T163000Z
DTEND:20260501T183000Z
LOCATION:School Ground
STATUS:CONFIRMED
URL:https://example.com/match
END:VEVENT
END:VCALENDAR`);

    expect(events).toHaveLength(1);
    expect(events[0]?.feedUid).toBe("test-uid-1");
    expect(events[0]?.title).toBe("Girls U15A v St Paul's");
    expect(events[0]?.venue).toBe("School Ground");
    expect(events[0]?.sourceStatus).toBe("confirmed");
    expect(events[0]?.notes).toContain("Meet early");
  });

  it("unfolds wrapped ical lines", () => {
    const events = parseIcalEvents(`BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
UID:test-uid-2
SUMMARY:Lords Youth training
DESCRIPTION:This is a very long line that wraps
 over to the next physical line
DTSTART:20260503T100000Z
END:VEVENT
END:VCALENDAR`);

    expect(events[0]?.notes).toContain("wrapsover");
  });
});
