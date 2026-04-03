"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type {
  AvailabilityStatus,
  CoachSelectionStatus,
  EventStatus,
  EventType,
  FeedTopologyType,
  HomeAway,
} from "@prisma/client";
import { db } from "@/lib/db";
import { inferLanaClassification } from "@/lib/lana-classification";

async function getPrimaryFamily() {
  const family = await db.family.findFirst({
    orderBy: {
      createdAt: "asc",
    },
  });

  if (!family) {
    throw new Error("No family configured");
  }

  return family;
}

function parseEventType(value: string, fallback: EventType): EventType {
  if (value === "fixture" || value === "training" || value === "other") {
    return value;
  }

  return fallback;
}

function parseHomeAway(value: string, allowNull = true): HomeAway | null {
  if (value === "home" || value === "away") {
    return value;
  }

  return allowNull ? null : "home";
}

function parseEventStatus(value: string, fallback: EventStatus): EventStatus {
  if (value === "confirmed" || value === "tentative" || value === "cancelled") {
    return value;
  }

  return fallback;
}

function parseAvailability(
  value: string,
  fallback: AvailabilityStatus,
): AvailabilityStatus {
  if (value === "available" || value === "unavailable" || value === "unknown") {
    return value;
  }

  return fallback;
}

function parseCoachSelection(
  value: string,
  fallback: CoachSelectionStatus,
): CoachSelectionStatus {
  if (value === "selected" || value === "not_selected" || value === "unknown") {
    return value;
  }

  return fallback;
}

function parseFeedTopologyType(value: string): FeedTopologyType {
  if (value === "single_team" || value === "club_level" || value === "multi_org") {
    return value;
  }

  throw new Error("A valid feed topology is required");
}

function redirectFeedValidationError(message: string): never {
  redirect(`/settings?feedError=${encodeURIComponent(message)}`);
}

function slugifySportName(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

async function getOrganisationForContext(
  familyId: string,
  name: string,
  contextSport: string,
) {
  return db.organisation.findUnique({
    where: {
      familyId_name_contextSport: {
        familyId,
        name,
        contextSport,
      },
    },
    select: {
      id: true,
      name: true,
      contextSport: true,
    },
  });
}

export async function updateFamilySetup(formData: FormData) {
  const family = await getPrimaryFamily();
  const familyName = String(formData.get("familyName") ?? "").trim();

  await db.family.update({
    where: {
      id: family.id,
    },
    data: {
      name: familyName,
      setupComplete: Boolean(familyName),
    },
  });

  const children = await db.child.findMany({
    where: {
      familyId: family.id,
    },
    select: {
      id: true,
    },
  });

  for (const child of children) {
    const name = String(formData.get(`childName:${child.id}`) ?? "").trim();
    const baseColour = String(formData.get(`childColour:${child.id}`) ?? "").trim();

    await db.child.update({
      where: {
        id: child.id,
      },
      data: {
        name,
        baseColour,
        avatarInitials: name.slice(0, 2).toUpperCase() || "?",
      },
    });
  }

  revalidatePath("/setup");
  revalidatePath("/settings");
  revalidatePath("/");
}

export async function addSportType(formData: FormData) {
  const family = await getPrimaryFamily();
  const name = String(formData.get("name") ?? "").trim();

  if (!name) {
    throw new Error("Sport name is required");
  }

  const slug = slugifySportName(name);

  if (!slug) {
    throw new Error("Sport name is invalid");
  }

  await db.sportType.upsert({
    where: {
      familyId_slug: {
        familyId: family.id,
        slug,
      },
    },
    update: {
      name,
    },
    create: {
      familyId: family.id,
      name,
      slug,
    },
  });

  revalidatePath("/settings");
  revalidatePath("/setup");
  revalidatePath("/queue");
  revalidatePath("/calendar");
}

export async function deleteSportType(formData: FormData) {
  const sportTypeId = String(formData.get("sportTypeId") ?? "").trim();

  if (!sportTypeId) {
    throw new Error("Sport type is required");
  }

  await db.sportType.delete({
    where: {
      id: sportTypeId,
    },
  });

  revalidatePath("/settings");
  revalidatePath("/setup");
  revalidatePath("/queue");
  revalidatePath("/calendar");
}

export async function syncConfiguredFeeds() {
  const { syncFeed } = await import("@/lib/feeds/sync-feed");
  const family = await getPrimaryFamily();
  const feeds = await db.calendarFeed.findMany({
    where: {
      child: {
        familyId: family.id,
      },
      url: {
        not: "",
      },
    },
    select: {
      id: true,
    },
  });

  for (const feed of feeds) {
    await syncFeed(feed.id);
  }

  revalidatePath("/setup");
  revalidatePath("/queue");
  revalidatePath("/calendar");
  revalidatePath("/settings");
}

export async function classifyQueueEvent(formData: FormData) {
  const eventId = String(formData.get("eventId") ?? "");
  const teamId = String(formData.get("teamId") ?? "");
  const orgId = String(formData.get("orgId") ?? "").trim();
  const childId = String(formData.get("childId") ?? "").trim();
  const newTeamName = String(formData.get("newTeamName") ?? "").trim();
  const sport = String(formData.get("sport") ?? "").trim();
  const customSport = String(formData.get("customSport") ?? "").trim();

  if (!eventId) {
    throw new Error("Event is required to classify");
  }

  let resolvedTeamId = teamId || null;
  let resolvedOrgId = orgId || null;
  let resolvedChildId = childId || null;
  let resolvedSport = sport || customSport || null;
  let resolvedType: EventType | null = null;
  let resolvedStatus: EventStatus | null = null;

  const sourceEvent = await db.event.findUnique({
    where: {
      id: eventId,
    },
    select: {
      title: true,
      notes: true,
      venue: true,
      opponent: true,
      childId: true,
      child: {
        select: {
          familyId: true,
        },
      },
    },
  });

  if (!sourceEvent) {
    throw new Error("Event is required to classify");
  }

  const hintedClassification = inferLanaClassification(
    [
      sourceEvent.title,
      sourceEvent.notes,
      sourceEvent.venue,
      sourceEvent.opponent,
    ]
      .filter(Boolean)
      .join(" "),
  );

  resolvedChildId = resolvedChildId || sourceEvent.childId;

  if (hintedClassification) {
    const hintedOrganisation = await getOrganisationForContext(
      sourceEvent.child.familyId,
      hintedClassification.orgName,
      hintedClassification.contextSport,
    );

    resolvedOrgId = resolvedOrgId || hintedOrganisation?.id || null;
    resolvedSport = resolvedSport || hintedClassification.sport;
    resolvedType = hintedClassification.type ?? resolvedType;
    resolvedStatus = hintedClassification.status ?? resolvedStatus;

    if (
      !resolvedTeamId &&
      resolvedOrgId &&
      resolvedChildId &&
      hintedClassification.teamName
    ) {
      const hintedTeam = await db.team.findUnique({
        where: {
          orgId_childId_name: {
            orgId: resolvedOrgId,
            childId: resolvedChildId,
            name: hintedClassification.teamName,
          },
        },
        select: {
          id: true,
          orgId: true,
          childId: true,
          sport: true,
        },
      });

      if (hintedTeam) {
        resolvedTeamId = hintedTeam.id;
        resolvedOrgId = hintedTeam.orgId;
        resolvedChildId = hintedTeam.childId;
        resolvedSport = hintedTeam.sport;
      }
    }
  }

  if (resolvedTeamId) {
    const team = await db.team.findUnique({
      where: {
        id: resolvedTeamId,
      },
      select: {
        id: true,
        orgId: true,
        childId: true,
        sport: true,
      },
    });

    if (!team) {
      throw new Error("Selected team not found");
    }

    resolvedTeamId = team.id;
    resolvedOrgId = team.orgId;
    resolvedChildId = team.childId;
    resolvedSport = team.sport;
  } else if (resolvedOrgId && resolvedChildId && newTeamName) {
    const team = await db.team.upsert({
      where: {
        orgId_childId_name: {
          orgId: resolvedOrgId,
          childId: resolvedChildId,
          name: newTeamName,
        },
      },
      update: {
        sport: resolvedSport || "Other",
      },
      create: {
        orgId: resolvedOrgId,
        childId: resolvedChildId,
        name: newTeamName,
        sport: resolvedSport || "Other",
        colour: "#64748b",
      },
      select: {
        id: true,
        orgId: true,
        childId: true,
        sport: true,
      },
    });

    resolvedTeamId = team.id;
    resolvedOrgId = team.orgId;
    resolvedChildId = team.childId;
    resolvedSport = team.sport;
  }

  if (!resolvedChildId) {
    throw new Error("Child is required to classify");
  }

  if (!resolvedOrgId && !resolvedTeamId) {
    revalidatePath("/queue");
    return;
  }

  await db.eventOverride.upsert({
    where: {
      eventId,
    },
    update: {
      childId: resolvedChildId,
      teamId: resolvedTeamId,
      orgId: resolvedOrgId,
      type: resolvedType,
      sport: resolvedSport,
      status: resolvedStatus,
      classificationStatus: "classified",
    },
    create: {
      eventId,
      childId: resolvedChildId,
      teamId: resolvedTeamId,
      orgId: resolvedOrgId,
      type: resolvedType,
      sport: resolvedSport,
      status: resolvedStatus,
      classificationStatus: "classified",
    },
  });

  revalidatePath("/queue");
  revalidatePath("/calendar");
}

export async function classifyAllRecognizedQueueEvents() {
  const family = await getPrimaryFamily();
  const events = await db.event.findMany({
    where: {
      hiddenAt: null,
      child: {
        familyId: family.id,
      },
    },
    include: {
      child: {
        select: {
          id: true,
        },
      },
      override: true,
    },
    orderBy: {
      date: "asc",
    },
  });

  const organisations = await db.organisation.findMany({
    where: {
      familyId: family.id,
    },
    select: {
      id: true,
      name: true,
      contextSport: true,
    },
  });

  const teams = await db.team.findMany({
    where: {
      child: {
        familyId: family.id,
      },
    },
    select: {
      id: true,
      orgId: true,
      childId: true,
      name: true,
      sport: true,
    },
  });

  for (const event of events) {
    const effectiveClassificationStatus =
      event.override?.classificationStatus ?? event.classificationStatus;

    if (effectiveClassificationStatus !== "unclassified") {
      continue;
    }

    const hint = inferLanaClassification(
      [event.title, event.notes, event.venue, event.opponent].filter(Boolean).join(" "),
    );

    if (!hint) {
      continue;
    }

    const organisation = organisations.find(
      (candidate) =>
        candidate.name === hint.orgName && candidate.contextSport === hint.contextSport,
    );

    if (!organisation) {
      continue;
    }

    const team =
      hint.teamName === null
        ? null
        : teams.find(
            (candidate) =>
              candidate.orgId === organisation.id &&
              candidate.childId === event.child.id &&
              candidate.name === hint.teamName,
          ) ?? null;

    await db.eventOverride.upsert({
      where: {
        eventId: event.id,
      },
      update: {
        childId: event.child.id,
        teamId: team?.id ?? null,
        orgId: organisation.id,
        type: hint.type,
        sport: hint.sport,
        status: hint.status,
        classificationStatus: "classified",
      },
      create: {
        eventId: event.id,
        childId: event.child.id,
        teamId: team?.id ?? null,
        orgId: organisation.id,
        type: hint.type,
        sport: hint.sport,
        status: hint.status,
        classificationStatus: "classified",
      },
    });
  }

  revalidatePath("/queue");
  revalidatePath("/calendar");
}

export async function dismissQueueEvent(formData: FormData) {
  const eventId = String(formData.get("eventId") ?? "");

  if (!eventId) {
    throw new Error("Event is required");
  }

  await db.eventOverride.upsert({
    where: {
      eventId,
    },
    update: {
      classificationStatus: "dismissed",
    },
    create: {
      eventId,
      classificationStatus: "dismissed",
    },
  });

  revalidatePath("/queue");
  revalidatePath("/calendar");
}

export async function updateTransportAssignment(formData: FormData) {
  const eventId = String(formData.get("eventId") ?? "");

  if (!eventId) {
    throw new Error("Event is required");
  }

  const dropOffContactId = String(formData.get("dropOffContactId") ?? "").trim();
  const dropOffFreetext = String(formData.get("dropOffFreetext") ?? "").trim();
  const pickUpContactId = String(formData.get("pickUpContactId") ?? "").trim();
  const pickUpFreetext = String(formData.get("pickUpFreetext") ?? "").trim();
  const dropOffNotes = String(formData.get("dropOffNotes") ?? "").trim();
  const pickUpNotes = String(formData.get("pickUpNotes") ?? "").trim();
  const bothParentsAttending = formData.get("bothParentsAttending") === "on";

  await db.transport.upsert({
    where: {
      eventId,
    },
    update: {
      dropOffContactId: dropOffContactId || null,
      dropOffFreetext: dropOffFreetext || null,
      pickUpContactId: pickUpContactId || null,
      pickUpFreetext: pickUpFreetext || null,
      dropOffNotes: dropOffNotes || null,
      pickUpNotes: pickUpNotes || null,
      bothParentsAttending,
    },
    create: {
      eventId,
      dropOffContactId: dropOffContactId || null,
      dropOffFreetext: dropOffFreetext || null,
      pickUpContactId: pickUpContactId || null,
      pickUpFreetext: pickUpFreetext || null,
      dropOffNotes: dropOffNotes || null,
      pickUpNotes: pickUpNotes || null,
      bothParentsAttending,
    },
  });

  revalidatePath("/");
  revalidatePath("/calendar");
}

export async function upsertEventDetails(formData: FormData) {
  const eventId = String(formData.get("eventId") ?? "").trim();
  const title = String(formData.get("title") ?? "").trim();
  const type = String(formData.get("type") ?? "").trim();
  const date = String(formData.get("date") ?? "").trim();
  const startTime = String(formData.get("startTime") ?? "").trim();
  const endTime = String(formData.get("endTime") ?? "").trim();
  const opponent = String(formData.get("opponent") ?? "").trim();
  const venue = String(formData.get("venue") ?? "").trim();
  const venueAddress = String(formData.get("venueAddress") ?? "").trim();
  const homeAway = String(formData.get("homeAway") ?? "").trim();
  const sport = String(formData.get("sport") ?? "").trim();
  const notes = String(formData.get("notes") ?? "").trim();
  const status = String(formData.get("status") ?? "").trim();
  const availability = String(formData.get("availability") ?? "").trim();
  const selected = String(formData.get("selected") ?? "").trim();
  const priority = String(formData.get("priority") ?? "").trim();

  if (!eventId) {
    throw new Error("Event is required");
  }

  const baseEvent = await db.event.findUnique({
    where: {
      id: eventId,
    },
  });

  if (!baseEvent) {
    throw new Error("Event not found");
  }

  const parsedDate = date ? new Date(date) : null;
  const parsedStartTime =
    date && startTime ? new Date(`${date}T${startTime}`) : null;
  const parsedEndTime = date && endTime ? new Date(`${date}T${endTime}`) : null;
  const nextType = parseEventType(type, baseEvent.type);
  const nextHomeAway = nextType === "training" ? null : homeAway || null;
  const nextStatus = parseEventStatus(status, baseEvent.status);
  const nextAvailability = parseAvailability(availability, baseEvent.availability);
  const nextSelected = parseCoachSelection(selected, baseEvent.selected);
  const nextPriority = priority ? Number.parseInt(priority, 10) : null;
  const nextIncomplete =
    !parsedStartTime || (nextType === "fixture" && (!venue || !nextHomeAway));

  await db.eventOverride.upsert({
    where: {
      eventId,
    },
    update: {
      title: title || null,
      type: nextType,
      date: parsedDate,
      startTime: parsedStartTime,
      endTime: parsedEndTime,
      opponent: opponent || null,
      venue: venue || null,
      venueAddress: venueAddress || null,
      homeAway: parseHomeAway(nextHomeAway ?? ""),
      sport: sport || null,
      notes: notes || null,
      status: nextStatus,
      availability: nextAvailability,
      selected: nextSelected,
      priority: nextPriority,
    },
    create: {
      eventId,
      title: title || null,
      type: nextType,
      date: parsedDate,
      startTime: parsedStartTime,
      endTime: parsedEndTime,
      opponent: opponent || null,
      venue: venue || null,
      venueAddress: venueAddress || null,
      homeAway: parseHomeAway(nextHomeAway ?? ""),
      sport: sport || null,
      notes: notes || null,
      status: nextStatus,
      availability: nextAvailability,
      selected: nextSelected,
      priority: nextPriority,
    },
  });

  await db.event.update({
    where: {
      id: eventId,
    },
    data: {
      incomplete: nextIncomplete,
    },
  });

  revalidatePath("/calendar");
  revalidatePath("/");
}

export async function hideEvent(formData: FormData) {
  const eventId = String(formData.get("eventId") ?? "").trim();

  if (!eventId) {
    throw new Error("Event is required");
  }

  await db.event.update({
    where: {
      id: eventId,
    },
    data: {
      hiddenAt: new Date(),
    },
  });

  revalidatePath("/calendar");
  revalidatePath("/");
}

export async function unhideEvent(formData: FormData) {
  const eventId = String(formData.get("eventId") ?? "").trim();

  if (!eventId) {
    throw new Error("Event is required");
  }

  await db.event.update({
    where: {
      id: eventId,
    },
    data: {
      hiddenAt: null,
    },
  });

  revalidatePath("/calendar");
  revalidatePath("/queue");
  revalidatePath("/");
}

export async function createManualEvent(formData: FormData) {
  const childId = String(formData.get("childId") ?? "").trim();
  const orgId = String(formData.get("orgId") ?? "").trim();
  const teamId = String(formData.get("teamId") ?? "").trim();
  const title = String(formData.get("title") ?? "").trim();
  const type = String(formData.get("type") ?? "").trim() || "other";
  const date = String(formData.get("date") ?? "").trim();
  const startTime = String(formData.get("startTime") ?? "").trim();
  const endTime = String(formData.get("endTime") ?? "").trim();
  const opponent = String(formData.get("opponent") ?? "").trim();
  const venue = String(formData.get("venue") ?? "").trim();
  const venueAddress = String(formData.get("venueAddress") ?? "").trim();
  const homeAway = String(formData.get("homeAway") ?? "").trim();
  const sport = String(formData.get("sport") ?? "").trim();
  const notes = String(formData.get("notes") ?? "").trim();
  const priority = String(formData.get("priority") ?? "").trim();

  if (!childId || !title || !date) {
    throw new Error("Child, title, and date are required");
  }

  const parsedDate = new Date(date);
  const parsedStartTime = startTime ? new Date(`${date}T${startTime}`) : null;
  const parsedEndTime = endTime ? new Date(`${date}T${endTime}`) : null;
  const nextType = parseEventType(type, "other");
  const nextHomeAway = nextType === "training" ? null : homeAway || null;

  await db.event.create({
    data: {
      childId,
      orgId: orgId || null,
      teamId: teamId || null,
      type: nextType,
      date: parsedDate,
      startTime: parsedStartTime,
      endTime: parsedEndTime,
      opponent: opponent || null,
      venue: venue || null,
      venueAddress: venueAddress || null,
      homeAway: parseHomeAway(nextHomeAway ?? ""),
      sport: sport || null,
      title,
      notes: notes || null,
      source: "manual",
      dedupeKey: `manual:${childId}:${title}:${parsedDate.toISOString()}`,
      status: "confirmed",
      classificationStatus: "classified",
      priority: priority ? Number.parseInt(priority, 10) : null,
      incomplete: !parsedStartTime || (type === "fixture" && (!venue || !nextHomeAway)),
    },
  });

  revalidatePath("/calendar");
  revalidatePath("/");
}

export async function createCalendarFeed(formData: FormData) {
  const displayName = String(formData.get("displayName") ?? "").trim();
  const providerLabel = String(formData.get("providerLabel") ?? "").trim();
  const url = String(formData.get("url") ?? "").trim();
  const rawTopologyType = String(formData.get("topologyType") ?? "").trim();
  const childId = String(formData.get("childId") ?? "").trim();
  const orgId = String(formData.get("orgId") ?? "").trim();
  const teamId = String(formData.get("teamId") ?? "").trim();

  if (!displayName || !providerLabel || !url || !childId || !rawTopologyType) {
    redirectFeedValidationError(
      "Display name, provider, URL, topology, and child are required.",
    );
  }

  let topologyType: FeedTopologyType;

  try {
    topologyType = parseFeedTopologyType(rawTopologyType);
  } catch {
    redirectFeedValidationError("Choose a valid feed topology.");
  }

  if (topologyType === "single_team" && !teamId) {
    redirectFeedValidationError("Single-team feeds must be linked to a team.");
  }

  if (topologyType === "club_level" && !orgId) {
    redirectFeedValidationError("Club-level feeds must be linked to an organisation.");
  }

  await db.calendarFeed.create({
    data: {
      displayName,
      providerLabel,
      url,
      topologyType,
      childId,
      orgId: topologyType === "multi_org" ? null : orgId || null,
      teamId: topologyType === "single_team" ? teamId : null,
      syncStatus: "pending",
    },
  });

  revalidatePath("/settings");
  revalidatePath("/setup");
}

export async function resolveConflictSelection(formData: FormData) {
  const conflictId = String(formData.get("conflictId") ?? "");
  const resolutionEventId = String(formData.get("resolutionEventId") ?? "");

  if (!conflictId || !resolutionEventId) {
    throw new Error("Conflict and resolution event are required");
  }

  await db.conflict.update({
    where: {
      id: conflictId,
    },
    data: {
      resolutionEventId,
      resolvedAt: new Date(),
    },
  });

  revalidatePath("/");
  revalidatePath("/calendar");
}

export async function createShareLink() {
  const family = await getPrimaryFamily();

  await db.shareLink.create({
    data: {
      familyId: family.id,
      token: randomBytes(16).toString("hex"),
    },
  });

  revalidatePath("/settings");
}

export async function revokeShareLink(formData: FormData) {
  const shareLinkId = String(formData.get("shareLinkId") ?? "");

  if (!shareLinkId) {
    throw new Error("Share link is required");
  }

  await db.shareLink.update({
    where: {
      id: shareLinkId,
    },
    data: {
      revokedAt: new Date(),
    },
  });

  revalidatePath("/settings");
}
