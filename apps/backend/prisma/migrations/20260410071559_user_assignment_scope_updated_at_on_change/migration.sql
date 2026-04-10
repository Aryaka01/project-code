-- AlterTable
ALTER TABLE "user_assignment_scopes" ALTER COLUMN "updated_at" DROP NOT NULL;

-- Backfill: keep updated_at null until the first real update.
UPDATE "user_assignment_scopes"
SET "updated_at" = NULL
WHERE "updated_at" IS NOT NULL
  AND DATE("updated_at") = DATE("created_at");
