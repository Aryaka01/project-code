-- Backfill uid for existing rows in m_fb_page_master that have uid = NULL
-- gen_random_uuid() requires pgcrypto; use uuid-ossp extension as fallback
UPDATE m_fb_page_master
SET uid = gen_random_uuid()::text
WHERE uid IS NULL;
