-- Drop old FK constraint linking master_table_id to master_tables
-- (master_table_id now stores master_definition.id)
ALTER TABLE "m_fb_formfield_options" DROP CONSTRAINT IF EXISTS "m_fb_formfield_options_master_table_id_fkey";

-- Add uid column to m_fb_formfield_options
ALTER TABLE "m_fb_formfield_options" ADD COLUMN IF NOT EXISTS "uid" VARCHAR(100);

-- Backfill existing rows
UPDATE "m_fb_formfield_options" SET "uid" = gen_random_uuid()::text WHERE "uid" IS NULL;

-- Add unique constraint
ALTER TABLE "m_fb_formfield_options" ADD CONSTRAINT "m_fb_formfield_options_uid_key" UNIQUE ("uid");
