-- CreateTable
CREATE TABLE "role_projects" (
    "id" SERIAL NOT NULL,
    "role_id" INTEGER NOT NULL,
    "project_id" INTEGER NOT NULL,
    "assigned_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "role_projects_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "role_projects_role_id_project_id_key" ON "role_projects"("role_id", "project_id");

-- AddForeignKey
ALTER TABLE "role_projects" ADD CONSTRAINT "role_projects_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_projects" ADD CONSTRAINT "role_projects_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "tenant_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
