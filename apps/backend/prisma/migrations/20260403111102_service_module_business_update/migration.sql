/*
  Warnings:

  - You are about to drop the column `development_url` on the `m_service` table. All the data in the column will be lost.
  - You are about to drop the column `service_url` on the `m_service` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "m_service" DROP COLUMN "development_url",
DROP COLUMN "service_url",
ADD COLUMN     "act_id" INTEGER,
ADD COLUMN     "module_name_bn" TEXT,
ADD COLUMN     "srs_module_id" VARCHAR(100),
ADD COLUMN     "sub_department_id" INTEGER;

-- CreateTable
CREATE TABLE "m_sub_departments" (
    "id" SERIAL NOT NULL,
    "department_id" INTEGER NOT NULL,
    "name_en" TEXT NOT NULL,
    "name_hi" TEXT,
    "name_bn" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "m_sub_departments_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "m_service" ADD CONSTRAINT "m_service_sub_department_id_fkey" FOREIGN KEY ("sub_department_id") REFERENCES "m_sub_departments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "m_service" ADD CONSTRAINT "m_service_act_id_fkey" FOREIGN KEY ("act_id") REFERENCES "m_act_policy_notification"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "m_sub_departments" ADD CONSTRAINT "m_sub_departments_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "m_departments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
