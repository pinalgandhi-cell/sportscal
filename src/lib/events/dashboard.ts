type DashboardEvent = {
  id: string;
  childName: string;
  title: string;
  date: Date;
  startTime: Date | null;
  endTime: Date | null;
  incomplete: boolean;
  classificationStatus: "classified" | "unclassified" | "dismissed";
  hasTransport: boolean;
};

const shortMonths = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

function formatDayMonth(value: Date) {
  return `${value.getUTCDate()} ${shortMonths[value.getUTCMonth()]}`;
}

function startOfLocalDay(value: Date) {
  const date = new Date(value);
  date.setHours(0, 0, 0, 0);
  return date;
}

export function getMonthWeekendLabels(referenceDate: Date) {
  const weekends: string[] = [];
  const cursor = new Date(
    Date.UTC(referenceDate.getUTCFullYear(), referenceDate.getUTCMonth(), 1),
  );

  while (cursor.getUTCMonth() === referenceDate.getUTCMonth()) {
    if (cursor.getUTCDay() === 6) {
      const sunday = new Date(cursor);
      sunday.setUTCDate(cursor.getUTCDate() + 1);
      weekends.push(`${formatDayMonth(cursor)} – ${formatDayMonth(sunday)}`);
      cursor.setUTCDate(cursor.getUTCDate() + 7);
      continue;
    }

    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  return weekends;
}

export function getFreeWeekendLabels(events: DashboardEvent[], referenceDate = new Date()) {
  return getMonthWeekendLabels(referenceDate).filter((label) => {
    const [saturdayLabel, sundayLabel] = label.split(" – ");

    return !events.some((event) => {
      const eventLabel = formatDayMonth(event.date);

      return eventLabel === saturdayLabel || eventLabel === sundayLabel;
    });
  });
}

import { formatDateLabel, formatDateNumericLabel, formatTime12 } from "@/lib/time";

export function buildDashboardSnapshot(
  events: DashboardEvent[],
  unresolvedConflictCount: number,
) {
  const today = startOfLocalDay(new Date());
  const upcomingEvents = [...events]
    .filter((event) => event.date >= today)
    .sort((left, right) => left.date.getTime() - right.date.getTime());

  const nextEvents = new Map<string, (typeof upcomingEvents)[number]>();

  for (const event of upcomingEvents) {
    if (!nextEvents.has(event.childName)) {
      nextEvents.set(event.childName, event);
    }
  }

  return {
    eventCount: events.length,
    unclassifiedCount: events.filter(
      (event) => event.classificationStatus === "unclassified",
    ).length,
    incompleteCount: events.filter((event) => event.incomplete).length,
    unresolvedConflictCount,
    transportGapCount: upcomingEvents.filter((event) => !event.hasTransport).length,
    freeWeekendLabels: getFreeWeekendLabels(events),
    nextEvents: [...nextEvents.values()].map((event) => ({
      childName: event.childName,
      title: event.title,
      when: event.startTime
        ? `${formatDateNumericLabel(event.date)} at ${formatTime12(event.startTime)}`
        : `${formatDateNumericLabel(event.date)} · time missing`,
      transportReady: event.hasTransport,
    })),
  };
}

export function groupEventsByDayLabel<
  TEvent extends {
    id: string;
    title: string;
    date: Date;
    startTime: Date | null;
    childName: string;
    teamName: string | null;
    classificationStatus: string;
  },
>(events: TEvent[]) {
  const groups = new Map<string, TEvent[]>();

  for (const event of events) {
    const key = formatDateLabel(event.date);

    groups.set(key, [...(groups.get(key) ?? []), event]);
  }

  return [...groups.entries()].map(([label, groupedEvents]) => ({
    label,
    events: groupedEvents,
  }));
}
