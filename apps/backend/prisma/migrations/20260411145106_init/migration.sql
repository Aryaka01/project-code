/*
  Warnings:

Hum uid naam ka ek unique field multiple tables me add kar rahe hain (jaise permissions, roles, users, etc.).
Problem yeh hai ki agar pehle se database me duplicate values hain, toh yeh unique constraint fail ho jayega.
Hum uid ko required (mandatory) bana rahe hain, lekin table already data se bhari hui hai.
Aise case me direct required banana possible nahi hota, kyunki existing rows me yeh field empty hoga.

--Isliye pehle:

uid ko optional rakhenge
Saare existing records me value fill karenge
Phir usko required + unique bana denge
Kuch tables me hum assignment_identifier naam ka field add kar rahe hain jo required hai, lekin uska koi default value nahi diya.
Agar table me already data hai, toh yeh bhi error dega.

--Iska solution:

Ya toh default value de denge
Ya pehle optional banayenge, phir manually data fill karenge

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

