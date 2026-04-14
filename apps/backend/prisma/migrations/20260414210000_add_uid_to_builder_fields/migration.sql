-- Add uid column to m_fb_form_builder_fields
ALTER TABLE "m_fb_form_builder_fields" ADD COLUMN "uid" VARCHAR(100);

-- Backfill existing rows
UPDATE "m_fb_form_builder_fields" SET "uid" = gen_random_uuid()::text WHERE "uid" IS NULL;

-- Add unique constraint
ALTER TABLE "m_fb_form_builder_fields" ADD CONSTRAINT "m_fb_form_builder_fields_uid_key" UNIQUE ("uid");
