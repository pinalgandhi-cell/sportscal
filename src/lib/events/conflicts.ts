import type { PrismaClient } from "@prisma/client";
import { db } from "@/lib/db";

type ConflictCandidate = {
  id: string;
  childId: string;
  startTime: Date | null;
  endTime: Date | null;
};

function overlaps(left: ConflictCandidate, right: ConflictCandidate) {
  if (!left.startTime || !left.endTime || !right.startTime || !right.endTime) {
    return false;
  }

  return left.startTime < right.endTime && right.startTime < left.endTime;
}

export function detectConflictingEventSets(events: ConflictCandidate[]) {
  const conflicts: string[][] = [];
  const sorted = [...events].sort((left, right) => {
    const leftTime = left.startTime?.getTime() ?? Number.MAX_SAFE_INTEGER;
    const rightTime = right.startTime?.getTime() ?? Number.MAX_SAFE_INTEGER;

    return leftTime - rightTime;
  });

  for (let index = 0; index < sorted.length; index += 1) {
    const current = sorted[index];
    const overlappingIds = [current.id];

    for (let innerIndex = index + 1; innerIndex < sorted.length; innerIndex += 1) {
      const candidate = sorted[innerIndex];

      if (!overlaps(current, candidate)) {
        continue;
      }

      overlappingIds.push(candidate.id);
    }

    if (overlappingIds.length > 1) {
      conflicts.push(overlappingIds);
    }
  }

  const uniqueConflicts = new Map<string, string[]>();

  for (const conflict of conflicts) {
    const key = [...conflict].sort().join(":");
    uniqueConflicts.set(key, [...new Set(conflict)]);
  }

  return [...uniqueConflicts.values()];
}

export async function recomputeConflictsForChild(
  childId: string,
  prisma: PrismaClient = db,
) {
  const events = await prisma.event.findMany({
    where: {
      childId,
      hiddenAt: null,
      classificationStatus: {
        not: "dismissed",
      },
    },
    select: {
      id: true,
      childId: true,
      startTime: true,
      endTime: true,
    },
  });

  const conflicts = detectConflictingEventSets(events);

  await prisma.$transaction(async (tx) => {
    const existing = await tx.conflict.findMany({
      where: {
        childId,
        resolvedAt: null,
      },
      select: {
        id: true,
      },
    });

    if (existing.length > 0) {
      await tx.conflictEvent.deleteMany({
        where: {
          conflictId: {
            in: existing.map((conflict) => conflict.id),
          },
        },
      });

      await tx.conflict.deleteMany({
        where: {
          id: {
            in: existing.map((conflict) => conflict.id),
          },
        },
      });
    }

    for (const eventIds of conflicts) {
      const conflict = await tx.conflict.create({
        data: {
          childId,
        },
      });

      await tx.conflictEvent.createMany({
        data: eventIds.map((eventId) => ({
          conflictId: conflict.id,
          eventId,
        })),
      });
    }
  });

  return conflicts.length;
}
