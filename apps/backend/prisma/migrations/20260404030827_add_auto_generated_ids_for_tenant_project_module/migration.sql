-- AlterTable
ALTER TABLE "modules" ADD COLUMN     "module_id_code" TEXT;

-- AlterTable
ALTER TABLE "tenant_projects" ADD COLUMN     "project_id_code" TEXT;

-- AlterTable
ALTER TABLE "tenants" ADD COLUMN     "tenant_id_code" TEXT;
