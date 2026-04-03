import type { EventStatus, Prisma } from "@prisma/client";
import type { NormalizedFeedEvent } from "@/lib/feeds/types";

type ParsedIcsEvent = {
  description: string | null;
  end: Date | null;
  location: string | null;
  start: Date | null;
  status: string | null;
  summary: string | null;
  uid: string | null;
  url: string | null;
};

function getEventStatus(status: string | undefined | null): EventStatus {
  const normalized = status?.toLowerCase();

  if (normalized === "confirmed") {
    return "confirmed";
  }

  if (normalized === "cancelled") {
    return "cancelled";
  }

  return "tentative";
}

function detectOpponent(summary: string, description: string | null) {
  const text = `${summary} ${description ?? ""}`;
  const versusMatch = text.match(/\b(?:vs|v)\s+([a-z0-9 .&'-]+)/i);

  if (versusMatch?.[1]) {
    return versusMatch[1].trim();
  }

  return null;
}

function unescapeIcsText(value: string) {
  return value
    .replace(/\\n/gi, "\n")
    .replace(/\\,/g, ",")
    .replace(/\\;/g, ";")
    .replace(/\\\\/g, "\\");
}

function unfoldIcsLines(icsBody: string) {
  const rawLines = icsBody.replace(/\r\n/g, "\n").split("\n");
  const lines: string[] = [];

  for (const rawLine of rawLines) {
    if (/^[ \t]/.test(rawLine) && lines.length > 0) {
      lines[lines.length - 1] += rawLine.slice(1);
      continue;
    }

    lines.push(rawLine);
  }

  return lines;
}

function parseIcsDate(value: string) {
  if (!value) {
    return null;
  }

  if (/^\d{8}$/.test(value)) {
    const year = Number.parseInt(value.slice(0, 4), 10);
    const month = Number.parseInt(value.slice(4, 6), 10) - 1;
    const day = Number.parseInt(value.slice(6, 8), 10);

    return new Date(Date.UTC(year, month, day));
  }

  const hasZuluSuffix = value.endsWith("Z");
  const normalizedValue = value.replace(/Z$/, "");
  const match = normalizedValue.match(
    /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})$/,
  );

  if (!match) {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  const [, year, month, day, hour, minute, second] = match;

  if (hasZuluSuffix) {
    return new Date(
      Date.UTC(
        Number.parseInt(year, 10),
        Number.parseInt(month, 10) - 1,
        Number.parseInt(day, 10),
        Number.parseInt(hour, 10),
        Number.parseInt(minute, 10),
        Number.parseInt(second, 10),
      ),
    );
  }

  return new Date(
    Number.parseInt(year, 10),
    Number.parseInt(month, 10) - 1,
    Number.parseInt(day, 10),
    Number.parseInt(hour, 10),
    Number.parseInt(minute, 10),
    Number.parseInt(second, 10),
  );
}

function toSerializableRawPayload(event: ParsedIcsEvent): Prisma.InputJsonValue {
  return {
    uid: event.uid,
    summary: event.summary,
    description: event.description,
    start: event.start?.toISOString() ?? null,
    end: event.end?.toISOString() ?? null,
    location: event.location,
    url: event.url,
    status: event.status,
  };
}

function parseIcsEvents(icsBody: string) {
  const lines = unfoldIcsLines(icsBody);
  const events: ParsedIcsEvent[] = [];
  let currentEvent: ParsedIcsEvent | null = null;

  for (const line of lines) {
    if (line === "BEGIN:VEVENT") {
      currentEvent = {
        description: null,
        end: null,
        location: null,
        start: null,
        status: null,
        summary: null,
        uid: null,
        url: null,
      };
      continue;
    }

    if (line === "END:VEVENT") {
      if (currentEvent) {
        events.push(currentEvent);
      }

      currentEvent = null;
      continue;
    }

    if (!currentEvent) {
      continue;
    }

    const separatorIndex = line.indexOf(":");

    if (separatorIndex === -1) {
      continue;
    }

    const rawKey = line.slice(0, separatorIndex);
    const rawValue = line.slice(separatorIndex + 1);
    const key = rawKey.split(";")[0]?.toUpperCase();
    const value = unescapeIcsText(rawValue.trim());

    if (!key) {
      continue;
    }

    switch (key) {
      case "UID":
        currentEvent.uid = value || null;
        break;
      case "SUMMARY":
        currentEvent.summary = value || null;
        break;
      case "DESCRIPTION":
        currentEvent.description = value || null;
        break;
      case "LOCATION":
        currentEvent.location = value || null;
        break;
      case "URL":
        currentEvent.url = value || null;
        break;
      case "STATUS":
        currentEvent.status = value || null;
        break;
      case "DTSTART":
        currentEvent.start = parseIcsDate(rawValue.trim());
        break;
      case "DTEND":
        currentEvent.end = parseIcsDate(rawValue.trim());
        break;
      default:
        break;
    }
  }

  return events;
}

export function parseIcalEvents(
  icsBody: string,
): Array<NormalizedFeedEvent & { sourceStatus: EventStatus }> {
  return parseIcsEvents(icsBody)
    .filter((entry) => Boolean(entry.start))
    .map((entry) => {
      const title = String(entry.summary ?? "Untitled event").trim();
      const description =
        typeof entry.description === "string" ? entry.description.trim() : null;

      return {
        feedUid: entry.uid ?? null,
        title,
        description,
        date: new Date(entry.start as Date),
        startTime: entry.start ? new Date(entry.start) : null,
        endTime: entry.end ? new Date(entry.end) : null,
        venue: typeof entry.location === "string" ? entry.location.trim() : null,
        opponent: detectOpponent(title, description),
        notes: description,
        rawPayload: toSerializableRawPayload(entry),
        sourceUrl: entry.url ?? null,
        sourceStatus: getEventStatus(entry.status),
      };
    });
}
