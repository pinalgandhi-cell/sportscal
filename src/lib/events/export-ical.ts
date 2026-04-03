type ExportableEvent = {
  id: string;
  title: string;
  description: string | null;
  startTime: Date | null;
  endTime: Date | null;
  date: Date;
  venue: string | null;
  status: "confirmed" | "tentative" | "cancelled";
};

function escapeIcalText(value: string) {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

function formatIcalDateTime(value: Date) {
  const year = value.getUTCFullYear();
  const month = String(value.getUTCMonth() + 1).padStart(2, "0");
  const day = String(value.getUTCDate()).padStart(2, "0");
  const hour = String(value.getUTCHours()).padStart(2, "0");
  const minute = String(value.getUTCMinutes()).padStart(2, "0");
  const second = String(value.getUTCSeconds()).padStart(2, "0");

  return `${year}${month}${day}T${hour}${minute}${second}Z`;
}

function formatIcalDate(value: Date) {
  const year = value.getUTCFullYear();
  const month = String(value.getUTCMonth() + 1).padStart(2, "0");
  const day = String(value.getUTCDate()).padStart(2, "0");

  return `${year}${month}${day}`;
}

export function buildIcalExport(events: ExportableEvent[]) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//SportsCal//Family Sports Scheduler//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
  ];

  for (const event of events) {
    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${escapeIcalText(event.id)}@sportscal`);
    lines.push(`DTSTAMP:${formatIcalDateTime(new Date())}`);

    if (event.startTime) {
      lines.push(`DTSTART:${formatIcalDateTime(event.startTime)}`);
    } else {
      lines.push(`DTSTART;VALUE=DATE:${formatIcalDate(event.date)}`);
    }

    if (event.endTime) {
      lines.push(`DTEND:${formatIcalDateTime(event.endTime)}`);
    }

    lines.push(`SUMMARY:${escapeIcalText(event.title)}`);

    if (event.description) {
      lines.push(`DESCRIPTION:${escapeIcalText(event.description)}`);
    }

    if (event.venue) {
      lines.push(`LOCATION:${escapeIcalText(event.venue)}`);
    }

    lines.push(`STATUS:${event.status.toUpperCase()}`);
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");

  return `${lines.join("\r\n")}\r\n`;
}
