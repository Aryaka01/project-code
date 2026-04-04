/*
  Warnings:

  - The values [INVESTOR] on the enum `module_portal` will be removed. If these variants are still used in the database, this will fail.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "module_portal_new" AS ENUM ('ADMIN', 'DEPARTMENT', 'APPLICANT');
ALTER TABLE "modules" ALTER COLUMN "portal" TYPE "module_portal_new" USING ("portal"::text::"module_portal_new");
ALTER TYPE "module_portal" RENAME TO "module_portal_old";
ALTER TYPE "module_portal_new" RENAME TO "module_portal";
DROP TYPE "public"."module_portal_old";
COMMIT;
