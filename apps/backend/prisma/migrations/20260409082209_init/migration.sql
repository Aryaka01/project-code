/*
  Warnings:

  - Added the required column `updated_at` to the `user_assignment_scopes` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "user_assignment_scopes" ADD COLUMN     "is_active" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "project_id" INTEGER,
ADD COLUMN     "tenant_id" INTEGER,
ADD COLUMN     "updated_at" TIMESTAMP(3) NOT NULL;

-- CreateIndex
CREATE INDEX "user_assignment_scopes_tenant_id_idx" ON "user_assignment_scopes"("tenant_id");

-- CreateIndex
CREATE INDEX "user_assignment_scopes_project_id_idx" ON "user_assignment_scopes"("project_id");

-- CreateIndex
CREATE INDEX "user_assignment_scopes_is_active_idx" ON "user_assignment_scopes"("is_active");

-- AddForeignKey
ALTER TABLE "user_assignment_scopes" ADD CONSTRAINT "user_assignment_scopes_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_assignment_scopes" ADD CONSTRAINT "user_assignment_scopes_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "tenant_projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;
