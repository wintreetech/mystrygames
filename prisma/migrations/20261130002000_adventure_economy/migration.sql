ALTER TYPE "LedgerKind" ADD VALUE 'STAGE_UNLOCK';
ALTER TYPE "LedgerKind" ADD VALUE 'WELCOME_GRANT';
ALTER TABLE "User" ADD COLUMN "welcomeEligible" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "CaseProgress" ADD COLUMN "adventure" JSONB;
ALTER TABLE "Order" ADD COLUMN "returnPath" TEXT;

CREATE TABLE "CaseStageUnlock" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "caseId" TEXT NOT NULL,
  "stage" INTEGER NOT NULL CHECK ("stage" BETWEEN 1 AND 5),
  "credits" INTEGER NOT NULL CHECK ("credits" >= 0),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CaseStageUnlock_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CaseStageUnlock_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "CaseStageUnlock_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "MysteryCase"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "CaseStageUnlock_userId_caseId_stage_key" ON "CaseStageUnlock"("userId", "caseId", "stage");
CREATE INDEX "CaseStageUnlock_caseId_idx" ON "CaseStageUnlock"("caseId");

UPDATE "Product" SET "active" = false;
INSERT INTO "Product" ("id", "kind", "title", "description", "caseSlugs", "credits", "active")
VALUES ('investigation-credits', 'CREDITS', 'Investigation Credits', 'Credits for unlocking mystery adventure stages.', ARRAY[]::TEXT[], 0, true)
ON CONFLICT ("id") DO NOTHING;
UPDATE "MysteryCase" SET "archived" = true WHERE "slug" = 'the-map-without-north';
