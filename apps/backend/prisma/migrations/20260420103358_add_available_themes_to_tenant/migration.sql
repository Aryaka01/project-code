-- AlterTable
ALTER TABLE "tenants" ADD COLUMN     "availableThemes" JSONB DEFAULT '[{"id":"light","name":"Light","label":"☀️ Light"},{"id":"dark","name":"Dark","label":"🌙 Dark"},{"id":"brand","name":"Brand","label":"🎨 Brand"}]';
