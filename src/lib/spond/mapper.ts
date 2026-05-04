import type { EventStatus, Prisma } from "@prisma/client";
import type { NormalizedFeedEvent } from "@/lib/feeds/types";
import type { SpondEvent } from "@/lib/spond/types";

function parseSpondDate(value: string | null | undefined) {
  if (!value) {
    return null;
  }

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function detectOpponentInText(text: string | null) {
  const versusMatch = text?.match(/\b(?:vs|v)\s+([a-z0-9 .&'-]+)/i);

  return versusMatch?.[1]?.trim() ?? null;
}

function detectOpponent(title: string, description: string | null) {
  return detectOpponentInText(title) ?? detectOpponentInText(description);
}

function getVenue(spondEvent: SpondEvent) {
  return (
    spondEvent.location?.featureName ??
    spondEvent.location?.feature ??
    spondEvent.location?.name ??
    spondEvent.location?.address ??
    null
  );
}

function getSourceStatus(spondEvent: SpondEvent): EventStatus {
  return spondEvent.cancelled ? "cancelled" : "confirmed";
}

function toRawPayload(spondEvent: SpondEvent): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(spondEvent)) as Prisma.InputJsonValue;
}

export function mapSpondEventToNormalizedEvent(
  spondEvent: SpondEvent,
): (NormalizedFeedEvent & { sourceStatus: EventStatus }) | null {
  const startTime = parseSpondDate(spondEvent.startTimestamp);

  if (!startTime) {
    return null;
  }

  const endTime = parseSpondDate(spondEvent.endTimestamp);
  const title = String(spondEvent.heading || "Untitled Spond event").trim();
  const description =
    typeof spondEvent.description === "string" ? spondEvent.description.trim() : null;

  return {
    feedUid: spondEvent.id ?? null,
    title,
    description,
    date: new Date(startTime),
    startTime,
    endTime,
    venue: getVenue(spondEvent),
    opponent: detectOpponent(title, description),
    notes: description,
    rawPayload: toRawPayload(spondEvent),
    sourceUrl: null,
    sourceStatus: getSourceStatus(spondEvent),
  };
}

export function mapSpondEventsToNormalizedEvents(events: SpondEvent[]) {
  return events.flatMap((event) => {
    const normalizedEvent = mapSpondEventToNormalizedEvent(event);
    return normalizedEvent ? [normalizedEvent] : [];
  });
}
