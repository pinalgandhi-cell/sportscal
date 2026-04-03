import type { Event, EventOverride } from "@prisma/client";

export function toEffectiveEvent<TEvent extends Event & { override?: EventOverride | null }>(
  event: TEvent,
) {
  const override = event.override;

  return {
    ...event,
    childId: override?.childId ?? event.childId,
    teamId: override?.teamId ?? event.teamId,
    orgId: override?.orgId ?? event.orgId,
    type: override?.type ?? event.type,
    date: override?.date ?? event.date,
    startTime: override?.startTime ?? event.startTime,
    endTime: override?.endTime ?? event.endTime,
    opponent: override?.opponent ?? event.opponent,
    venue: override?.venue ?? event.venue,
    venueAddress: override?.venueAddress ?? event.venueAddress,
    homeAway: override?.homeAway ?? event.homeAway,
    sport: override?.sport ?? event.sport,
    title: override?.title ?? event.title,
    notes: override?.notes ?? event.notes,
    status: override?.status ?? event.status,
    classificationStatus:
      override?.classificationStatus ?? event.classificationStatus,
    priority: override?.priority ?? event.priority,
    selected: override?.selected ?? event.selected,
    availability: override?.availability ?? event.availability,
  };
}
