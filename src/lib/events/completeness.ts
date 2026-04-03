import type { NormalizedFeedEvent } from "@/lib/feeds/types";

export function isEventIncomplete(event: Pick<NormalizedFeedEvent, "startTime" | "venue" | "opponent">) {
  return !event.startTime || !event.venue || !event.opponent;
}
