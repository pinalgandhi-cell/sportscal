import { SpondClient } from "@/lib/spond/client";
import { mapSpondEventsToNormalizedEvents } from "@/lib/spond/mapper";
import type { SpondEventQuery } from "@/lib/spond/types";

export function isSpondFeedUrl(url: string) {
  return url.trim().toLowerCase().startsWith("spond://");
}

function parseBoolean(value: string | null) {
  return value === "1" || value?.toLowerCase() === "true";
}

function parseNumber(value: string | null) {
  if (!value) {
    return undefined;
  }

  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

function parseDate(value: string | null) {
  if (!value) {
    return undefined;
  }

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}

export function parseSpondFeedUrl(url: string): SpondEventQuery {
  const parsed = new URL(url);

  return {
    groupId: parsed.searchParams.get("groupId") ?? undefined,
    subgroupId:
      parsed.searchParams.get("subGroupId") ??
      parsed.searchParams.get("subgroupId") ??
      undefined,
    includeScheduled: parseBoolean(parsed.searchParams.get("scheduled")),
    includeHidden: parseBoolean(parsed.searchParams.get("includeHidden")),
    minStart: parseDate(parsed.searchParams.get("minStart")),
    maxStart: parseDate(parsed.searchParams.get("maxStart")),
    minEnd: parseDate(parsed.searchParams.get("minEnd")),
    maxEnd: parseDate(parsed.searchParams.get("maxEnd")),
    maxEvents: parseNumber(parsed.searchParams.get("max")) ?? 100,
  };
}

export async function fetchSpondFeedEvents(
  url: string,
  client = new SpondClient(),
) {
  const events = await client.getEvents(parseSpondFeedUrl(url));
  return mapSpondEventsToNormalizedEvents(events);
}
