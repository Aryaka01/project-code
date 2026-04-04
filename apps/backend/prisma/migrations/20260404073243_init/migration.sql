-- CreateEnum
CREATE TYPE "MasterColumnDataType" AS ENUM ('TEXT', 'NUMBER', 'BOOLEAN', 'DATE', 'SELECT', 'MULTI_SELECT', 'FILE');

-- CreateTable
CREATE TABLE "master_definition" (
    "id" SERIAL NOT NULL,
    "tenant_id" INTEGER,
    "name" VARCHAR(100) NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "description" TEXT,
    "icon" VARCHAR(50),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_system" BOOLEAN NOT NULL DEFAULT false,
    "allow_import" BOOLEAN NOT NULL DEFAULT true,
    "display_order" INTEGER NOT NULL DEFAULT 0,
    "created_by" BIGINT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "master_definition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "master_column_definition" (
    "id" SERIAL NOT NULL,
    "master_id" INTEGER NOT NULL,
    "column_key" VARCHAR(50) NOT NULL,
    "column_label" VARCHAR(100) NOT NULL,
    "data_type" "MasterColumnDataType" NOT NULL,
    "is_required" BOOLEAN NOT NULL DEFAULT false,
    "is_unique" BOOLEAN NOT NULL DEFAULT false,
    "is_searchable" BOOLEAN NOT NULL DEFAULT false,
    "is_listable" BOOLEAN NOT NULL DEFAULT true,
    "is_filterable" BOOLEAN NOT NULL DEFAULT false,
    "display_order" INTEGER NOT NULL DEFAULT 0,
    "options" JSONB,
    "validation" JSONB,
    "default_value" VARCHAR(255),
    "placeholder" VARCHAR(255),

    CONSTRAINT "master_column_definition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "master_data" (
    "id" BIGSERIAL NOT NULL,
    "master_id" INTEGER NOT NULL,
    "tenant_id" INTEGER,
    "data" JSONB NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by" BIGINT,
    "updated_by" BIGINT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "master_data_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "master_data_reference" (
    "id" BIGSERIAL NOT NULL,
    "from_data_id" BIGINT NOT NULL,
    "to_data_id" BIGINT NOT NULL,
    "column_key" VARCHAR(50) NOT NULL,

    CONSTRAINT "master_data_reference_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "master_definition_tenant_id_code_key" ON "master_definition"("tenant_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "master_column_definition_master_id_column_key_key" ON "master_column_definition"("master_id", "column_key");

-- CreateIndex
CREATE INDEX "master_data_master_id_is_active_idx" ON "master_data"("master_id", "is_active");

-- CreateIndex
CREATE INDEX "master_data_master_id_tenant_id_idx" ON "master_data"("master_id", "tenant_id");

-- CreateIndex
CREATE INDEX "master_data_reference_from_data_id_idx" ON "master_data_reference"("from_data_id");

-- CreateIndex
CREATE INDEX "master_data_reference_to_data_id_idx" ON "master_data_reference"("to_data_id");

-- CreateIndex
CREATE UNIQUE INDEX "master_data_reference_from_data_id_to_data_id_column_key_key" ON "master_data_reference"("from_data_id", "to_data_id", "column_key");

-- AddForeignKey
ALTER TABLE "master_definition" ADD CONSTRAINT "master_definition_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "master_column_definition" ADD CONSTRAINT "master_column_definition_master_id_fkey" FOREIGN KEY ("master_id") REFERENCES "master_definition"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "master_data" ADD CONSTRAINT "master_data_master_id_fkey" FOREIGN KEY ("master_id") REFERENCES "master_definition"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "master_data" ADD CONSTRAINT "master_data_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "master_data" ADD CONSTRAINT "master_data_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "master_data_reference" ADD CONSTRAINT "master_data_reference_from_data_id_fkey" FOREIGN KEY ("from_data_id") REFERENCES "master_data"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "master_data_reference" ADD CONSTRAINT "master_data_reference_to_data_id_fkey" FOREIGN KEY ("to_data_id") REFERENCES "master_data"("id") ON DELETE CASCADE ON UPDATE CASCADE;
