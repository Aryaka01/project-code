-- AlterTable
ALTER TABLE "modules" ADD COLUMN     "department_id" BIGINT,
ADD COLUMN     "sub_department_id" BIGINT,
ADD COLUMN     "tenant_project_id" INTEGER;

-- AlterTable
ALTER TABLE "tenant_projects" ADD COLUMN     "department_id" BIGINT,
ADD COLUMN     "sub_department_id" BIGINT;

-- AddForeignKey
ALTER TABLE "modules" ADD CONSTRAINT "modules_tenant_project_id_fkey" FOREIGN KEY ("tenant_project_id") REFERENCES "tenant_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
