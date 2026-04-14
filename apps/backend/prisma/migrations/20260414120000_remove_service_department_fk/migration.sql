-- Remove FK constraint from m_service.department_id
-- department_id now stores master_definition.id (no FK — resolved via application logic)

ALTER TABLE "m_service" DROP CONSTRAINT IF EXISTS "m_service_department_id_fkey";
