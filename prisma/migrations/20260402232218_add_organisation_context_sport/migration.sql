-- AlterTable
ALTER TABLE "Event" ADD COLUMN "priority" INTEGER;

-- AlterTable
ALTER TABLE "EventOverride" ADD COLUMN "priority" INTEGER;

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Organisation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "familyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "contextSport" TEXT NOT NULL DEFAULT '',
    "type" TEXT NOT NULL,
    "colour" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Organisation_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "Family" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Organisation" ("colour", "createdAt", "familyId", "id", "name", "type", "updatedAt") SELECT "colour", "createdAt", "familyId", "id", "name", "type", "updatedAt" FROM "Organisation";
DROP TABLE "Organisation";
ALTER TABLE "new_Organisation" RENAME TO "Organisation";
CREATE UNIQUE INDEX "Organisation_familyId_name_contextSport_key" ON "Organisation"("familyId", "name", "contextSport");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
