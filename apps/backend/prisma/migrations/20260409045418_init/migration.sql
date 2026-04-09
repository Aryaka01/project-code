/*
  Warnings:

  - You are about to drop the `role_projects` table. If the table is not empty, all the data it contains will be lost.
  - A unique constraint covering the columns `[project_id,name]` on the table `roles` will be added. If there are existing duplicate values, this will fail.

*/
-- DropForeignKey
ALTER TABLE "role_projects" DROP CONSTRAINT "role_projects_project_id_fkey";

-- DropForeignKey
ALTER TABLE "role_projects" DROP CONSTRAINT "role_projects_role_id_fkey";

-- AlterTable
ALTER TABLE "roles" ADD COLUMN     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "is_active" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "project_id" INTEGER;

-- DropTable
DROP TABLE "role_projects";

-- CreateIndex
CREATE UNIQUE INDEX "roles_project_id_name_key" ON "roles"("project_id", "name");

-- AddForeignKey
ALTER TABLE "roles" ADD CONSTRAINT "roles_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "tenant_projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;
