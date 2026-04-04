/*
  Warnings:

  - A unique constraint covering the columns `[uid]` on the table `modules` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[uid]` on the table `tenant_projects` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[uid]` on the table `tenants` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "modules" ADD COLUMN     "uid" VARCHAR(100);

-- AlterTable
ALTER TABLE "tenant_projects" ADD COLUMN     "uid" VARCHAR(100);

-- AlterTable
ALTER TABLE "tenants" ADD COLUMN     "uid" VARCHAR(100);

-- CreateIndex
CREATE UNIQUE INDEX "modules_uid_key" ON "modules"("uid");

-- CreateIndex
CREATE UNIQUE INDEX "tenant_projects_uid_key" ON "tenant_projects"("uid");

-- CreateIndex
CREATE UNIQUE INDEX "tenants_uid_key" ON "tenants"("uid");
