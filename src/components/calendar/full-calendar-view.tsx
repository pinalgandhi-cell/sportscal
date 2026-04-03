"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import interactionPlugin from "@fullcalendar/interaction";
import listPlugin from "@fullcalendar/list";
import timeGridPlugin from "@fullcalendar/timegrid";
import {
  createManualEvent,
  hideEvent,
  unhideEvent,
  updateTransportAssignment,
  upsertEventDetails,
} from "@/app/actions/family";
import {
  formatDateLabel,
  formatDateTimeLabel,
  formatTime12,
  toDateInputValue,
  toTimeInputValue,
} from "@/lib/time";

type CalendarEvent = {
  id: string;
  title: string;
  start: string;
  end?: string;
  backgroundColor: string;
  borderColor: string;
  textColor: string;
  extendedProps: {
    childName: string;
    teamName: string | null;
    orgName: string | null;
    venue: string | null;
    notes: string | null;
    sourceLabel: string | null;
    sport: string | null;
    status: string;
    classificationStatus: string;
    incomplete: boolean;
    transportSummary: string;
    dropOffContactId: string | null;
    dropOffFreetext: string | null;
    pickUpContactId: string | null;
    pickUpFreetext: string | null;
    dropOffNotes: string | null;
    pickUpNotes: string | null;
    bothParentsAttending: boolean;
    type: string;
    opponent: string | null;
    venueAddress: string | null;
    homeAway: string | null;
    priority: number | null;
    availability: string;
    selected: string;
    childId: string;
    orgId: string | null;
    teamId: string | null;
  };
};

type CalendarChild = {
  id: string;
  name: string;
  teams: Array<{
    id: string;
    name: string;
    orgId: string;
    orgName: string;
    sport: string;
  }>;
};

type CalendarOrg = {
  id: string;
  name: string;
};

type CalendarContact = {
  id: string;
  name: string;
};

type ViewMode = "calendar" | "all-days" | "hidden";

function selectClassName() {
  return "h-11 w-full rounded-2xl border border-[var(--border)] bg-white px-4 text-sm";
}

function filterSelectClassName() {
  return "h-10 min-w-[10rem] rounded-xl border border-[var(--border)] bg-white px-3 text-sm";
}

function inputClassName() {
  return "h-11 w-full rounded-2xl border border-[var(--border)] bg-white px-4 text-sm";
}

function textAreaClassName() {
  return "w-full rounded-2xl border border-[var(--border)] bg-white px-4 py-3 text-sm";
}

function isSameDay(left: Date, right: Date) {
  return (
    left.getFullYear() === right.getFullYear() &&
    left.getMonth() === right.getMonth() &&
    left.getDate() === right.getDate()
  );
}

function statusChipClassName(tone: "neutral" | "success" | "danger" | "warning" | "info") {
  switch (tone) {
    case "success":
      return "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200";
    case "danger":
      return "bg-rose-50 text-rose-700 ring-1 ring-rose-200";
    case "warning":
      return "bg-amber-50 text-amber-700 ring-1 ring-amber-200";
    case "info":
      return "bg-blue-50 text-blue-700 ring-1 ring-blue-200";
    default:
      return "bg-slate-100 text-slate-700 ring-1 ring-slate-200";
  }
}

function formatAllDaysDate(value: Date) {
  const weekday = new Intl.DateTimeFormat("en-GB", { weekday: "short" }).format(value);
  const day = `${value.getDate()}`.padStart(2, "0");
  const month = new Intl.DateTimeFormat("en-GB", { month: "short" })
    .format(value)
    .toUpperCase();

  return `${weekday}, ${day}-${month}-${value.getFullYear()}`;
}

function formatAvailabilityLabel(value: string) {
  switch (value) {
    case "available":
      return { label: "Accepted", tone: "success" as const };
    case "unavailable":
      return { label: "Declined", tone: "danger" as const };
    default:
      return { label: "Decision pending", tone: "neutral" as const };
  }
}

function formatCoachSelectionLabel(value: string) {
  switch (value) {
    case "selected":
      return { label: "Selected", tone: "info" as const };
    case "not_selected":
      return { label: "Not selected", tone: "warning" as const };
    default:
      return { label: "Coach decision unknown", tone: "neutral" as const };
  }
}

function formatStatusLabel(value: string) {
  switch (value) {
    case "confirmed":
      return { label: "Confirmed", tone: "success" as const };
    case "cancelled":
      return { label: "Cancelled", tone: "danger" as const };
    default:
      return { label: "Tentative", tone: "warning" as const };
  }
}

function formatPriorityLabel(value: number | null) {
  if (value === null) {
    return null;
  }

  return `Priority ${value}`;
}

function sortEvents(left: CalendarEvent, right: CalendarEvent) {
  return new Date(left.start).getTime() - new Date(right.start).getTime();
}

function matchesFilters(
  event: CalendarEvent,
  selectedChildId: string,
  selectedSport: string,
  selectedOrgId: string,
  selectedTeamId: string,
) {
  const matchesChild =
    selectedChildId === "all" || event.extendedProps.childId === selectedChildId;
  const matchesSport =
    selectedSport === "all" || event.extendedProps.sport === selectedSport;
  const matchesOrganisation =
    selectedOrgId === "all" || event.extendedProps.orgId === selectedOrgId;
  const matchesTeam =
    selectedTeamId === "all" || event.extendedProps.teamId === selectedTeamId;

  return matchesChild && matchesSport && matchesOrganisation && matchesTeam;
}

function EventListCard({
  event,
  action,
  actionLabel,
}: {
  event: CalendarEvent;
  action?: (formData: FormData) => Promise<void>;
  actionLabel?: string;
}) {
  const availability = formatAvailabilityLabel(event.extendedProps.availability);
  const coachSelection = formatCoachSelectionLabel(event.extendedProps.selected);
  const eventStatus = formatStatusLabel(event.extendedProps.status);
  const priorityLabel = formatPriorityLabel(event.extendedProps.priority);
  const isDeclined = event.extendedProps.availability === "unavailable";
  const isAcceptedConfirmed =
    event.extendedProps.availability === "available" &&
    event.extendedProps.status === "confirmed";
  const isPrioritized = event.extendedProps.priority !== null && !isDeclined;
  const cardClassName = isDeclined
    ? "bg-rose-50/80 ring-rose-200"
    : isAcceptedConfirmed
      ? "bg-emerald-50/80 ring-emerald-200"
      : isPrioritized
      ? "bg-emerald-50/70 ring-emerald-200"
      : "bg-white ring-[var(--border)]";
  const titleClassName = isDeclined
    ? "truncate text-sm font-semibold text-rose-900 line-through"
    : isAcceptedConfirmed
      ? "truncate text-sm font-semibold text-emerald-950"
      : "truncate text-sm font-semibold text-[var(--foreground)]";
  const metaClassName = isDeclined
    ? "mt-1 text-xs text-rose-700/80"
    : isAcceptedConfirmed
      ? "mt-1 text-xs text-emerald-800/80"
      : "mt-1 text-xs text-[var(--muted-foreground)]";

  return (
    <div className={`rounded-2xl p-3 shadow-sm ring-1 ${cardClassName}`}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="mb-2 flex items-center gap-3">
            <span
              aria-hidden="true"
              className="h-9 w-1.5 rounded-full"
              style={{ backgroundColor: event.backgroundColor }}
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className={titleClassName}>{event.title}</h3>
                {isAcceptedConfirmed ? (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${statusChipClassName("success")}`}
                  >
                    Accepted
                  </span>
                ) : null}
                {priorityLabel ? (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${statusChipClassName("info")}`}
                  >
                    {priorityLabel}
                  </span>
                ) : null}
                {isDeclined ? (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${statusChipClassName("danger")}`}
                  >
                    Declined
                  </span>
                ) : null}
              </div>
              <p className={metaClassName}>
                {event.extendedProps.childName}
                {event.extendedProps.teamName ? ` · ${event.extendedProps.teamName}` : ""}
                {event.extendedProps.orgName ? ` · ${event.extendedProps.orgName}` : ""}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {event.extendedProps.incomplete ? (
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${statusChipClassName("warning")}`}
              >
                Incomplete
              </span>
            ) : null}
            {event.extendedProps.classificationStatus === "unclassified" ? (
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${statusChipClassName("warning")}`}
              >
                Unclassified
              </span>
            ) : null}
          </div>
          <p className={metaClassName}>
            {formatDateLabel(event.start)}
            {event.start ? ` · ${formatTime12(event.start)}` : ""}
            {event.extendedProps.venue ? ` · ${event.extendedProps.venue}` : ""}
          </p>
          {event.extendedProps.transportSummary ? (
            <p className={metaClassName}>
              {event.extendedProps.transportSummary}
            </p>
          ) : null}
        </div>
        {action && actionLabel ? (
          <form action={action}>
            <input name="eventId" type="hidden" value={event.id} />
            <button
              className="secondary-action h-10 px-4"
              type="submit"
            >
              {actionLabel}
            </button>
          </form>
        ) : null}
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <span
          className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${statusChipClassName(availability.tone)}`}
        >
          {availability.label}
        </span>
        <span
          className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${statusChipClassName(coachSelection.tone)}`}
        >
          {coachSelection.label}
        </span>
        <span
          className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${statusChipClassName(eventStatus.tone)}`}
        >
          {eventStatus.label}
        </span>
      </div>
    </div>
  );
}

export function FullCalendarView({
  events,
  hiddenEvents = [],
  calendarChildren = [],
  organisations = [],
  contacts = [],
  sportOptions = [],
}: {
  events: CalendarEvent[];
  hiddenEvents?: CalendarEvent[];
  calendarChildren?: CalendarChild[];
  organisations?: CalendarOrg[];
  contacts?: CalendarContact[];
  sportOptions?: string[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [selectedChildId, setSelectedChildId] = useState<string>("all");
  const [selectedSport, setSelectedSport] = useState<string>("all");
  const [selectedOrgId, setSelectedOrgId] = useState<string>("all");
  const [selectedTeamId, setSelectedTeamId] = useState<string>("all");
  const [activeViewMode, setActiveViewMode] = useState<ViewMode>("calendar");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [allDaysMonth, setAllDaysMonth] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });

  const selectedEvent = useMemo(
    () => events.find((event) => event.id === selectedEventId) ?? null,
    [events, selectedEventId],
  );
  const selectedEventRenderKey = useMemo(() => {
    if (!selectedEvent) {
      return "no-event";
    }

    return JSON.stringify({
      id: selectedEvent.id,
      title: selectedEvent.title,
      start: selectedEvent.start,
      end: selectedEvent.end,
      venue: selectedEvent.extendedProps.venue,
      notes: selectedEvent.extendedProps.notes,
      homeAway: selectedEvent.extendedProps.homeAway,
      type: selectedEvent.extendedProps.type,
      sport: selectedEvent.extendedProps.sport,
      status: selectedEvent.extendedProps.status,
      availability: selectedEvent.extendedProps.availability,
      selected: selectedEvent.extendedProps.selected,
      priority: selectedEvent.extendedProps.priority,
      transport: selectedEvent.extendedProps.transportSummary,
    });
  }, [selectedEvent]);

  const allTeams = useMemo(
    () =>
      calendarChildren.flatMap((child) =>
        child.teams.map((team) => ({
          ...team,
          childId: child.id,
          childName: child.name,
        })),
      ),
    [calendarChildren],
  );

  const allCalendarEvents = useMemo(() => [...events, ...hiddenEvents], [events, hiddenEvents]);

  const availableSports = useMemo(() => {
    const eventSports = allCalendarEvents
      .filter((event) => {
        const matchesChild =
          selectedChildId === "all" || event.extendedProps.childId === selectedChildId;
        const matchesOrganisation =
          selectedOrgId === "all" || event.extendedProps.orgId === selectedOrgId;
        const matchesTeam =
          selectedTeamId === "all" || event.extendedProps.teamId === selectedTeamId;

        return matchesChild && matchesOrganisation && matchesTeam;
      })
      .map((event) => event.extendedProps.sport)
      .filter((sport): sport is string => Boolean(sport));

    const teamSports = allTeams
      .filter((team) => {
        const matchesChild = selectedChildId === "all" || team.childId === selectedChildId;
        const matchesOrganisation = selectedOrgId === "all" || team.orgId === selectedOrgId;
        const matchesTeam = selectedTeamId === "all" || team.id === selectedTeamId;

        return matchesChild && matchesOrganisation && matchesTeam;
      })
      .map((team) => team.sport)
      .filter((sport): sport is string => Boolean(sport));

    return [...new Set([...sportOptions, ...eventSports, ...teamSports])].sort();
  }, [allCalendarEvents, allTeams, selectedChildId, selectedOrgId, selectedTeamId, sportOptions]);

  const availableOrganisationIds = useMemo(() => {
    const organisationIds = new Set<string>();

    allTeams.forEach((team) => {
      const matchesChild = selectedChildId === "all" || team.childId === selectedChildId;
      const matchesSport = selectedSport === "all" || team.sport === selectedSport;
      const matchesTeam = selectedTeamId === "all" || team.id === selectedTeamId;

      if (matchesChild && matchesSport && matchesTeam) {
        organisationIds.add(team.orgId);
      }
    });

    allCalendarEvents.forEach((event) => {
      if (!event.extendedProps.orgId) {
        return;
      }

      const matchesChild =
        selectedChildId === "all" || event.extendedProps.childId === selectedChildId;
      const matchesSport =
        selectedSport === "all" || event.extendedProps.sport === selectedSport;
      const matchesTeam =
        selectedTeamId === "all" || event.extendedProps.teamId === selectedTeamId;

      if (matchesChild && matchesSport && matchesTeam) {
        organisationIds.add(event.extendedProps.orgId);
      }
    });

    return organisationIds;
  }, [allCalendarEvents, allTeams, selectedChildId, selectedSport, selectedTeamId]);

  const availableOrganisations = useMemo(
    () => organisations.filter((organisation) => availableOrganisationIds.has(organisation.id)),
    [availableOrganisationIds, organisations],
  );

  const availableTeams = useMemo(
    () =>
      allTeams.filter((team) => {
        const matchesChild = selectedChildId === "all" || team.childId === selectedChildId;
        const matchesSport = selectedSport === "all" || team.sport === selectedSport;
        const matchesOrg = selectedOrgId === "all" || team.orgId === selectedOrgId;
        return matchesChild && matchesSport && matchesOrg;
      }),
    [allTeams, selectedChildId, selectedOrgId, selectedSport],
  );

  const effectiveSelectedSport =
    selectedSport === "all" || availableSports.includes(selectedSport) ? selectedSport : "all";

  const effectiveSelectedOrgId =
    selectedOrgId === "all" ||
    availableOrganisations.some((organisation) => organisation.id === selectedOrgId)
      ? selectedOrgId
      : "all";

  const effectiveSelectedTeamId =
    selectedTeamId === "all" || availableTeams.some((team) => team.id === selectedTeamId)
      ? selectedTeamId
      : "all";

  const filteredEvents = useMemo(
    () =>
      events
        .filter((event) =>
          matchesFilters(
            event,
            selectedChildId,
            effectiveSelectedSport,
            effectiveSelectedOrgId,
            effectiveSelectedTeamId,
          ),
        )
        .sort(sortEvents),
    [
      effectiveSelectedOrgId,
      effectiveSelectedSport,
      effectiveSelectedTeamId,
      events,
      selectedChildId,
    ],
  );

  const filteredHiddenEvents = useMemo(
    () =>
      hiddenEvents
        .filter((event) =>
          matchesFilters(
            event,
            selectedChildId,
            effectiveSelectedSport,
            effectiveSelectedOrgId,
            effectiveSelectedTeamId,
          ),
        )
        .sort(sortEvents),
    [
      effectiveSelectedOrgId,
      effectiveSelectedSport,
      effectiveSelectedTeamId,
      hiddenEvents,
      selectedChildId,
    ],
  );

  const allDaysRows = useMemo(() => {
    const rangeEnd = new Date(allDaysMonth.getFullYear(), allDaysMonth.getMonth() + 1, 0);
    const rows: Array<{ date: Date; events: CalendarEvent[] }> = [];

    for (let day = 1; day <= rangeEnd.getDate(); day += 1) {
      const date = new Date(allDaysMonth.getFullYear(), allDaysMonth.getMonth(), day);

      rows.push({
        date,
        events: filteredEvents.filter((event) => isSameDay(new Date(event.start), date)),
      });
    }

    return rows;
  }, [allDaysMonth, filteredEvents]);

  async function runAction(
    action: (formData: FormData) => Promise<void>,
    formData: FormData,
    options?: {
      closeModal?: boolean;
      after?: () => void;
    },
  ) {
    startTransition(async () => {
      await action(formData);
      router.refresh();
      options?.after?.();

      if (options?.closeModal) {
        setSelectedEventId(null);
      }
    });
  }

  return (
    <>
      <div className="mb-4 rounded-[1.5rem] border border-[var(--border)] bg-[var(--surface)] p-3">
        <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="Filter by child"
          className={filterSelectClassName()}
          onChange={(event) => {
            setSelectedChildId(event.target.value);
            setSelectedOrgId("all");
            setSelectedTeamId("all");
          }}
          value={selectedChildId}
        >
          <option value="all">All children</option>
          {calendarChildren.map((child) => (
            <option key={child.id} value={child.id}>
              {child.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by sport"
          className={filterSelectClassName()}
          onChange={(event) => {
            setSelectedSport(event.target.value);
            setSelectedOrgId("all");
            setSelectedTeamId("all");
          }}
          value={effectiveSelectedSport}
        >
          <option value="all">All sports</option>
          {availableSports.map((sport) => (
            <option key={sport} value={sport}>
              {sport}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by organisation"
          className={filterSelectClassName()}
          onChange={(event) => {
            setSelectedOrgId(event.target.value);
            setSelectedTeamId("all");
          }}
          value={effectiveSelectedOrgId}
        >
          <option value="all">All organisations</option>
          {availableOrganisations.map((organisation) => (
            <option key={organisation.id} value={organisation.id}>
              {organisation.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by team"
          className={filterSelectClassName()}
          onChange={(event) => setSelectedTeamId(event.target.value)}
          value={effectiveSelectedTeamId}
        >
          <option value="all">All teams</option>
          {availableTeams.map((team) => (
            <option key={team.id} value={team.id}>
              {team.childName} · {team.name}
            </option>
          ))}
        </select>
        <button
          className="inline-flex h-10 items-center justify-center rounded-full bg-[var(--foreground)] px-4 text-sm font-semibold text-white"
          onClick={() => setShowCreateModal(true)}
          type="button"
        >
          Add manual event
        </button>
        </div>
      </div>

      <div className="mb-5 flex flex-wrap gap-2">
        {[
          ["calendar", `Calendar (${filteredEvents.length})`],
          ["all-days", "All days list"],
          ["hidden", `Hidden (${filteredHiddenEvents.length})`],
        ].map(([value, label]) => (
          <button
            key={value}
            className={`inline-flex h-10 items-center justify-center rounded-full px-4 text-sm font-semibold ${
              activeViewMode === value
                ? "bg-[var(--foreground)] text-white"
                : "border border-[var(--border)] bg-white text-[var(--foreground)]"
            }`}
            onClick={() => setActiveViewMode(value as ViewMode)}
            type="button"
          >
            {label}
          </button>
        ))}
      </div>

      {activeViewMode === "calendar" ? (
        <div className="[&_.fc-theme-standard_.fc-scrollgrid]:border-[var(--border)] [&_.fc_.fc-toolbar-title]:text-xl [&_.fc_.fc-toolbar-title]:font-semibold [&_.fc_.fc-button]:rounded-full [&_.fc_.fc-button]:border-0 [&_.fc_.fc-button]:bg-[var(--foreground)] [&_.fc_.fc-button]:px-3 [&_.fc_.fc-button]:py-2 [&_.fc_.fc-button]:text-xs [&_.fc_.fc-button-primary:not(:disabled).fc-button-active]:bg-[var(--brand)] [&_.fc_.fc-button-primary:not(:disabled):active]:bg-[var(--brand)] [&_.fc_.fc-col-header-cell-cushion]:py-3 [&_.fc_.fc-daygrid-event]:overflow-hidden [&_.fc_.fc-daygrid-event]:rounded-xl [&_.fc_.fc-daygrid-event]:px-1 [&_.fc_.fc-list-event:hover_td]:bg-[var(--surface)] [&_.fc_.fc-daygrid-day-frame]:min-h-[8.5rem] [&_.fc_.fc-daygrid-block-event_.fc-event-main]:overflow-hidden">
          <FullCalendar
            plugins={[dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin]}
            initialView="dayGridMonth"
            headerToolbar={{
              left: "prev,next today",
              center: "title",
              right: "dayGridMonth,timeGridWeek,timeGridDay,listWeek",
            }}
            dayMaxEvents={3}
            height="auto"
            events={filteredEvents}
            eventTimeFormat={{
              hour: "numeric",
              minute: "2-digit",
              meridiem: false,
            }}
            slotLabelFormat={{
              hour: "numeric",
              minute: "2-digit",
              hour12: true,
            }}
            eventClick={(arg) => {
              setSelectedEventId(arg.event.id);
            }}
            eventContent={(arg) => {
              const transportSummary = String(arg.event.extendedProps.transportSummary ?? "");
              const classificationStatus = String(
                arg.event.extendedProps.classificationStatus ?? "",
              );
              const incomplete = Boolean(arg.event.extendedProps.incomplete);
              const timeLabel = arg.event.start
                ? formatTime12(arg.event.start)
                : String(arg.event.extendedProps.childName ?? "");

              return (
                <button
                  className="w-full overflow-hidden rounded-lg px-1 py-0.5 text-left text-xs"
                  type="button"
                >
                  <div className="truncate font-semibold">{arg.event.title}</div>
                  <div className="truncate opacity-80">
                    {timeLabel}
                    {arg.event.extendedProps.childName
                      ? ` · ${String(arg.event.extendedProps.childName)}`
                      : ""}
                  </div>
                  {classificationStatus === "unclassified" ? (
                    <div className="truncate">Needs classification</div>
                  ) : null}
                  {incomplete ? <div className="truncate">Incomplete</div> : null}
                  {transportSummary ? <div className="truncate">{transportSummary}</div> : null}
                </button>
              );
            }}
          />
        </div>
      ) : null}

      {activeViewMode === "all-days" ? (
        <div className="space-y-3">
          <div className="tint-panel flex items-center justify-between px-4 py-3">
            <div>
              <h3 className="text-sm font-semibold text-[var(--foreground)]">
                {new Intl.DateTimeFormat("en-GB", {
                  month: "long",
                  year: "numeric",
                }).format(allDaysMonth)}
              </h3>
              <p className="text-xs text-[var(--muted-foreground)]">
                Browse one month at a time
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                className="secondary-action h-9 px-3 text-sm"
                onClick={() =>
                  setAllDaysMonth(
                    (current) => new Date(current.getFullYear(), current.getMonth() - 1, 1),
                  )
                }
                type="button"
              >
                Previous month
              </button>
              <button
                className="secondary-action h-9 px-3 text-sm"
                onClick={() =>
                  setAllDaysMonth(
                    (current) => new Date(current.getFullYear(), current.getMonth() + 1, 1),
                  )
                }
                type="button"
              >
                Next month
              </button>
            </div>
          </div>

          {allDaysRows.map((row) => (
            <div
              key={row.date.toISOString()}
              className={`tint-panel ${
                row.events.length === 0 ? "px-4 py-2.5" : "p-4"
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold">{formatAllDaysDate(row.date)}</h3>
                <span className="text-xs text-[var(--muted-foreground)]">
                  {row.events.length === 0
                    ? "No activity"
                    : `${row.events.length} event${row.events.length === 1 ? "" : "s"}`}
                </span>
              </div>

              {row.events.length === 0 ? (
                <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                  No activity scheduled.
                </p>
              ) : (
                <div className="mt-3 space-y-2">
                  {row.events.map((event) => (
                    <button
                      key={event.id}
                      className="block w-full text-left"
                      onClick={() => {
                        setSelectedEventId(event.id);
                      }}
                      type="button"
                    >
                      <EventListCard event={event} />
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      ) : null}

      {activeViewMode === "hidden" ? (
        <div className="space-y-4">
          {filteredHiddenEvents.length === 0 ? (
            <div className="soft-panel border-dashed p-6 text-sm text-[var(--muted-foreground)]">
              No hidden events match the current filters.
            </div>
          ) : (
            filteredHiddenEvents.map((event) => (
              <EventListCard
                key={event.id}
                action={(formData) => runAction(unhideEvent, formData)}
                actionLabel="Unhide"
                event={event}
              />
            ))
          )}
        </div>
      ) : null}

      {selectedEvent ? (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/35 p-4">
          <div
            key={selectedEventRenderKey}
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-[1.75rem] border border-[var(--border)] bg-white shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border)] px-6 py-5">
              <div>
                <p className="text-sm font-medium text-[var(--brand)]">
                  {selectedEvent.extendedProps.childName}
                  {selectedEvent.extendedProps.teamName
                    ? ` · ${selectedEvent.extendedProps.teamName}`
                    : ""}
                </p>
                <h2 className="mt-2 text-2xl font-semibold tracking-tight">
                  {selectedEvent.title}
                </h2>
              </div>
              <button
                className="secondary-action h-10 px-4"
                onClick={() => setSelectedEventId(null)}
                type="button"
              >
                Close
              </button>
            </div>

            <div className="overflow-y-auto px-6 py-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl bg-[var(--surface)] p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--muted-foreground)]">
                    Schedule
                  </p>
                  <p className="mt-3 text-sm">{formatDateTimeLabel(selectedEvent.start)}</p>
                  <p className="mt-1 text-sm text-[var(--muted-foreground)]">
                    {selectedEvent.end
                      ? `Ends ${formatTime12(selectedEvent.end)}`
                      : "No end time"}
                  </p>
                </div>
                <div className="rounded-2xl bg-[var(--surface)] p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--muted-foreground)]">
                    Venue and source
                  </p>
                  <p className="mt-3 text-sm">
                    {selectedEvent.extendedProps.venue || "Venue missing"}
                  </p>
                  <p className="mt-1 text-sm text-[var(--muted-foreground)]">
                    {selectedEvent.extendedProps.orgName || "No organisation"}
                    {selectedEvent.extendedProps.sourceLabel
                      ? ` · ${selectedEvent.extendedProps.sourceLabel}`
                      : ""}
                  </p>
                </div>
                <div className="rounded-2xl bg-[var(--surface)] p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--muted-foreground)]">
                    Availability and coach decision
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {(() => {
                      const availability = formatAvailabilityLabel(
                        selectedEvent.extendedProps.availability,
                      );
                      const coachSelection = formatCoachSelectionLabel(
                        selectedEvent.extendedProps.selected,
                      );

                      return (
                        <>
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-medium ${statusChipClassName(availability.tone)}`}
                          >
                            {availability.label}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-medium ${statusChipClassName(coachSelection.tone)}`}
                          >
                            {coachSelection.label}
                          </span>
                        </>
                      );
                    })()}
                  </div>
                </div>
                <div className="rounded-2xl bg-[var(--surface)] p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--muted-foreground)]">
                    Transport
                  </p>
                  <p className="mt-3 text-sm">
                    {selectedEvent.extendedProps.transportSummary || "No transport assigned"}
                  </p>
                </div>
              </div>

              <div className="mt-4 rounded-2xl bg-[var(--surface)] p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--muted-foreground)]">
                  Notes
                </p>
                <p className="mt-3 whitespace-pre-wrap text-sm text-[var(--foreground)]">
                  {selectedEvent.extendedProps.notes || "No notes from the source feed."}
                </p>
              </div>

              <details className="mt-4 rounded-2xl bg-[var(--surface)] p-4" open>
                <summary className="cursor-pointer text-sm font-semibold">
                  Edit event details
                </summary>
                <form
                  action={(formData) => runAction(upsertEventDetails, formData)}
                  className="mt-4 grid gap-3"
                >
                  <input name="eventId" type="hidden" value={selectedEvent.id} />
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Title</label>
                      <input
                        className={inputClassName()}
                        defaultValue={selectedEvent.title}
                        name="title"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Type</label>
                      <select
                        className={selectClassName()}
                        defaultValue={selectedEvent.extendedProps.type}
                        name="type"
                      >
                        <option value="fixture">Fixture</option>
                        <option value="training">Training</option>
                        <option value="other">Other</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Date</label>
                      <input
                        className={inputClassName()}
                        defaultValue={toDateInputValue(selectedEvent.start)}
                        name="date"
                        type="date"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Start time</label>
                      <input
                        className={inputClassName()}
                        defaultValue={toTimeInputValue(selectedEvent.start)}
                        name="startTime"
                        type="time"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">End time</label>
                      <input
                        className={inputClassName()}
                        defaultValue={toTimeInputValue(selectedEvent.end)}
                        name="endTime"
                        type="time"
                      />
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Opponent</label>
                      <input
                        className={inputClassName()}
                        defaultValue={selectedEvent.extendedProps.opponent ?? ""}
                        name="opponent"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Venue</label>
                      <input
                        className={inputClassName()}
                        defaultValue={selectedEvent.extendedProps.venue ?? ""}
                        name="venue"
                      />
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Venue address</label>
                      <input
                        className={inputClassName()}
                        defaultValue={selectedEvent.extendedProps.venueAddress ?? ""}
                        name="venueAddress"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Home / away</label>
                      <select
                        className={selectClassName()}
                        defaultValue={selectedEvent.extendedProps.homeAway ?? ""}
                        name="homeAway"
                      >
                        <option value="">Unset</option>
                        <option value="home">Home</option>
                        <option value="away">Away</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Sport</label>
                      <select
                        className={selectClassName()}
                        defaultValue={selectedEvent.extendedProps.sport ?? ""}
                        name="sport"
                      >
                        <option value="">Unset</option>
                        {availableSports.map((sport) => (
                          <option key={sport} value={sport}>
                            {sport}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Status</label>
                      <select
                        className={selectClassName()}
                        defaultValue={selectedEvent.extendedProps.status}
                        name="status"
                      >
                        <option value="confirmed">Confirmed</option>
                        <option value="tentative">Tentative</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Availability</label>
                      <select
                        className={selectClassName()}
                        defaultValue={selectedEvent.extendedProps.availability}
                        name="availability"
                      >
                        <option value="available">Available</option>
                        <option value="unavailable">Unavailable</option>
                        <option value="unknown">Unknown</option>
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Coach selection</label>
                      <select
                        className={selectClassName()}
                        defaultValue={selectedEvent.extendedProps.selected}
                        name="selected"
                      >
                        <option value="selected">Selected</option>
                        <option value="not_selected">Not selected</option>
                        <option value="unknown">Unknown</option>
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Priority</label>
                      <input
                        className={inputClassName()}
                        defaultValue={selectedEvent.extendedProps.priority ?? ""}
                        min="1"
                        name="priority"
                        type="number"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium">Notes</label>
                    <textarea
                      className={textAreaClassName()}
                      defaultValue={selectedEvent.extendedProps.notes ?? ""}
                      name="notes"
                      rows={3}
                    />
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <button
                      className="inline-flex h-10 items-center justify-center rounded-full bg-[var(--foreground)] px-4 text-sm font-semibold text-white"
                      disabled={isPending}
                      type="submit"
                    >
                      Save changes
                    </button>
                  </div>
                </form>
              </details>

              <details className="mt-4 rounded-2xl bg-[var(--surface)] p-4">
                <summary className="cursor-pointer text-sm font-semibold">Transport</summary>
                <form
                  action={(formData) => runAction(updateTransportAssignment, formData)}
                  className="mt-4 grid gap-3"
                >
                  <input name="eventId" type="hidden" value={selectedEvent.id} />
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Drop-off contact</label>
                      <select
                        className={selectClassName()}
                        defaultValue={selectedEvent.extendedProps.dropOffContactId ?? ""}
                        name="dropOffContactId"
                      >
                        <option value="">None selected</option>
                        {contacts.map((contact) => (
                          <option key={contact.id} value={contact.id}>
                            {contact.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Pick-up contact</label>
                      <select
                        className={selectClassName()}
                        defaultValue={selectedEvent.extendedProps.pickUpContactId ?? ""}
                        name="pickUpContactId"
                      >
                        <option value="">None selected</option>
                        {contacts.map((contact) => (
                          <option key={contact.id} value={contact.id}>
                            {contact.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <input
                      className={inputClassName()}
                      defaultValue={selectedEvent.extendedProps.dropOffFreetext ?? ""}
                      name="dropOffFreetext"
                      placeholder="Drop-off free text"
                    />
                    <input
                      className={inputClassName()}
                      defaultValue={selectedEvent.extendedProps.pickUpFreetext ?? ""}
                      name="pickUpFreetext"
                      placeholder="Pick-up free text"
                    />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <input
                      className={inputClassName()}
                      defaultValue={selectedEvent.extendedProps.dropOffNotes ?? ""}
                      name="dropOffNotes"
                      placeholder="Drop-off notes"
                    />
                    <input
                      className={inputClassName()}
                      defaultValue={selectedEvent.extendedProps.pickUpNotes ?? ""}
                      name="pickUpNotes"
                      placeholder="Pick-up notes"
                    />
                  </div>

                  <label className="flex items-center gap-3 text-sm">
                    <input
                      defaultChecked={selectedEvent.extendedProps.bothParentsAttending}
                      name="bothParentsAttending"
                      type="checkbox"
                    />
                    Both parents watching
                  </label>

                  <div className="flex flex-wrap gap-3">
                    <button
                      className="inline-flex h-10 items-center justify-center rounded-full bg-[var(--foreground)] px-4 text-sm font-semibold text-white"
                      disabled={isPending}
                      type="submit"
                    >
                      Save transport
                    </button>
                  </div>
                </form>
              </details>

              <form
                action={(formData) => runAction(hideEvent, formData, { closeModal: true })}
                className="mt-4"
              >
                <input name="eventId" type="hidden" value={selectedEvent.id} />
                <button
                  className="secondary-action h-10 px-4"
                  disabled={isPending}
                  type="submit"
                >
                  Hide event
                </button>
              </form>
            </div>
          </div>
        </div>
      ) : null}

      {showCreateModal ? (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/35 p-4">
          <div className="w-full max-w-2xl rounded-[1.75rem] border border-[var(--border)] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-[var(--brand)]">Manual event</p>
                <h2 className="mt-2 text-2xl font-semibold tracking-tight">
                  Add a calendar entry
                </h2>
              </div>
              <button
                className="secondary-action h-10 px-4"
                onClick={() => setShowCreateModal(false)}
                type="button"
              >
                Close
              </button>
            </div>

            <form
              action={(formData) =>
                runAction(createManualEvent, formData, {
                  after: () => setShowCreateModal(false),
                })
              }
              className="mt-6 grid gap-3"
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Child</label>
                  <select className={selectClassName()} name="childId" required>
                    <option value="">Select child</option>
                    {calendarChildren.map((child) => (
                      <option key={child.id} value={child.id}>
                        {child.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Organisation</label>
                  <select className={selectClassName()} name="orgId">
                    <option value="">Optional</option>
                    {organisations.map((org) => (
                      <option key={org.id} value={org.id}>
                        {org.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Team</label>
                  <select className={selectClassName()} name="teamId">
                    <option value="">Optional</option>
                    {calendarChildren.flatMap((child) =>
                      child.teams.map((team) => (
                        <option key={team.id} value={team.id}>
                          {child.name} · {team.name} · {team.orgName}
                        </option>
                      )),
                    )}
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Type</label>
                  <select className={selectClassName()} defaultValue="other" name="type">
                    <option value="fixture">Fixture</option>
                    <option value="training">Training</option>
                    <option value="other">Other</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Title</label>
                  <input className={inputClassName()} name="title" required />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Sport</label>
                  <select className={selectClassName()} name="sport">
                    <option value="">Unset</option>
                    {availableSports.map((sport) => (
                      <option key={sport} value={sport}>
                        {sport}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Date</label>
                  <input className={inputClassName()} name="date" required type="date" />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Start time</label>
                  <input className={inputClassName()} name="startTime" type="time" />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">End time</label>
                  <input className={inputClassName()} name="endTime" type="time" />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Opponent</label>
                  <input className={inputClassName()} name="opponent" />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Venue</label>
                  <input className={inputClassName()} name="venue" />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Home / away</label>
                  <select className={selectClassName()} defaultValue="" name="homeAway">
                    <option value="">Unset</option>
                    <option value="home">Home</option>
                    <option value="away">Away</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Venue address</label>
                  <input className={inputClassName()} name="venueAddress" />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Priority</label>
                  <input className={inputClassName()} min="1" name="priority" type="number" />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Notes</label>
                <textarea className={textAreaClassName()} name="notes" rows={3} />
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  className="inline-flex h-10 items-center justify-center rounded-full bg-[var(--foreground)] px-4 text-sm font-semibold text-white"
                  disabled={isPending}
                  type="submit"
                >
                  Create event
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
