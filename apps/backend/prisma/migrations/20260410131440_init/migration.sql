-- AlterTable
ALTER TABLE "users" ADD COLUMN     "department_id" BIGINT,
ADD COLUMN     "sub_department_id" BIGINT;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "master_data"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_sub_department_id_fkey" FOREIGN KEY ("sub_department_id") REFERENCES "master_data"("id") ON DELETE SET NULL ON UPDATE CASCADE;
