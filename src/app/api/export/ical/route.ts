import { db } from "@/lib/db";
import { buildIcalExport } from "@/lib/events/export-ical";
import { toEffectiveEvent } from "@/lib/events/effective-event";

export async function GET() {
  const family = await db.family.findFirst();

  const events = await db.event.findMany({
    where: {
      hiddenAt: null,
      child: family ? { familyId: family.id } : undefined,
    },
    include: {
      override: true,
    },
    orderBy: [
      {
        date: "asc",
      },
      {
        startTime: "asc",
      },
    ],
  });

  const payload = buildIcalExport(
    events
      .map((event) => toEffectiveEvent(event))
      .filter((event) => event.classificationStatus !== "dismissed")
      .map((event) => ({
        id: event.id,
        title: event.title,
        description: event.notes,
        startTime: event.startTime,
        endTime: event.endTime,
        date: event.date,
        venue: event.venue,
        status: event.status,
      })),
  );

  return new Response(payload, {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": 'attachment; filename="sportscal.ics"',
      "cache-control": "no-store",
    },
  });
}
