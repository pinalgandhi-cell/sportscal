import { createHash } from "node:crypto";
import type { NormalizedFeedEvent } from "@/lib/feeds/types";

export function normalizeFeedUrl(url: string) {
  if (url.startsWith("webcal://")) {
    return `https://${url.slice("webcal://".length)}`;
  }

  return url;
}

export function normalizeComparableText(value: string | null | undefined) {
  return (value ?? "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function tokenizeComparableText(value: string | null | undefined) {
  return normalizeComparableText(value)
    .split(" ")
    .map((token) => token.trim())
    .filter(Boolean);
}

export function buildFallbackFeedUid(event: Pick<NormalizedFeedEvent, "title" | "date" | "startTime">) {
  return createHash("sha256")
    .update(
      JSON.stringify({
        title: normalizeComparableText(event.title),
        date: event.date.toISOString(),
        startTime: event.startTime?.toISOString() ?? null,
      }),
    )
    .digest("hex");
}

export function buildEventDedupeKey(event: NormalizedFeedEvent) {
  return event.feedUid ?? buildFallbackFeedUid(event);
}
