-- CreateTable: wfe_definition
-- Stores React Flow JSON graph (nodes + edges) per service workflow
CREATE TABLE "wfe_definition" (
    "id"          SERIAL NOT NULL,
    "service_id"  VARCHAR(100) NOT NULL,
    "name"        VARCHAR(200) NOT NULL,
    "version"     INTEGER NOT NULL DEFAULT 1,
    "config_json" JSONB NOT NULL DEFAULT '{}',
    "is_active"   BOOLEAN NOT NULL DEFAULT false,
    "created_at"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "wfe_definition_pkey" PRIMARY KEY ("id")
);

-- CreateTable: wfe_tracking
-- Tracks runtime state per application per workflow node
CREATE TABLE "wfe_tracking" (
    "id"               SERIAL NOT NULL,
    "application_id"   INTEGER NOT NULL,
    "definition_id"    INTEGER,
    "node_id"          VARCHAR(100) NOT NULL,
    "parent_id"        INTEGER,
    "role_id"          INTEGER,
    "assigned_user_id" INTEGER,
    "status"           VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    "action_taken"     VARCHAR(100),
    "action_status"    VARCHAR(10),
    "remarks"          TEXT,
    "wait_for"         JSONB,
    "created_at"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at"     TIMESTAMP(3),

    CONSTRAINT "wfe_tracking_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "wfe_definition_service_id_idx" ON "wfe_definition"("service_id");

-- CreateIndex
CREATE INDEX "wfe_tracking_application_id_idx" ON "wfe_tracking"("application_id");

-- CreateIndex
CREATE INDEX "wfe_tracking_definition_id_idx" ON "wfe_tracking"("definition_id");

-- AddForeignKey
ALTER TABLE "wfe_tracking" ADD CONSTRAINT "wfe_tracking_definition_id_fkey"
    FOREIGN KEY ("definition_id") REFERENCES "wfe_definition"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey (self-referential for parallel/delegation)
ALTER TABLE "wfe_tracking" ADD CONSTRAINT "wfe_tracking_parent_id_fkey"
    FOREIGN KEY ("parent_id") REFERENCES "wfe_tracking"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
