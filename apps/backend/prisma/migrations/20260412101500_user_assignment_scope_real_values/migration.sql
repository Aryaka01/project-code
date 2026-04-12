-- Convert UserAssignmentScope numeric IDs to real string values and rename columns.

-- Remove FKs/indexes that depend on old numeric columns.
ALTER TABLE "user_assignment_scopes" DROP CONSTRAINT IF EXISTS "user_assignment_scopes_tenant_id_fkey";
ALTER TABLE "user_assignment_scopes" DROP CONSTRAINT IF EXISTS "user_assignment_scopes_project_id_fkey";

DROP INDEX IF EXISTS "user_assignment_scopes_assignment_id_scope_type_scope_id_key";
DROP INDEX IF EXISTS "user_assignment_scopes_tenant_id_idx";
DROP INDEX IF EXISTS "user_assignment_scopes_project_id_idx";

-- Temporary string columns to hold converted values.
ALTER TABLE "user_assignment_scopes"
  ADD COLUMN "scope_new" VARCHAR(255),
  ADD COLUMN "tenant_new" VARCHAR(255),
  ADD COLUMN "project_new" VARCHAR(255);

-- Scope value: prefer scope_label, fallback to old numeric id.
UPDATE "user_assignment_scopes"
SET "scope_new" = COALESCE(NULLIF(TRIM("scope_label"), ''), "scope_id"::text);

-- Tenant value: lookup tenant name, fallback to old numeric id as text.
UPDATE "user_assignment_scopes" uas
SET "tenant_new" = t."name"
FROM "tenants" t
WHERE uas."tenant_id" = t."id";

UPDATE "user_assignment_scopes"
SET "tenant_new" = "tenant_id"::text
WHERE "tenant_new" IS NULL AND "tenant_id" IS NOT NULL;

-- Project value: lookup project name, fallback to old numeric id as text.
UPDATE "user_assignment_scopes" uas
SET "project_new" = tp."name"
FROM "tenant_projects" tp
WHERE uas."project_id" = tp."id";

UPDATE "user_assignment_scopes"
SET "project_new" = "project_id"::text
WHERE "project_new" IS NULL AND "project_id" IS NOT NULL;

-- Rename timestamp columns as requested.
ALTER TABLE "user_assignment_scopes" RENAME COLUMN "created_at" TO "created_on";
ALTER TABLE "user_assignment_scopes" RENAME COLUMN "updated_at" TO "updated_on";

-- Replace old numeric columns with new string columns.
ALTER TABLE "user_assignment_scopes"
  DROP COLUMN "scope_id",
  DROP COLUMN "tenant_id",
  DROP COLUMN "project_id";

ALTER TABLE "user_assignment_scopes" RENAME COLUMN "scope_new" TO "scope";
ALTER TABLE "user_assignment_scopes" RENAME COLUMN "tenant_new" TO "tenant";
ALTER TABLE "user_assignment_scopes" RENAME COLUMN "project_new" TO "project";

UPDATE "user_assignment_scopes"
SET "scope" = 'UNKNOWN'
WHERE "scope" IS NULL OR TRIM("scope") = '';

ALTER TABLE "user_assignment_scopes"
  ALTER COLUMN "scope" SET NOT NULL;

-- Recreate indexes for new column names.
CREATE UNIQUE INDEX "user_assignment_scopes_assignment_id_scope_type_scope_key"
  ON "user_assignment_scopes"("assignment_id", "scope_type", "scope");

CREATE INDEX "user_assignment_scopes_tenant_idx"
  ON "user_assignment_scopes"("tenant");

CREATE INDEX "user_assignment_scopes_project_idx"
  ON "user_assignment_scopes"("project");
