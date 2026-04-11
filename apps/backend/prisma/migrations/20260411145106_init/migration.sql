/*
  Warnings:

  - A unique constraint covering the columns `[uid]` on the table `permissions` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[uid]` on the table `role_permissions` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[uid]` on the table `roles` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[uid]` on the table `user_assignment_permission_overrides` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[uid]` on the table `user_assignment_scopes` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[uid]` on the table `user_role_assignments` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[assignment_identifier]` on the table `user_role_assignments` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[uid]` on the table `users` will be added. If there are existing duplicate values, this will fail.
  - The required column `uid` was added to the `permissions` table with a prisma-level default value. This is not possible if the table is not empty. Please add this column as optional, then populate it before making it required.
  - The required column `uid` was added to the `role_permissions` table with a prisma-level default value. This is not possible if the table is not empty. Please add this column as optional, then populate it before making it required.
  - The required column `uid` was added to the `roles` table with a prisma-level default value. This is not possible if the table is not empty. Please add this column as optional, then populate it before making it required.
  - Added the required column `assignment_identifier` to the `user_assignment_permission_overrides` table without a default value. This is not possible if the table is not empty.
  - The required column `uid` was added to the `user_assignment_permission_overrides` table with a prisma-level default value. This is not possible if the table is not empty. Please add this column as optional, then populate it before making it required.
  - Added the required column `assignment_identifier` to the `user_assignment_scopes` table without a default value. This is not possible if the table is not empty.
  - The required column `uid` was added to the `user_assignment_scopes` table with a prisma-level default value. This is not possible if the table is not empty. Please add this column as optional, then populate it before making it required.
  - The required column `uid` was added to the `user_role_assignments` table with a prisma-level default value. This is not possible if the table is not empty. Please add this column as optional, then populate it before making it required.
  - The required column `uid` was added to the `users` table with a prisma-level default value. This is not possible if the table is not empty. Please add this column as optional, then populate it before making it required.

*/
-- DropForeignKey
ALTER TABLE "user_assignment_permission_overrides" DROP CONSTRAINT "user_assignment_permission_overrides_assignment_id_fkey";

-- DropForeignKey
ALTER TABLE "user_assignment_scopes" DROP CONSTRAINT "user_assignment_scopes_assignment_id_fkey";

-- AlterTable
ALTER TABLE "permissions" ADD COLUMN     "uid" VARCHAR(100) NOT NULL;

-- AlterTable
ALTER TABLE "role_permissions" ADD COLUMN     "uid" VARCHAR(100) NOT NULL;

-- AlterTable
ALTER TABLE "roles" ADD COLUMN     "uid" VARCHAR(100) NOT NULL;

-- AlterTable
ALTER TABLE "user_assignment_permission_overrides" ADD COLUMN     "assignment_identifier" VARCHAR(255) NOT NULL,
ADD COLUMN     "uid" VARCHAR(100) NOT NULL,
ALTER COLUMN "assignment_id" SET DATA TYPE VARCHAR(255);

-- AlterTable
ALTER TABLE "user_assignment_scopes" ADD COLUMN     "assignment_identifier" VARCHAR(255) NOT NULL,
ADD COLUMN     "uid" VARCHAR(100) NOT NULL,
ALTER COLUMN "assignment_id" SET DATA TYPE VARCHAR(255);

-- AlterTable
ALTER TABLE "user_role_assignments" ADD COLUMN     "assignment_identifier" VARCHAR(255),
ADD COLUMN     "uid" VARCHAR(100) NOT NULL;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "uid" VARCHAR(100) NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "permissions_uid_key" ON "permissions"("uid");

-- CreateIndex
CREATE UNIQUE INDEX "role_permissions_uid_key" ON "role_permissions"("uid");

-- CreateIndex
CREATE UNIQUE INDEX "roles_uid_key" ON "roles"("uid");

-- CreateIndex
CREATE UNIQUE INDEX "user_assignment_permission_overrides_uid_key" ON "user_assignment_permission_overrides"("uid");

-- CreateIndex
CREATE INDEX "user_assignment_permission_overrides_assignment_identifier_idx" ON "user_assignment_permission_overrides"("assignment_identifier");

-- CreateIndex
CREATE UNIQUE INDEX "user_assignment_scopes_uid_key" ON "user_assignment_scopes"("uid");

-- CreateIndex
CREATE UNIQUE INDEX "user_role_assignments_uid_key" ON "user_role_assignments"("uid");

-- CreateIndex
CREATE UNIQUE INDEX "user_role_assignments_assignment_identifier_key" ON "user_role_assignments"("assignment_identifier");

-- CreateIndex
CREATE UNIQUE INDEX "users_uid_key" ON "users"("uid");

-- AddForeignKey
ALTER TABLE "user_assignment_scopes" ADD CONSTRAINT "user_assignment_scopes_assignment_id_fkey" FOREIGN KEY ("assignment_id") REFERENCES "user_role_assignments"("assignment_identifier") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_assignment_permission_overrides" ADD CONSTRAINT "user_assignment_permission_overrides_assignment_id_fkey" FOREIGN KEY ("assignment_id") REFERENCES "user_role_assignments"("assignment_identifier") ON DELETE CASCADE ON UPDATE CASCADE;

